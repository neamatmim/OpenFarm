# How long a medicine holds cattle in Bangladesh

**Question:** The Vet writes each product's milk and meat Withdrawal days from its label. What published figures can stand beside the boxes, so a figure can be checked before it is written?

**Researched:** 4 December 2026.

## What the country says

- No Act, rule or DLS guideline found gives a withdrawal table for cattle ([`bangladesh-regulatory.md`](./bangladesh-regulatory.md) §3.4).
- The _Bangladesh National Veterinary Formulary 2023_ (DGDA, 1st edition, September 2023, ISBN 978-984-35-9019-0) gives withdrawal periods for most medicines it lists. [DGDA's copy](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-dgda/2024/12/31bf9a32447e4f02861b0a0605ac0dde.pdf) was read in full as text. The page numbers in `packages/domain/src/veterinary-formulary.ts` are the ones printed on it (the PDF's own count less 15).
- It gives none for meloxicam, ceftriaxone, or the cattle vaccines (FMD, anthrax, black quarter, lumpy skin). Calcium borogluconate and cypermethrin for cattle were not found in it.

Hours are rounded up to whole days: amoxicillin's 3 days and 6 hours is 4.

## Left out on purpose

- **Tilmicosin and tylosin.** The book gives milk as nil for both. For tilmicosin it also says, on the same page, that it stays in milk for up to 42 days and must not be given to a cow in milk. A figure the book itself contradicts is not shown, and tylosin's, given in the same words, is left to the label.
- Medicines it gives poultry figures for only.

## Where a label elsewhere holds longer

Opened and read on 4 December 2026, in the EU's veterinary medicines database:

| Ingredient                       | Formulary, meat | Label                                                                                                    | Meat     | Milk                   |
| -------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------- | -------- | ---------------------- |
| Gentamicin                       | 12 days         | [Genta 50 mg/ml, Ireland](https://medicines.health.europa.eu/veterinary/en/600000080522)                 | 214 days | 7 days                 |
| Nitroxynil                       | 30 days         | [Trodax 340 mg/ml, Ireland (surrendered)](https://medicines.health.europa.eu/veterinary/en/600000064368) | 60 days  | none listed            |
| Triclabendazole                  | 28 days         | [Fasinex 240, Ireland](https://medicines.health.europa.eu/veterinary/en/600000064283)                    | 56 days  | 37 days, dry cows only |
| Ivermectin 1%                    | 35 days         | [Ivomec 1%, Belgium](https://medicines.health.europa.eu/veterinary/en/600000086014)                      | 49 days  | none listed            |
| Penicillin + dihydrostreptomycin | 4–10 and 5 days | [PEN/STREP, Ireland](https://medicines.health.europa.eu/veterinary/en/600000064463)                      | 21 days  | 48 hours               |

The US rule for ivermectin injection is 35 days, as the Formulary's, and bars it in dairy cows of breeding age ([21 CFR 522.1192](https://www.law.cornell.edu/cfr/text/21/522.1192)).

**Not opened, so not in the app:** search results quoted long-acting oxytetracycline labels at 28–35 days for meat and 7–10 for milk, against the Formulary's 21 and 6. The database refused those pages (HTTP 429) each time. Worth opening another day.

## What the app does with it

It shows the figures beside the Vet's boxes and on the Standards and sources page. It writes none of them: the label on the bottle comes first, and the days are the Vet's.
