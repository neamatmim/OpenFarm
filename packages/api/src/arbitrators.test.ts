import { describe, expect, it } from "vitest";

import { arbitratorsNamed } from "./arbitrators";

/** A farm whose Agreements and offers named these Arbitrators, on these days. */
const farmNaming = (
  signed: [string, string][],
  offered: [string, string][] = []
) =>
  ({
    query: {
      investmentAgreement: {
        findMany: () =>
          Promise.resolve(
            signed.map(([arbitrator, day]) => ({
              arbitrator,
              createdAt: new Date(day),
            }))
          ),
      },
      agreementOffer: {
        findMany: () =>
          Promise.resolve(
            offered.map(([arbitrator, day]) => ({
              arbitrator,
              offeredAt: new Date(day),
            }))
          ),
      },
    },
  }) as unknown as Parameters<typeof arbitratorsNamed>[0];

describe("the Arbitrators the signing sheet offers", () => {
  it("puts the most named first, then the latest, signed or offered", async () => {
    const db = farmNaming(
      [
        ["মাওলানা ইদ্রিস আলী, বিরুলিয়া জামে মসজিদ", "2026-03-01"],
        ["মাওলানা ইদ্রিস আলী, বিরুলিয়া জামে মসজিদ", "2026-04-01"],
        ["হাজী আব্দুল করিম", "2026-05-01"],
      ],
      [["মুফতি রফিকুল ইসলাম", "2026-06-01"]]
    );
    expect(await arbitratorsNamed(db, "farm")).toEqual([
      "মাওলানা ইদ্রিস আলী, বিরুলিয়া জামে মসজিদ",
      "মুফতি রফিকুল ইসলাম",
      "হাজী আব্দুল করিম",
    ]);
  });

  it("offers one man once, as he was written most, however he was spaced", async () => {
    const db = farmNaming([
      ["হাজী আব্দুল করিম", "2026-03-01"],
      ["হাজী  আব্দুল করিম ", "2026-04-01"],
      ["হাজী আব্দুল করিম", "2026-05-01"],
    ]);
    expect(await arbitratorsNamed(db, "farm")).toEqual(["হাজী আব্দুল করিম"]);
  });
});
