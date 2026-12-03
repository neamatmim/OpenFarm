import { MOST_PRICE_BANDS } from "@OpenFarm/domain";
import { z } from "zod";

// A price a kilo by weight as a screen sends it: the farm's Market Price and what a Venture Plan sells at are typed and
// checked alike.

/** A price a kilo of live weight. */
export const perKg = z.number().positive().max(100_000);

/** What a low above its high is told. */
export const LOW_ABOVE_HIGH = "The low price is above the high one";

/** The weights from which the price is another: each once, its low no higher than its high. */
export const priceBands = z
  .array(
    z
      .object({
        fromKg: z.number().positive().max(2000),
        lowMoneyPerKg: perKg,
        highMoneyPerKg: perKg,
      })
      .refine((one) => one.lowMoneyPerKg <= one.highMoneyPerKg, {
        message: LOW_ABOVE_HIGH,
        path: ["lowMoneyPerKg"],
      })
  )
  .max(MOST_PRICE_BANDS)
  .refine(
    (bands) =>
      new Set(bands.map((one) => one.fromKg.toFixed(2))).size === bands.length,
    { message: "Two prices start at one weight" }
  );
