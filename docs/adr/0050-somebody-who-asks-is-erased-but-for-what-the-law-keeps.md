---
status: accepted
date: 2026-12-05
---

# Somebody who asks is erased, but for what the law has the farm keep

The privacy notice «আপনার তথ্য» tells every Investor that they may ask for their data to be erased, that their Agreements and
money records are kept for twelve years, and that the rest goes. Nothing in the app did it. The Owner asked for what
Bangladesh's law requires.

## What the law says

The **Personal Data Protection Act 2026** (Act 63 of 2026), read in its Bangla text on bdlaws:

- **s.10:** the request is in writing. What the farm did is kept for audit, and the person is told.
- **s.13(2):** everything held on them is erased when its purpose is over or they withdraw the consent it rested on.
- **s.13(3)(গ):** it may be refused for what is kept to meet a legal duty.
- **s.14(6):** where the Authority orders a change passed on, it reaches copies too. There are no regulations yet, and no
  order is made by a farm erasing its own records.
- **s.18:** nothing is held past the period regulations set. None is set.
- **s.19:** the record that data was erased is kept, for at least five years.

Why twelve years for the books is in `docs/research/bangladesh-pooled-investment.md`.

## Decision

- **How much goes depends on one thing: whether they ever signed an Agreement.** Somebody who never did is erased whole: their
  record, Nominees, Requests, papers, photographs, sign-in, and every notice that named them. Somebody who did keeps their
  Agreements, Nominations and money, with the name, mobile, address, NID and bank account on them, until twelve years after the
  last day anything happened under them. Their email, sign-in, photographs, words and every offer that came to nothing go.
- **Not while their money is in a Venture still running.** The purpose is not over. They are told so, and the Owner can take
  their portal access away at once.
- **The same for somebody sent an Application Link** who never became an Investor, whatever became of it.
- **The Owner's alone, with the password, and never undone.** The day and how they asked are written down: a signed letter, or a
  message from their own number, as the notice has it.
- **They are answered on paper**: what went, what is kept, why, and until when, and that they may complain to the Authority.
  It is laid out once, as it is done, since afterwards the farm may not know their name.
- **The trail keeps who did what and when, and loses what it said of them.** It is otherwise never changed, and the database
  refuses it. One database function, `erase_from_the_trail`, is the only way
  in: it takes a Data Erasure's id, finds what is theirs by itself, and runs once for each. The app's own login may run it and
  may still change nothing.
- **A whole erasure leaves an empty row** in the Investors, so that what names it holds together. It is listed nowhere, and is
  never put right or brought back.
- **The copies are not reached into.** They are locked, not opened, and go in their own time: nights in ninety days, months in
  twelve years. The answer says so. Brought back from one, the farm erases again whoever was erased since it was taken, from
  the answers on file, which carry the record's number (the restore runbook).

## Not chosen

- **Erasing by itself once the twelve years are up.** Nothing reaches it before 2038, the period may be set by regulations
  first, and an erasure nobody asked for is the one that takes a disputed payout's evidence with it. The day is kept on the
  Data Erasure, and shown.
- **Replacing names with codes everywhere.** The papers they signed are photographs with their names on them.
- **The same act for staff, buyers and sellers.** The Act covers them too. What the farm holds on them is its books and its
  animals' records, and nobody has been promised more. It waits for somebody to ask.

## For the lawyer

Two lines worth a look at the next review, neither of which changes what is built: that a farm which is not a company is under
the Companies Act's twelve years by choice rather than by law, with tax reaching back six assessment years; and that a month's
locked copy keeps what was erased for as long.
