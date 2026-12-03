import { MOST_MARKET_BANDS } from "@OpenFarm/domain";
import { z } from "zod";

import { pricesOnTheSide } from "../animal-price-store";
import { audited } from "../audit";
import { outOfTheirBand } from "../band-store";
import { latestBodyConditions } from "../body-condition-store";
import {
  againstExpectedGains,
  underExpectedGains,
} from "../expected-gain-store";
import { protectedProcedure } from "../index";
import { marketPriceKept, setTheMarketPrice } from "../market-price-store";
import { fatteningRows } from "../ready-store";
import {
  OWNER_ONLY,
  requireOnly,
  requirePersonalSession,
  requireRole,
} from "../roles";

/** A low and a high price a kilo of live weight, as a screen sends them. */
const aPriceRange = z.object({
  lowMoneyPerKg: z.number().positive().max(100_000),
  highMoneyPerKg: z.number().positive().max(100_000),
});
const inOrder = (one: z.infer<typeof aPriceRange>) =>
  one.lowMoneyPerKg <= one.highMoneyPerKg;
const LOW_ABOVE_HIGH = {
  message: "The low price is above the high one",
  path: ["lowMoneyPerKg"],
};

export const fatteningRouter = {
  /**
   * The fattening side at a glance: what each animal weighs, how fast it is gaining, and
   * whether that makes its target weight before its Target Window opens.
   *
   * The Owner's and the Manager's (roles matrix: Intake / Sale is `R` to the Owner and `C R U`
   * to the Manager). Every figure is worked out from Intake and Weigh-ins — nothing here was
   * typed by anybody, which is the point: a projection somebody typed is an opinion.
   */
  list: protectedProcedure
    .use(requireRole("owner", "manager"))
    .input(z.object({ penId: z.string().optional() }).optional())
    .handler(async ({ context, input }) => {
      const [rows, onRations] = await Promise.all([
        fatteningRows(
          context.db,
          context.farm.id,
          {
            penId: input?.penId,
            states: ["quarantine", "fattening", "ready_for_sale"],
          },
          context.clock.now()
        ),
        againstExpectedGains(context.db, context.farm),
      ]);
      const onRationOf = new Map(onRations.map((one) => [one.animalId, one]));
      // Each animal's latest Body Condition, asked at her Weigh-ins: read once for the board.
      const conditions = await latestBodyConditions(
        context.db,
        context.farm.id,
        rows.map((row) => row.id)
      );
      // A male calf weaned onto this side was never bought, so it has no Intake and no gain
      // since one — but it is standing in the pen being fed, and a board that left it out would
      // be hiding a whole cohort from the Owner. It appears with what is knowable about it.
      return rows.map(
        ({ window: _window, setAside: _aside, view, ...rest }) => {
          const onRation = onRationOf.get(rest.id);
          return {
            ...rest,
            ...view,
            /** Her latest Body Condition and when she was judged, or nothing where nobody has judged her. */
            bodyCondition: conditions.get(rest.id) ?? null,
            // What her Pen's Ration should put on her — cut for her being deshi or female — and what she has put on
            // since she has been eating it: nothing where the Ration says no Expected Gain.
            onRation: onRation
              ? {
                  expectedGain: onRation.expectedGain,
                  adjustedFor: onRation.adjustedFor,
                  gain: onRation.gain,
                  standing: onRation.standing,
                  outsideBand: onRation.outsideBand,
                  penmates: onRation.penmates,
                  underPenmates: onRation.underPenmates,
                }
              : null,
          };
        }
      );
    }),

  /**
   * Every animal on the fattening side priced for the Owner: what she has cost so far, her break-even price a kilo,
   * and what she might fetch at the low and the high price a kilo — her Venture's, or the farm's market price for the
   * farm's own — with what each leaves over her cost (`pricesOnTheSide`). The Owner's alone, as an animal's money is:
   * the Manager reads what she weighs, not what she made.
   */
  prices: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .handler(
      async ({ context }) =>
        await pricesOnTheSide(context.db, context.farm, context.clock.now())
    ),

  /**
   * What a kilo of live weight is fetching, low and high, as the Owner judges the market: what the farm's own animals
   * are priced at — and, where a heavy animal's kilo fetches another price than a light one's, the weights from which it
   * is another. The Owner's guess, changed as the market moves, each change an Audit Event.
   */
  setMarketPrice: protectedProcedure
    .use(requireOnly("owner", OWNER_ONLY))
    .use(requirePersonalSession())
    .input(
      aPriceRange
        .extend({
          /** Left out, they stay as they are. */
          bands: z
            .array(
              aPriceRange
                .extend({ fromKg: z.number().positive().max(2000) })
                .refine(inOrder, LOW_ABOVE_HIGH)
            )
            .max(MOST_MARKET_BANDS)
            .refine(
              (bands) =>
                new Set(bands.map((one) => one.fromKg.toFixed(2))).size ===
                bands.length,
              { message: "Two prices start at one weight" }
            )
            .optional(),
        })
        .refine(inOrder, LOW_ABOVE_HIGH)
    )
    .handler(async ({ context, input }) => {
      const setAt = context.clock.now();
      await audited(context).write(
        {
          entity: "farm",
          entityId: context.farm.id,
          action: "update",
          before: (tx) => marketPriceKept(tx, context.farm.id),
          after: (tx) => marketPriceKept(tx, context.farm.id),
        },
        (tx) => setTheMarketPrice(tx, context.farm.id, input, setAt)
      );
      return { setAt };
    }),

  /**
   * The bulls the scale says are in the wrong Pen for their size — grown past the weight band of their Pen's Ration,
   * or not yet up to it — each with the Pens whose Ration their weight fits. The Owner's and the Manager's, who move
   * them.
   */
  outOfBand: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(
      async ({ context }) => await outOfTheirBand(context.db, context.farm.id)
    ),

  /**
   * The bulls gaining under what their Pen's Ration is written to put on them — its Expected Gain — or losing weight,
   * each with his gain over the readings it was read between. The Owner's and the Manager's: it is about feed and
   * health, not money, and the Manager is the one who goes and looks at him.
   */
  underExpectedGain: protectedProcedure
    .use(requireRole("owner", "manager"))
    .handler(
      async ({ context }) => await underExpectedGains(context.db, context.farm)
    ),
};
