import { describe, expect, it } from "vitest";

import {
  EMPTY,
  outingChosen,
  owningVenture,
  unfundedOuting,
  whoseOnTheOuting,
} from "./intake-fields";

// An outing may carry the Farm's Float and several Ventures' (ADR 0038). A bull on it is the Farm's or a Venture's
// whose Float went on it — the server refuses a Venture's bull on an outing no Float of its own went on — so the form
// offers those, and never sends a Venture that sent no Float.

const onOneVenturesFloat = {
  id: "trip-float",
  floats: [{ ventureId: "venture-1", ventureName: "Eid 2027" }],
  farmFloat: false,
};
const onTheFarmsFloat = { id: "trip-farm", floats: [], farmFloat: true };
const onNobodys = { id: "trip-none", floats: [], farmFloat: false };
const shared = {
  id: "trip-shared",
  floats: [
    { ventureId: "venture-1", ventureName: "Eid 2027" },
    { ventureId: "venture-2", ventureName: "Qurbani" },
  ],
  farmFloat: true,
};
const trips = [onOneVenturesFloat, onTheFarmsFloat, onNobodys, shared];

describe("whose she is, as her outing allows", () => {
  it("is the Farm's on an outing no Float of the named Venture's went on", () => {
    expect(
      whoseOnTheOuting(
        { buyingTripId: "trip-none", ventureId: "venture-2" },
        trips
      )
    ).toBe("");
    expect(
      whoseOnTheOuting(
        { buyingTripId: "trip-float", ventureId: "venture-2" },
        trips
      )
    ).toBe("");
    expect(
      owningVenture(
        { ...EMPTY, buyingTripId: "trip-none", ventureId: "venture-2" },
        trips,
        [{ id: "venture-2", name: "Qurbani" }]
      )
    ).toBeNull();
  });

  it("is any purse whose Float went on a shared outing, the Farm's included", () => {
    expect(
      whoseOnTheOuting(
        { buyingTripId: "trip-shared", ventureId: "venture-2" },
        trips
      )
    ).toBe("venture-2");
    expect(
      whoseOnTheOuting({ buyingTripId: "trip-shared", ventureId: "" }, trips)
    ).toBe("");
    expect(
      owningVenture(
        { ...EMPTY, buyingTripId: "trip-shared", ventureId: "venture-2" },
        trips,
        []
      )
    ).toMatchObject({ name: "Qurbani" });
  });

  it("is whoever the form names with no outing, paid from that Venture's account by bank", () => {
    expect(
      whoseOnTheOuting({ buyingTripId: "", ventureId: "venture-2" }, trips)
    ).toBe("venture-2");
  });

  it("leaves an outing not read yet to the server", () => {
    expect(
      whoseOnTheOuting(
        { buyingTripId: "trip-new", ventureId: "venture-2" },
        trips
      )
    ).toBe("venture-2");
  });

  it("names only an outing nobody's Float went on as unfunded", () => {
    expect(trips.map((one) => unfundedOuting(one))).toEqual([
      false,
      false,
      true,
      false,
    ]);
    expect(unfundedOuting()).toBe(false);
    // An answer cached before outings said their Floats: no Float of either purse.
    expect(unfundedOuting({ id: "old" })).toBe(true);
  });
});

describe("choosing her outing", () => {
  it("takes the one Venture whose Float alone went on it", () => {
    expect(
      outingChosen(trips, { buyingTripId: "", ventureId: "" }, "trip-float")
    ).toEqual({ buyingTripId: "trip-float", ventureId: "venture-1" });
  });

  it("keeps a Venture the form named where its Float went on a shared outing, else the Farm's", () => {
    expect(
      outingChosen(
        trips,
        { buyingTripId: "", ventureId: "venture-2" },
        "trip-shared"
      )
    ).toEqual({ buyingTripId: "trip-shared", ventureId: "venture-2" });
    expect(
      outingChosen(
        trips,
        { buyingTripId: "", ventureId: "venture-3" },
        "trip-shared"
      )
    ).toEqual({ buyingTripId: "trip-shared", ventureId: "" });
  });

  it("lets go of a Venture the form named once she is put on an outing nobody's Float went on", () => {
    expect(
      outingChosen(
        trips,
        { buyingTripId: "", ventureId: "venture-2" },
        "trip-none"
      )
    ).toEqual({ buyingTripId: "trip-none", ventureId: "" });
  });

  it("drops the outing's Venture off onto no outing", () => {
    expect(
      outingChosen(
        trips,
        { buyingTripId: "trip-float", ventureId: "venture-1" },
        ""
      )
    ).toEqual({ buyingTripId: "", ventureId: "" });
    expect(
      outingChosen(trips, { buyingTripId: "trip-none", ventureId: "" }, "")
    ).toEqual({ buyingTripId: "" });
  });
});
