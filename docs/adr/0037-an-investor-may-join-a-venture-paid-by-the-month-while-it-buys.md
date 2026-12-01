---
status: accepted
date: 2026-12-01
---

# An Investor may join a Venture paid by the month while it buys

A Venture's Units were fixed the moment it started buying: no new Investor, no top-up. With ADR 0036 the Owner may start
buying short of the Cattle Parts and rescind an Agreement nothing came in on, which leaves Units free while the lorries
are still going out. On 2026-12-01 the Owner asked whether investors could still be added or removed once buying runs,
and chose two of the three things offered.

- **Signing while it buys.** A Venture paid by the month takes new signatures while it is Open and while it is Buying
  (`takesSignatures`), for the Units left, at the price per Unit and on the terms every Agreement on it was signed on. A
  Cattle Part paid then still buys cattle. Once buying closes it takes none: a newcomer's money would have no animals to
  buy, only animals somebody else's money bought. A Venture paid before buying is not changed — its capital is taken
  only while it is Open.
- **What they owe from when.** Their schedule is everybody's. Every Monthly Sum whose day has gone by, and their Cattle
  Part, is owed from the day they sign (`owedFrom`): due that day, late after it, missed seven days on — never missed on
  the day they join. For anybody who signed while the Venture was Open every sum's day is after their signing, so
  nothing about them moves.
- **Rescinding while it buys.** An Agreement may be rescinded while the Venture buys only when nothing has been paid on
  it. Once money has come in it may already be cattle, with no cash to send back.
- **Not built: buying out somebody who has paid.** What they would be owed — what they paid, or their share of the herd
  as it stands — is the advisers' to say before anything is built.

**Consequences:**

- Joining late, an Investor shares in animals bought before they joined, on the same price per Unit. At Settlement they
  share by what they actually paid (M4), as everybody does. The Owner accepted that as fair.
- `sumsStandingOf` and `sumStateOf` take the day the Agreement was signed, required, so no reader can forget it.
- The check is asked behind the Farm lock in `writeAgreement` as well as before it, so buying closing at the same moment
  refuses the signature.
- Requests to Join and the portal are unchanged: they run while a Venture is Open. A late joiner is signed on paper by
  the Owner, or by an Agreement Offer already out.
