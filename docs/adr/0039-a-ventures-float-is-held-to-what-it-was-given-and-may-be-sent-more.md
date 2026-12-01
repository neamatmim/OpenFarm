---
status: accepted
date: 2026-12-01
---

# A Venture's Float is held to what it was given, and may be sent more

A Venture's animals on an outing are bought from its **Buying Float**. Until now, nothing stopped the Manager taking in
a Venture's bull after that Float was spent. The overspend showed only when the outing was counted home: refused, or
accepted with a reason such as "the Farm's notes added for a dear bull". By then, Investors' cattle had been bought with
somebody else's cash. A Venture could also send only one Float per outing, so a Float that ran short at the livestock
market had no proper way to be topped up. On 2026-12-01 the Owner asked how buying went on after a Venture's Float ran
out, and chose to block it and allow more to be sent.

- **Held to what it was given.** Taking in a Venture's animal on an outing is refused (`float_spent`, with the
  `shortMoney` still needed) when that Venture's Float would no longer cover everything it has bought there. That is
  her price and toll, every other animal it bought on the outing, and its share of the lorry. The check runs after her
  money is booked, so it reads the outing as it will stand. A Correction to her price, toll, owner or outing is held the
  same way. A Correction to anything else is not, so it is never refused because the Float ran short later.
- **Sent more.** While a Venture's Float on an outing is still out, the Owner may send more on it
  (`ventures.floats.more`). It is a new Venture Movement, `float_more`, a transfer of its own by bank with its day and
  reference. It is held to the Cattle Budget as the Float was. Its cash goes into the hand already carrying the Float,
  unless another hand is named.
- **Counted as one.** Everywhere the Float's amount is read — counting it home alone or with the whole outing, the
  outing list, and the hand that carries it — the amount is the Float plus everything sent after it
  (`floatGivenMoney`). Counting home, and taking a count back, close and reopen them all together (`closeTheFloat`).

**Consequences:**

- The Farm's own Float is not held this way: the Farm's animals are paid for from its own cash in any hand.
- The Intake sheet says what is left of the Venture's Float on the outing, and warns before saving when her price and
  toll come to more.
- A new movement kind needs its database check widened: migration `20261201180857_float_more`.
