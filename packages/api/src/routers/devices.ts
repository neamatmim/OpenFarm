import { uuidv7 } from "@OpenFarm/db/ids";
import { and, eq, isNull } from "@OpenFarm/db/operators";
import { shedPhone } from "@OpenFarm/db/schema/device";
import { DEFAULT_AUTO_LOCK_MINUTES } from "@OpenFarm/domain";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import {
  CODE_ATTEMPTS,
  PIN_ATTEMPTS,
  countFailure,
  forgetFailures,
  lockedOut,
} from "../attempts";
import { audited } from "../audit";
import {
  checkPin,
  closeStint,
  stopTellingOthers,
  stopTellingThePhone,
  extendSwitch,
  hashToken,
  openSwitch,
  randomEnrollmentCode,
  randomToken,
  requireDevice,
} from "../device";
import { protectedProcedure, publicProcedure } from "../index";
import { rolesOf } from "../membership";
import { silenceDevice } from "../push-store";
import { requirePersonalSession, requireRole } from "../roles";

/** How long a Manager's enrollment code is good for. Long enough to walk to the shed. */
const ENROLLMENT_MINUTES = 30;
const MINUTE_MS = 60_000;

export const devicesRouter = {
  list: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .handler(({ context }) =>
      context.db.query.shedPhone.findMany({
        where: { farmId: context.farm.id },
        columns: {
          id: true,
          name: true,
          shedId: true,
          claimedAt: true,
          lastSeenAt: true,
          revokedAt: true,
          enrollmentCode: true,
          enrollmentExpiresAt: true,
        },
        orderBy: { name: "asc" },
      })
    ),

  /** Creates the phone and a one-time code the Manager reads out to it. */
  enroll: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(
      z.object({
        name: z.string().trim().min(1).max(60),
        shedId: z.string().optional(),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      const id = uuidv7(now);
      const code = randomEnrollmentCode();
      await audited(context).write(
        {
          entity: "shed_phone",
          entityId: id,
          action: "create",
          after: { name: input.name, shedId: input.shedId ?? null },
        },
        (tx) =>
          tx.insert(shedPhone).values({
            id,
            farmId: context.farm.id,
            shedId: input.shedId ?? null,
            name: input.name,
            // No token until the phone claims the code; a hash of the id keeps the column
            // unique and unusable as a credential.
            tokenHash: `unclaimed:${id}`,
            enrollmentCode: code,
            enrollmentExpiresAt: new Date(
              now.getTime() + ENROLLMENT_MINUTES * MINUTE_MS
            ),
            enrolledBy: context.actor.id,
            enrolledByRole: context.roleUsed,
            createdAt: now,
          })
      );
      return {
        id,
        name: input.name,
        code,
        expiresInMinutes: ENROLLMENT_MINUTES,
      };
    }),

  /** The phone exchanges the Manager's code for its own token. No session yet, by design. */
  claim: publicProcedure
    .input(
      z.object({
        // As it was read off the Manager's screen and typed: a phone that does not capitalize, a space or a dash where
        // the Manager paused. The code itself is capitals and digits, run together.
        code: z
          .string()
          .max(32)
          .transform((typed) => typed.replaceAll(/[\s-]/gu, "").toUpperCase())
          .pipe(z.string().min(4).max(16)),
      })
    )
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      // Enrollment codes are long and short-lived; this stops a script walking through them anyway. Counted per
      // caller: one key for everybody let ten junk requests shut every new phone out for a quarter of an hour.
      const guesses = `claim:${context.callerAddress ?? "unknown"}`;
      if (lockedOut(guesses, now, CODE_ATTEMPTS)) {
        throw new ORPCError("TOO_MANY_REQUESTS", {
          message: "Too many wrong codes — wait fifteen minutes",
          data: { refusal: "too_many_codes" },
        });
      }
      const phone = await context.db.query.shedPhone.findFirst({
        where: { enrollmentCode: input.code },
      });
      if (
        !phone ||
        phone.revokedAt ||
        !phone.enrollmentExpiresAt ||
        phone.enrollmentExpiresAt <= now
      ) {
        countFailure(guesses, now, CODE_ATTEMPTS);
        throw new ORPCError("NOT_FOUND", {
          message: "That code is not valid",
          data: { refusal: "code_not_valid" },
        });
      }
      const token = randomToken();
      let claimed: { id: string; name: string } | undefined;
      // The phone has no actor yet, so the event records the farm and the device only.
      await audited(context, phone.farmId).write(
        {
          entity: "shed_phone",
          entityId: phone.id,
          action: "update",
          after: { claimedAt: now },
        },
        async (tx) => {
          [claimed] = await tx
            .update(shedPhone)
            .set({
              tokenHash: await hashToken(token),
              enrollmentCode: null,
              enrollmentExpiresAt: null,
              claimedAt: now,
            })
            // Only an unclaimed code can be claimed, so a replay finds nothing.
            .where(
              and(
                eq(shedPhone.id, phone.id),
                eq(shedPhone.enrollmentCode, input.code)
              )
            )
            .returning({ id: shedPhone.id, name: shedPhone.name });
          if (!claimed) {
            throw new ORPCError("NOT_FOUND", {
              message: "That code is not valid",
              data: { refusal: "code_not_valid" },
            });
          }
        }
      );
      if (!claimed) {
        throw new ORPCError("NOT_FOUND", {
          message: "That code is not valid",
          data: { refusal: "code_not_valid" },
        });
      }
      return { token, device: claimed };
    }),

  revoke: protectedProcedure
    .use(requireRole("owner", "manager"))
    .use(requirePersonalSession())
    .input(z.object({ id: z.string() }))
    .handler(async ({ context, input }) => {
      const now = context.clock.now();
      await audited(context).write(
        {
          entity: "shed_phone",
          entityId: input.id,
          action: "update",
          after: { revokedAt: now },
        },
        async (tx) => {
          const [row] = await tx
            .update(shedPhone)
            .set({ revokedAt: now, enrollmentCode: null })
            .where(
              and(
                eq(shedPhone.id, input.id),
                eq(shedPhone.farmId, context.farm.id),
                isNull(shedPhone.revokedAt)
              )
            )
            .returning({ id: shedPhone.id });
          if (!row) {
            throw new ORPCError("NOT_FOUND");
          }
          // And it stops being told things. A handset lost in a yard that kept receiving the
          // farm's business would be the revocation not having happened at all.
          await silenceDevice(tx, input.id, now);
        }
      );
      return { id: input.id, revoked: true };
    }),

  /** Who this phone is, whether its token is still good, and how long before it locks.
   *  Reachable while locked — the phone asks this before anyone has PIN-switched in. */
  current: publicProcedure.handler(({ context }) => ({
    device: context.device,
    status: context.deviceStatus,
    actor: context.actor,
    autoLockMinutes: context.farm?.pinAutoLockMinutes ?? null,
  })),

  /** PIN Switch: the phone sends who is claiming to work and their PIN; the server proves
   *  it and returns a token naming that person. The person is never client-asserted. */
  switchUser: publicProcedure
    .input(z.object({ userId: z.string(), pin: z.string().trim() }))
    .handler(async ({ context, input }) => {
      const device = requireDevice(context.device, context.deviceStatus);
      const now = context.clock.now();
      const guesses = `pin:${device.id}:${input.userId}`;
      if (lockedOut(guesses, now, PIN_ATTEMPTS)) {
        throw new ORPCError("TOO_MANY_REQUESTS", {
          message:
            "Too many wrong PINs — wait fifteen minutes, or ask the Manager",
          data: { refusal: "too_many_pins" },
        });
      }
      // Counted now, nothing awaited since the lock was asked: PINs fired all at once each find those before them
      // counted, where counting after the check let twenty through a lock of five. A right one is given back below.
      countFailure(guesses, now, PIN_ATTEMPTS);
      const correct = await checkPin(
        context.db,
        device.farmId,
        input.userId,
        input.pin
      );
      if (!correct) {
        throw new ORPCError("UNAUTHORIZED", {
          message: "That PIN is not right",
          data: { refusal: "wrong_pin" },
        });
      }
      forgetFailures(guesses);
      const person = await context.db.query.user.findFirst({
        where: { id: input.userId },
        columns: { id: true, name: true, disabledAt: true },
      });
      if (!person || person.disabledAt) {
        throw new ORPCError("FORBIDDEN", {
          message: "That person cannot work here",
          data: { refusal: "cannot_work_here" },
        });
      }
      // A Shed Phone holds Barn Staff alone, whatever PIN somebody set before it did.
      const held = await rolesOf(context.db, device.farmId, person.id);
      if (!held.includes("staff")) {
        throw new ORPCError("FORBIDDEN", {
          message: "Only Barn Staff work on a Shed Phone",
          data: { refusal: "staff_only_on_shed_phone" },
        });
      }
      const token = randomToken();
      const minutes =
        context.farm?.pinAutoLockMinutes ?? DEFAULT_AUTO_LOCK_MINUTES;
      await audited(context, device.farmId).write(
        {
          entity: "shed_phone",
          entityId: device.id,
          action: "login",
          after: { userId: person.id },
        },
        async (tx) => {
          await openSwitch(tx, {
            id: uuidv7(now),
            deviceId: device.id,
            userId: person.id,
            token,
            expiresAt: new Date(now.getTime() + minutes * MINUTE_MS),
            now,
          });
          await stopTellingOthers(tx, device.id, person.id, now);
        }
      );
      return { token, name: person.name, expiresInMinutes: minutes };
    }),

  /** Keeps the phone unlocked while it is being used, rather than locking mid-task. */
  keepAwake: publicProcedure.handler(async ({ context }) => {
    const device = requireDevice(context.device, context.deviceStatus);
    if (!context.actor) {
      throw new ORPCError("UNAUTHORIZED");
    }
    const now = context.clock.now();
    const minutes =
      context.farm?.pinAutoLockMinutes ?? DEFAULT_AUTO_LOCK_MINUTES;
    const until = new Date(now.getTime() + minutes * MINUTE_MS);
    await extendSwitch(context.db, device.id, context.actor.id, until, now);
    return { until };
  }),

  /** Locks the phone: the switch token stops naming anyone. */
  lock: publicProcedure.handler(async ({ context }) => {
    const device = requireDevice(context.device, context.deviceStatus);
    // Whoever's switch the Lock carries, and nobody else's: a Lock reaching the farm late, on a slow signal, after the
    // next person PINned in, must not end their stint. A Lock carrying nobody's switch ends nothing — the phone has
    // locked itself already.
    const switchedIn = context.actor?.id;
    if (switchedIn) {
      const now = context.clock.now();
      const noneLeft = await closeStint(
        context.db,
        {
          deviceId: device.id,
          userId: switchedIn,
          switchId: device.switchId,
        },
        now
      );
      // And the phone stops being told what was theirs (`stopTellingThePhone`), unless they are back on it already.
      if (noneLeft) {
        await stopTellingThePhone(context.db, device.id, switchedIn, now);
      }
    }
    return { locked: true };
  }),
};
