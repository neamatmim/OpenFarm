---
status: accepted
date: 2026-12-01
---

# One outing may buy for the Farm and several Ventures

Since 2026-10-02 an outing to the livestock market was paid for by one purse: a Venture's **Buying Float** and the
Farm's never went on the same lorry, and every animal it brought home belonged to whoever paid for it. The farm does
not work like that. One lorry goes to the livestock market and buys for the Farm and for the Ventures that are buying,
all on the same day. On 2026-12-01 the Owner asked for that, and chose:

- **Who:** the Farm and any number of Ventures. Each sends its own Float on the outing: the Farm's is a Handover
  naming it, and each Venture's is a `float_out`, one per Venture per outing. Every animal belongs to the purse whose
  Float paid for her. A Venture's bull needs that Venture's own Float on the outing (`no_float_on_the_trip`, as
  before). The Farm's own may come home on any outing, paid from the Farm's Float or from the hand that carried the
  Farm's cash.
- **What the outing cost:** the broker, the lorry and keeping the men are shared by **head** across every animal the
  outing brought home. That is already how each animal's cost is worked out (`tripShares`). Each purse books its share
  as its own Money Event, out of its own money (`outingCostByPurse`), rounded to the paisa so the shares add up. An
  outing nobody came home on is shared evenly by the Floats that went on it, and is the Farm's where none did. The
  shares are booked again whenever the outing's cost, its animals, their owners or its Floats change. Market Toll is
  still per animal.
- **Counting home:** **once**, for every Float on the outing (`buyingTrips.countHome`):
  - The Manager counts all the cash that came back together, and the app works out each purse's part: what it was
    given, less its animals, their Toll and its share of the lorry (`outingCountOf`).
  - The cash must be every part added together, to the paisa. Otherwise it is refused short or over, with the gap.
  - It is also refused (`float_overspent`) if any Float bought more than it was given. The pocket may add up, but the
    rest of that Venture's bulls were paid with another purse's cash.
  - Each Venture's part goes back into its account with a deposit slip, and the Farm's part goes to the Owner's hand.
    Every Float on the outing closes together.

**Consequences:**

- `money_event_source_uidx` now covers (source, record, purse), so an outing can book one share per purse. Only
  `buying_trip` books per purse (`BOOKED_PER_PURSE`); every other record still books one Money Event.
  `venture_movement_float_uidx` now covers (outing, Venture).
- Once any Float on an outing has been counted, the outing takes no new animal, no cost change and no new Float. The
  count was signed against each purse's share. The purse-by-purse counts still work: a Venture's (`ventureId` names
  which one on a shared outing) and the Farm's. A Float may still be counted on its own, for example when a Venture's
  difference needs explaining, which the one count does not allow. The rest of the outing is then counted purse by
  purse too.
- A Farm animal on an outing that only a Venture's Float went on is no longer refused. The Intake sheet first assumes
  she belongs to the outing's one Venture, so a bull is not made the Farm's by a forgotten box.
- The refusals `trip_is_the_farms`, `trip_is_another_ventures` and `not_whose_float_bought_her` are gone.
- The Reimbursement is unchanged. Each Venture paid its share of the lorry from its own Float, so the Farm is owed
  none of it.
