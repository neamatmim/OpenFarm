import { describe, expect, it } from "vitest";

import {
  EMPTY,
  outingChosen,
  owningVenture,
  unfundedOuting,
  whoseOnTheOuting,
} from "./intake-fields";

// The Owner named a Venture for a bull on an outing no Float went on, and the farm refused it only once the sheet was
// sent: "No float was handed out for this trip". The form now says whose she can be before it is sent.

const onTheVenturesFloat = {
  id: "trip-float",
  float: { ventureId: "venture-1", ventureName: "Eid 2027" },
};
const onTheFarmsFloat = { id: "trip-farm", float: null, farmFloat: true };
const onNobodys = { id: "trip-none", float: null, farmFloat: false };
const trips = [onTheVenturesFloat, onTheFarmsFloat, onNobodys];

describe("whose she is, as her outing allows", () => {
  it("is the Farm's on an outing no Float went on, whatever Venture the form last named", () => {
    expect(
      whoseOnTheOuting(
        { buyingTripId: "trip-none", ventureId: "venture-2" },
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

  it("is the Float's Venture on its outing, and the Farm's on the Farm's", () => {
    expect(
      whoseOnTheOuting({ buyingTripId: "trip-float", ventureId: "" }, trips)
    ).toBe("venture-1");
    expect(
      whoseOnTheOuting(
        { buyingTripId: "trip-farm", ventureId: "venture-2" },
        trips
      )
    ).toBe("");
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
    expect(trips.map(unfundedOuting)).toEqual([false, false, true]);
    expect(unfundedOuting()).toBe(false);
    // An answer cached before the Farm's Float was said has no farmFloat: no Float of either purse.
    expect(unfundedOuting({ id: "old", float: null })).toBe(true);
  });
});

describe("choosing her outing", () => {
  it("lets go of a Venture the form named once she is put on an outing nobody's Float went on", () => {
    expect(outingChosen(trips, "", "trip-none")).toEqual({
      buyingTripId: "trip-none",
      ventureId: "",
    });
  });

  it("takes the Float's Venture on its outing, and drops it off onto no outing", () => {
    expect(outingChosen(trips, "", "trip-float")).toEqual({
      buyingTripId: "trip-float",
      ventureId: "venture-1",
    });
    expect(outingChosen(trips, "trip-float", "")).toEqual({
      buyingTripId: "",
      ventureId: "",
    });
  });

  it("keeps the Venture named off an unfunded outing onto none — it was cleared when she went on it", () => {
    expect(outingChosen(trips, "trip-none", "")).toEqual({ buyingTripId: "" });
  });
});
