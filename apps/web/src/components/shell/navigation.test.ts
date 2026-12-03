import { describe, expect, it } from "vitest";

import {
  BOTTOM_BAR,
  NAV_GROUPS,
  barWithCounts,
  litFor,
  navFor,
  sidebarFor,
} from "./navigation";

/** Every destination a person holding these Roles is offered, as "group › label → address". */
const offered = (roles: Parameters<typeof navFor>[0]) =>
  navFor(roles).flatMap((group) =>
    group.items.map((item) => `${group.label} › ${item.label} → ${item.to}`)
  );

describe("the trail in the menu", () => {
  it("is what a Barn Staff member recorded, with the day's work, never an audit log under Compliance", () => {
    expect(offered(["staff"])).toContain(
      "nav.group.today › nav.myRecords → /audit"
    );
    expect(
      offered(["staff"]).filter((one) => one.includes("nav.audit"))
    ).toEqual([]);
  });

  it("is the farm's audit log under Compliance for whoever runs the farm", () => {
    expect(offered(["manager"])).toContain(
      "nav.group.compliance › nav.audit → /audit"
    );
    expect(
      offered(["owner"]).filter((one) => one.includes("nav.myRecords"))
    ).toEqual([]);
  });
});

describe("the counts on the phone's bar", () => {
  it("says how much waits on the Manager's day and their checks, in their own digits, and nothing where none waits", () => {
    const bar = barWithCounts(
      BOTTOM_BAR.manager,
      { "/review-queue": 12, "/home": 0 },
      "bn"
    );

    expect(bar.map((item) => [item.to, item.count])).toEqual([
      ["/home", undefined],
      ["/review-queue", "১২"],
      ["/animals", undefined],
    ]);
  });

  it("puts the milker's work owed now on Today's work", () => {
    expect(
      barWithCounts(BOTTOM_BAR.staff, { "/work": 3 }, "en").map(
        (item) => item.count
      )
    ).toEqual(["3", undefined]);
  });
});

/** Where the sidebar goes, and where Go to does, for these Roles. */
const sidebar = (roles: Parameters<typeof navFor>[0]) =>
  sidebarFor(roles).flatMap((group) => group.items.map((item) => item.to));
const goTo = (roles: Parameters<typeof navFor>[0]) =>
  navFor(roles).flatMap((group) => group.items.map((item) => item.to));

describe("pages tucked off the sidebar", () => {
  it("leaves the sidebar but stays in Go to", () => {
    for (const to of ["/ready-for-sale", "/cull-list", "/returns"]) {
      expect(sidebar(["owner"])).not.toContain(to);
      expect(goTo(["owner"])).toContain(to);
    }
  });

  it("lights the entry it belongs under while it is open", () => {
    expect(litFor(["owner"], "/cull-list")).toEqual(["/fertility"]);
    expect(litFor(["owner"], "/returns/dairy")).toEqual(["/monthly-report"]);
    expect(litFor(["manager"], "/ready-for-sale")).toEqual(["/sales"]);
    expect(litFor(["owner"], "/sales")).toEqual(["/sales"]);
  });

  it("lights the guides, and not the page a guide's address is inside, while one is read", () => {
    expect(litFor(["owner"], "/ventures/guide")).toEqual(["/guides"]);
    expect(litFor(["manager"], "/fattening/guide")).toEqual(["/guides"]);
    expect(litFor(["owner"], "/guides")).toEqual(["/guides"]);
    expect(litFor(["owner"], "/ventures/some-venture")).toEqual(["/ventures"]);
    expect(litFor(["owner"], "/nowhere")).toEqual([]);
  });

  it("offers the guides on the menu to whoever runs the farm, and to nobody else", () => {
    expect(sidebar(["owner"])).toContain("/guides");
    expect(sidebar(["manager"])).toContain("/guides");
    expect(goTo(["staff", "vet"])).not.toContain("/guides");
  });

  it("puts Observations under Health", () => {
    expect(
      sidebarFor(["manager"])
        .find((group) => group.label === "nav.group.health")
        ?.items.map((item) => item.to)
    ).toContain("/observations");
  });
});

describe("one name for one page", () => {
  it("is what the phone's bar calls a page, as the sidebar calls it", () => {
    const named = new Map(
      NAV_GROUPS.flatMap((group) =>
        group.items.map((item) => [item.to, item.label] as const)
      )
    );
    for (const bar of Object.values(BOTTOM_BAR)) {
      for (const item of bar) {
        expect([item.to, item.label]).toEqual([item.to, named.get(item.to)]);
      }
    }
  });
});
