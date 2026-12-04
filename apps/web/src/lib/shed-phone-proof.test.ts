// @vitest-environment jsdom
import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const farm = vi.hoisted(() => ({
  lock: vi.fn(() => Promise.resolve({ locked: true })),
  switchUser: vi.fn(),
}));
vi.mock("@/utils/orpc", () => ({ client: { devices: farm } }));

const RAHIM = { userId: "rahim", pin: "1357" };

/** The phone as it starts: what it stored is there, and what it held in memory is not. */
const started = async () => {
  vi.resetModules();
  const device = await import("./device");
  const { lockAndPutAway, proveHeldSwitches } = await import("./shed-phone");
  return { ...device, lockAndPutAway, proveHeldSwitches };
};

describe("who a Shed Phone can show was working", () => {
  beforeEach(() => {
    localStorage.clear();
    farm.lock.mockClear();
    farm.switchUser.mockReset();
  });

  it("stands behind a PIN entered with no signal until it is restarted, and then asks for it again", async () => {
    const before = await started();
    const ref = before.holdUnprovedSwitch(RAHIM);
    expect(await before.isPinBehindThem()).toBe(true);
    // Long enough ago that no other tab is taken to be holding it.
    const kept = JSON.parse(
      localStorage.getItem(`openfarm.device.proof:${ref}`) ?? "{}"
    );
    localStorage.setItem(
      `openfarm.device.proof:${ref}`,
      JSON.stringify({ ...kept, seenAt: Date.now() - 10 * 60_000 })
    );
    const after = await started();
    expect(await after.isPinBehindThem()).toBe(false);
  });

  it("is not taken in by the page it has just taken the place of, whose lock is let go a moment late", async () => {
    const before = await started();
    const ref = before.holdUnprovedSwitch(RAHIM);
    const lock = { name: `openfarm-pin:${ref}` };
    const query = vi
      .fn()
      .mockResolvedValueOnce({ held: [lock] })
      .mockResolvedValue({ held: [] });
    vi.stubGlobal("navigator", { locks: { query } });
    const after = await started();
    expect(await after.isPinBehindThem()).toBe(false);
    // And a second tab that is really there holds it for as long as it is open.
    query.mockResolvedValue({ held: [lock] });
    expect(await after.isPinBehindThem()).toBe(true);
    vi.unstubAllGlobals();
  });

  it("proves what they did before the restart by the PIN they enter after it, with no signal still", async () => {
    const before = await started();
    const ref = before.holdUnprovedSwitch(RAHIM);
    const after = await started();
    after.holdUnprovedSwitch(RAHIM);
    expect(await after.tokenForProof(ref)).toEqual({ waiting: true });

    farm.switchUser.mockResolvedValue({ token: "farm-token" });
    await after.proveHeldSwitches();
    expect(await after.tokenForProof(ref)).toEqual({
      token: "farm-token",
      waiting: false,
    });
    expect(farm.switchUser).toHaveBeenCalledTimes(1);
  });

  it("proves it by a PIN the farm itself took, and never by somebody else's", async () => {
    const before = await started();
    const ref = before.holdUnprovedSwitch(RAHIM);
    const after = await started();
    await after.proveWhatWasLeft("jasim", "jasims-token");
    await after.proveWhatWasLeft("rahim", "rahims-token");
    expect(await after.tokenForProof(ref)).toEqual({
      token: "rahims-token",
      waiting: false,
    });
  });

  it("no longer stands behind a stint the farm has ended, and does behind the next", async () => {
    const phone = await started();
    phone.setSwitchToken("first");
    expect(await phone.isPinBehindThem()).toBe(true);
    phone.farmEndedStint("first");
    expect(phone.isStintEnded()).toBe(true);
    expect(await phone.isPinBehindThem()).toBe(false);
    phone.setSwitchToken("second");
    expect(await phone.isPinBehindThem()).toBe(true);
  });

  it("tells the farm whose stint ended when it locks, though the phone has let their token go by then", async () => {
    const phone = await started();
    phone.setActiveUser({
      userId: "rahim",
      name: "রহিম",
      lastSeenAt: Date.now(),
    });
    phone.setSwitchToken("rahims-token");
    try {
      await phone.lockAndPutAway(new QueryClient());
    } catch {
      // No database to put a screen away in here; the farm is told before that.
    }
    expect(phone.getSwitchToken()).toBeNull();
    expect(farm.lock).toHaveBeenCalledWith(undefined, {
      context: { switchToken: "rahims-token" },
    });
  });
});
