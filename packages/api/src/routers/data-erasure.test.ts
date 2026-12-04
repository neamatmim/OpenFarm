import { sql } from "@OpenFarm/db/operators";
import type { PaperDocument } from "@OpenFarm/domain";
import { FakeClock, scratchDb, theFarm } from "@OpenFarm/test-harness";
import { beforeAll, describe, expect, it } from "vitest";

import type { EmailMessage, EmailTransport } from "../email";
import { createTestClient } from "../test/client";
import { theWhole } from "../test/nominations";
import {
  codeTextedTo,
  invitingInvestors,
  textsKept,
} from "../test/portal-client";
import { appRouter } from "./index";

// A Data Erasure (Personal Data Protection Act 2026 s.13; ADR 0050): what the farm holds on somebody erased because they asked —
// looked for afterwards in every table there is, not only where the farm thought to erase it.

const suffix = `${Date.now()}`.slice(-6);
const JANUARY = "2095-01-01T04:00:00.000Z";
const invited = invitingInvestors({ prefix: "018", run: suffix }, JANUARY);

const mailed: { to: string; message: EmailMessage }[] = [];
const mailKept: EmailTransport = {
  sends: true,
  send: (to, message) => {
    mailed.push({ to, message });
    return Promise.resolve({ delivered: true });
  },
};

const as = async (role: "owner" | "manager" | null, at = JANUARY) => {
  const { client } = await createTestClient(appRouter, {
    as: role,
    clock: new FakeClock(at),
    sms: textsKept,
    email: mailKept,
  });
  return client;
};

/** Every table in which some words stand in any row, whatever the column. */
const whereItStands = async (words: string): Promise<string[]> => {
  const tables = await scratchDb().execute<{ name: string }>(
    sql`select tablename as name from pg_tables where schemaname = 'public' order by 1`
  );
  const found: string[] = [];
  for (const { name } of tables.rows) {
    // oxlint-disable-next-line no-await-in-loop -- one table after another
    const { rows } = await scratchDb().execute<{ many: number }>(
      sql`select count(*)::int as many from ${sql.identifier(name)} as it where it::text like ${`%${words}%`}`
    );
    if ((rows[0]?.many ?? 0) > 0) {
      found.push(name);
    }
  }
  return found;
};

const standsNowhere = async (words: string[]) => {
  for (const one of words) {
    // oxlint-disable-next-line no-await-in-loop -- one after another
    expect([one, await whereItStands(one)]).toEqual([one, []]);
  }
};

const ASKED = { askedOn: "2094-12-20", askedHow: "letter" } as const;

/** What one part of the answer says, in English. */
const said = (document: PaperDocument, heading: string) => {
  const part = document.sections.find((one) => one.heading.en === heading);
  return part?.kind === "clauses"
    ? part.clauses.map((one) => one.en).join(" ")
    : "";
};

const aVenture = async (name: string) => {
  const owner = await as("owner");
  const venture = await owner.ventures.open({
    name: `${name} ${suffix}`,
    targetCapitalMoney: 500_000,
    floorMoney: 50_000,
    decideBy: "2095-01-20",
    targetWindowStart: "2095-06-01",
    targetWindowEnd: "2095-06-10",
    unitPriceMoney: 50_000,
    units: 10,
    cattleBudgetMoney: 400_000,
  });
  await owner.ventures.showInPortal({ id: venture.id, words: "" });
  return venture.id;
};

beforeAll(async () => {
  const owner = await as("owner");
  await owner.farm.setIdentity({
    address: `সাভার ${suffix}`,
    phone: "+8801711000095",
    registrationNumber: `DLS/SAV/2095/${suffix}`,
    registrationOffice: "উপজেলা প্রাণিসম্পদ দপ্তর, সাভার",
    registrationExpiresOn: "2097-03-31",
  });
  await owner.farm.setDataKeepers({
    dataHost: `হোস্ট ${suffix}`,
    backupStore: `ব্যাকআপ ${suffix}`,
    backupCountry: "জার্মানি",
  });
  await owner.investors.setPortalOpen({ open: true });
  await owner.investors.setApplicationsOpen({ shown: true });
});

describe("somebody who never signed an Agreement", () => {
  it("is erased from every table there is, and answered on paper", async () => {
    const owner = await as("owner");
    const them = await invited("মুছে যাব");
    const oldPhone = them.phone;
    const newPhone = `017${oldPhone.slice(3)}`;
    const record = {
      id: them.id,
      name: `মুছে যাব ${suffix}`,
      phone: oldPhone,
      address: `গোপন গলি ${suffix}`,
      nid: `7788${suffix}99`,
      bankAccount: `ব্যাংক ৭৭৮৮${suffix}`,
      email: `gone.${suffix}@example.com`,
    };
    await owner.investors.update(record);
    const ventureId = await aVenture("কেউ আসেনি");
    await them.client.portal.requestToJoin({
      ventureId,
      units: 2,
      note: `আমার গোপন কথা ${suffix}`,
    });
    await owner.investors.recordNomination({
      id: them.id,
      nominees: [
        {
          ...theWhole(`নমিনি মুছবে ${suffix}`, "ভাই"),
          bornOn: "1980-01-01",
          nid: `1980${suffix}5546`,
        },
      ],
      signedOn: "2095-01-01",
      contentType: "image/jpeg",
      data: "aGVsbG8=",
    });
    // Their mobile put right since: the old one was a sign-in too, and is in the trail.
    await owner.investors.update({ ...record, phone: newPhone });

    expect(await owner.investors.erasure({ id: them.id })).toEqual({
      may: true,
      scope: "whole",
      keptUntil: null,
    });
    const { document, scope } = await owner.investors.erase({
      id: them.id,
      ...ASKED,
    });
    expect(scope).toBe("whole");
    expect(document.preamble.en).toContain(record.name);
    expect(said(document, "What is kept")).toContain("without your name");

    await standsNowhere([
      record.name,
      oldPhone.slice(1),
      newPhone.slice(1),
      record.address,
      record.nid,
      record.bankAccount,
      record.email,
      `আমার গোপন কথা ${suffix}`,
      `নমিনি মুছবে ${suffix}`,
      `1980${suffix}5546`,
    ]);
    const { people } = await owner.investors.list();
    expect(people.some((one) => one.id === them.id)).toBe(false);
    await expect(them.client.portal.me()).rejects.toBeDefined();
    await expect(
      owner.investors.restore({ id: them.id })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      owner.investors.erase({ id: them.id, ...ASKED })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Who did what to their record, and when, is kept: only what it said of them is gone.
    const trail = await scratchDb().query.auditEvent.findMany({
      where: { entity: "investor", entityId: them.id },
    });
    expect(trail.length).toBeGreaterThan(2);
    expect(trail.every((one) => one.actorId !== null)).toBe(true);
    expect(trail.at(-1)?.after).toEqual({ erased: true });

    // And the farm can show it was asked, and did it.
    const [first] = await owner.investors.erasures();
    expect(first).toMatchObject({ ...ASKED, scope: "whole", name: null });
    // Their mobile is free for somebody new.
    await owner.investors.record({
      name: `নতুন জন ${suffix}`,
      phone: newPhone,
      address: "ঢাকা",
      nid: "1234567890",
      bankAccount: "হিসাব",
    });
  });
});

describe("somebody whose Agreements the law has the farm keep", () => {
  it("is refused while their money is in a Venture still running, and then loses all but those", async () => {
    const owner = await as("owner");
    const them = await invited("চুক্তি আছে");
    const email = `kept.${suffix}@example.com`;
    const nid = `5544${suffix}33`;
    await owner.investors.update({
      id: them.id,
      name: `চুক্তি আছে ${suffix}`,
      phone: them.phone,
      address: `থাকবে ${suffix}`,
      nid,
      bankAccount: `থাকবে হিসাব ${suffix}`,
      email,
    });
    const passedBy = await aVenture("যাওয়া হয়নি");
    await them.client.portal.requestToJoin({
      ventureId: passedBy,
      units: 1,
      note: `থাকবে না ${suffix}`,
    });
    await owner.investors.recordNomination({
      id: them.id,
      nominees: [
        {
          ...theWhole(`থাকবে নমিনি ${suffix}`, "ভাই"),
          bornOn: "1980-01-01",
          nid: "1980 0712 5546",
        },
      ],
      signedOn: "2095-01-01",
      contentType: "image/jpeg",
      data: "aGVsbG8=",
    });
    const ventureId = await aVenture("একটি ভেঞ্চার");
    const agreement = await owner.ventures.agreements.sign({
      ventureId,
      investorId: them.id,
      units: 3,
      investorsPercent: 60,
      arbitrator: `সালিস ${suffix}`,
      stampKind: "paper",
      stampValueMoney: 300,
      stampedOn: "2095-01-01",
      stampSerial: `E-${suffix}`,
    });
    await owner.ventures.agreements.keepPaper({
      agreementId: agreement.id,
      contentType: "image/jpeg",
      data: "aGVsbG8=",
    });
    expect(await owner.investors.erasure({ id: them.id })).toEqual({
      may: false,
      because: "investor_still_in",
    });
    await expect(
      owner.investors.erase({ id: them.id, ...ASKED })
    ).rejects.toMatchObject({ data: { refusal: "investor_still_in" } });
    expect(await whereItStands(email)).toContain("investor");

    await owner.ventures.cancel({ id: ventureId, reason: "কেউ আসেনি" });
    const { document, scope } = await owner.investors.erase({
      id: them.id,
      ...ASKED,
    });
    expect(scope).toBe("kept_by_law");
    expect(said(document, "What is kept")).toContain("2107");

    await standsNowhere([email, `থাকবে না ${suffix}`, them.loginEmail]);
    expect(
      await scratchDb().query.investorAccess.findFirst({
        where: { investorId: them.id },
      })
    ).toBeUndefined();
    expect(
      await scratchDb().query.account.findFirst({
        where: { userId: them.userId },
      })
    ).toBeUndefined();
    // What they signed, and who they are on it, is as it was.
    const { people } = await owner.investors.list();
    expect(people.find((one) => one.id === them.id)).toMatchObject({
      name: `চুক্তি আছে ${suffix}`,
      nid,
      email: null,
      portal: "none",
      retiredAt: expect.any(Date),
      nomination: {
        nominees: [expect.objectContaining({ name: `থাকবে নমিনি ${suffix}` })],
      },
    });
    const { agreements } = await owner.investors.agreements({ id: them.id });
    expect(agreements.map((one) => one.id)).toEqual([agreement.id]);
    const erasures = await owner.investors.erasures();
    expect(erasures[0]).toMatchObject({
      scope: "kept_by_law",
      name: `চুক্তি আছে ${suffix}`,
      keptUntil: "2107-01-01",
    });
  });
});

describe("somebody asked to apply who never became an Investor", () => {
  it("is erased with the link made for them", async () => {
    const owner = await as("owner");
    const phone = `01399${suffix}`;
    const name = `আবেদন করেনি ${suffix}`;
    const email = `never.${suffix}@example.com`;
    const link = await owner.investors.applications.makeLink({
      kind: "person",
      name,
      phone,
      email,
      send: true,
    });
    const nobody = await as(null);
    const token = link.address.split("/portal/apply/")[1] ?? "";
    await nobody.portal.applying.sendCode({
      token,
      purpose: "open",
      language: "bn",
    });
    expect(codeTextedTo(phone)).toHaveLength(6);
    const { document } = await owner.investors.applications.erase({
      linkId: link.id,
      ...ASKED,
    });
    expect(document.preamble.en).toContain(name);
    await standsNowhere([name, phone.slice(1), email]);
    const links = await owner.investors.applications.links();
    expect(links.some((one) => one.id === link.id)).toBe(false);
    await expect(
      owner.investors.applications.erase({ linkId: link.id, ...ASKED })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("a Data Erasure", () => {
  it("is of somebody who has asked, and the Owner's alone", async () => {
    const owner = await as("owner");
    const them = await invited("কাল বলবে");
    await expect(
      owner.investors.erase({
        id: them.id,
        askedOn: "2095-01-02",
        askedHow: "message",
      })
    ).rejects.toMatchObject({ data: { refusal: "asked_in_the_future" } });
    const manager = await as("manager");
    await expect(
      manager.investors.erase({ id: them.id, ...ASKED })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("is the one way into the trail, for whoever it names and once", async () => {
    const db = scratchDb();
    await expect(
      db.execute(sql`select erase_from_the_trail('nobody-asked')`)
    ).rejects.toBeDefined();
    const [made] = await db.query.dataErasure.findMany({
      where: { farmId: theFarm().id },
      limit: 1,
    });
    await expect(
      db.execute(sql`select erase_from_the_trail(${made?.id ?? ""})`)
    ).rejects.toBeDefined();
  });
});
