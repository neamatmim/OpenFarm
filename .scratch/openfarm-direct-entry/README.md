# Direct entry: the farm's records written without the Playbook

2026-12-06. The Owner asked what changes if the farm uses no procedure of the Playbook at all, and chose direct
forms ("সরাসরি লেখার ফর্ম") over adopting a few standard procedures.

## Why anything is needed

Every one of these records hangs off a Step Completion (`completion_id` is not null and unique on each table), and
only a Completion of a published procedure writes them: feeding, milk_record/bulk_total, service, pregnancy_check,
dry_off, calving, weaning, stock_count, medicine_count, head_count, cash_count, and a prescribed dose (treatment
through the course). With no procedure the store never goes down, no animal is charged feed, no cow has a yield, the
breeding calendar is empty and nothing is counted.

## The design

- **One path into the data.** A form does not write the tables itself. It raises one piece of work of a farm-kept
  _direct procedure_ at the moment it says, then writes it up at once through `recordHeld` → finish → approve, exactly
  as `writeUpLate` does (dated at its dueAt). Reports, costs, corrections (`correctStep`), the audit trail, sign-off and
  the closed month all meet it as ordinary work.
- **Direct procedures.** One per form, made on first use from the matching standard procedure's own effect Step(s),
  with no trigger (raises nothing), named apart from the standard so it never clashes with one or is marked as one
  (`keepStandardKeys`). `sop_definition.direct_kind` (new column, unique per farm where set) marks them; the Playbook
  page, the standards offer, going-live counts and the work lists leave them out. Migration.
- **Never twice.** Where the Playbook already has open work with the same effect for that Pen / session / animal on
  that day, the form fills that work instead of raising its own.
- **Who and how far back.** As written-up-late: the Owner any day, the Manager within `managerCorrectionDays`. Barn Staff
  may write feeding and milking for their own Pens, today and yesterday, and it waits for sign-off like any work. The
  Vet writes services, pregnancy checks and doses.

## Tickets, in order

1. Direct procedures + feeding: column + migration, `directProcedureOf(kind)`, `writeDirect`, the never-twice rule,
   a feeding form on the Pen / feed page (one feed, or several days at once by reusing the late sheet's grid).
2. Milking: session, date, each cow in milk in the Pen (as she stood then), the tank's total.
3. A prescribed dose from the animal's prescription, and a Campaign dose over Pens (lot number).
4. Counts: the feed store, medicines, heads per Pen, cash in hand.
5. Breeding: service (straw counted off), pregnancy check, dry-off, calving (calves registered), weaning.

Each ticket: proof by switching the guard off, the four suites, `check:changed`, the page opened on the seed server.

## Not changing

The Playbook stays as it is; nothing is removed. A farm may use both: the never-twice rule keeps them apart.
