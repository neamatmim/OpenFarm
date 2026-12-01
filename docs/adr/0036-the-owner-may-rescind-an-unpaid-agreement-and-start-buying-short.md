---
status: accepted
date: 2026-12-01
---

# The Owner may rescind an unpaid Agreement, and start buying short of the Cattle Parts

A Venture paid by the month could not start buying until every signed Unit's **Cattle Part** was in. On a real Venture
the Floor was met by signatures while ৳2,75,625 of Cattle Parts had not come, and nothing the Owner could do in the app
would move it: the investors who had not paid could neither be let go nor waited for while the others' cattle were
bought. On 2026-12-01 the Owner asked for both.

**This goes against the signed papers, and the Owner chose it knowing so.** Every Agreement on a Venture paid by the
month carries clause M2, approved word for word by the lawyer and the Shariah scholar on 2026-10-02: "Buying does not
start until every Investor's Cattle Part is in." Nothing in the paper lets the Farm take an Investor's Units back, and the
advisers' answer to Q6 was that unpaid Units stay empty and the Agreement stands. Offered the choice — the Investor's
consent, new wording for the advisers first, both, or the Owner alone — the Owner chose to decide alone and to take it
to the lawyer themself. The app does what the Owner says and records that they said it; it does not ask the Investor.

- **Rescind an Agreement.** While the Venture is Open, the Owner may rescind one Investor's Agreement whose Cattle Part
  is not all in. All its Units are freed, never some of them, and every taka it paid goes back: one refund for each
  capital movement, with the day and the bank reference of the transfer that sent it, as calling a Venture off does. The
  Agreement is kept, marked rescinded with the day, the Owner and the reason, so the paper, its refunds and the trail
  still say what happened. The Farm's own Units are never rescinded this way: the Farm owes itself nothing.
- **A rescinded Agreement counts for nothing.** Its Units are free to sign again, and it is out of the Floor, the Cattle
  Parts still to come, the Monthly Sums, the month's capital grid, statements, Amendments, the Settlement and the count
  of Investors. Its Investor may not sign the same Venture again: one Agreement per person per Venture still holds, and
  their paper on it is the rescinded one.
- **Called rescinding, not releasing.** A **Release** is a bull let out of Quarantine; one word for two acts would
  read the same in a search and in the trail.
- **Start buying short.** The Floor still has to be met. When Cattle Parts are still to come the Owner may start buying
  anyway, saying how much is short; the server refuses if that is not what is short when it asks, so a payment landing
  meanwhile cannot be started over unseen. The Audit Event's reason says the amount.
- **What is short is still owed.** A Cattle Part not in when buying started stays owed. It may be paid until selling
  starts, goes to the cattle side while the Venture is still buying, and at Settlement the Investor shares by what they
  actually paid (M3, M4) — nothing new.

**Consequences:**

- `investment_agreement` gains `rescinded_at`, `rescinded_by` and `rescinded_reason`. A read that counts what a Venture is
  bound by filters on `rescindedAt` being null (`STILL_BOUND`); one that answers for the paper itself, or keeps a Pay-in
  Code unique, does not.
- Capital, Pay-in Notes and Amendments are refused against a rescinded Agreement.
- The standard wording still prints M2 on new Agreements. Changing it is the advisers' to approve; until then a new paper
  promises what the app no longer holds the Owner to.
- The Investor is not told by the app. Whether and how to tell them is the Owner's.
