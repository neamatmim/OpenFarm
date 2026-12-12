import { defineRelations } from "drizzle-orm";

import * as schema from "./schema";

export const relations = defineRelations(schema, (r) => ({
  supplierPayment: {
    invoice: r.one.supplierInvoice({
      from: r.supplierPayment.invoiceId,
      to: r.supplierInvoice.id,
      optional: false,
    }),
  },
  supplierProfile: {
    counterparty: r.one.counterparty({
      from: r.supplierProfile.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
  },
  supplierInvoice: {
    supplier: r.one.counterparty({
      from: r.supplierInvoice.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
    deliveries: r.many.feedIn({
      from: r.supplierInvoice.id,
      to: r.feedIn.supplierInvoiceId,
    }),
    medicines: r.many.medicinePurchase({
      from: r.supplierInvoice.id,
      to: r.medicinePurchase.supplierInvoiceId,
    }),
    category: r.one.moneyCategory({
      from: r.supplierInvoice.categoryId,
      to: r.moneyCategory.id,
    }),
    payments: r.many.supplierPayment({
      from: r.supplierInvoice.id,
      to: r.supplierPayment.invoiceId,
    }),
    /** What was taken off it of what he held. */
    heldUses: r.many.supplierHeldUse({
      from: r.supplierInvoice.id,
      to: r.supplierHeldUse.invoiceId,
    }),
    photo: r.one.supplierInvoicePhoto({
      from: r.supplierInvoice.id,
      to: r.supplierInvoicePhoto.invoiceId,
    }),
  },
  feedPurchaseOrder: {
    feedItem: r.one.feedItem({
      from: r.feedPurchaseOrder.feedItemId,
      to: r.feedItem.id,
      optional: false,
    }),
    supplier: r.one.counterparty({
      from: r.feedPurchaseOrder.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
    assignee: r.one.user({
      from: r.feedPurchaseOrder.assignedTo,
      to: r.user.id,
      optional: false,
    }),
    receipts: r.many.feedIn({
      from: r.feedPurchaseOrder.id,
      to: r.feedIn.purchaseOrderId,
    }),
  },
  financialYearChange: {
    recorder: r.one.user({
      from: r.financialYearChange.recordedBy,
      to: r.user.id,
    }),
    withdrawer: r.one.user({
      from: r.financialYearChange.withdrawnBy,
      to: r.user.id,
    }),
  },
  restoreDrill: {
    doer: r.one.user({
      from: r.restoreDrill.doneBy,
      to: r.user.id,
      optional: false,
    }),
    recorder: r.one.user({
      from: r.restoreDrill.recordedBy,
      to: r.user.id,
      optional: false,
    }),
  },
  shed: {
    pens: r.many.pen({ from: r.shed.id, to: r.pen.shedId }),
  },
  voidedPhoto: {
    voider: r.one.user({ from: r.voidedPhoto.voidedBy, to: r.user.id }),
  },
  pen: {
    shed: r.one.shed({ from: r.pen.shedId, to: r.shed.id, optional: false }),
    animals: r.many.animal({ from: r.pen.id, to: r.animal.penId }),
  },
  animal: {
    pen: r.one.pen({ from: r.animal.penId, to: r.pen.id, optional: false }),
    breed: r.one.breed({ from: r.animal.breedId, to: r.breed.id }),
    moves: r.many.animalMove({ from: r.animal.id, to: r.animalMove.animalId }),
    observations: r.many.observation({
      from: r.animal.id,
      to: r.observation.animalId,
    }),
    retags: r.many.retag({ from: r.animal.id, to: r.retag.animalId }),
    /** Every Step done or skipped about her, whatever the work was. */
    stepCompletions: r.many.stepCompletion({
      from: r.animal.id,
      to: r.stepCompletion.animalId,
    }),
    milkRecords: r.many.milkRecord({
      from: r.animal.id,
      to: r.milkRecord.animalId,
    }),
    diagnoses: r.many.diagnosis({
      from: r.animal.id,
      to: r.diagnosis.animalId,
    }),
    prescriptions: r.many.prescription({
      from: r.animal.id,
      to: r.prescription.animalId,
    }),
    treatments: r.many.treatment({
      from: r.animal.id,
      to: r.treatment.animalId,
    }),
    /** Her Weaning, once she is weaned. */
    weaning: r.one.weaning({
      from: r.animal.id,
      to: r.weaning.animalId,
    }),
    /** How she went, for an animal who has left. */
    mortality: r.one.mortality({
      from: r.animal.id,
      to: r.mortality.animalId,
    }),
    /** How she arrived, for an animal the farm bought in. */
    intake: r.one.intake({ from: r.animal.id, to: r.intake.animalId }),
    /** Every time she came to the Farm's Fattening side other than by Intake: the latest holds her window. */
    joinings: r.many.fatteningJoining({
      from: r.animal.id,
      to: r.fatteningJoining.animalId,
    }),
    /** What the Owner says a dairy cow bought, or here before the books, was taken on at. */
    entryPrice: r.one.dairyEntryPrice({
      from: r.animal.id,
      to: r.dairyEntryPrice.animalId,
    }),
    /** Every time she has been on the scale. Fattening is the difference between them. */
    weighIns: r.many.weighIn({ from: r.animal.id, to: r.weighIn.animalId }),
    /** Every time she has been served, the ones that did not take included. */
    services: r.many.service({ from: r.animal.id, to: r.service.animalId }),
    /** Every pregnancy she lost before calving. */
    abortions: r.many.abortion({ from: r.animal.id, to: r.abortion.animalId }),
    /** Every answer somebody gave when she was raised as a Repeat Breeder. */
    repeatBreederAnswers: r.many.repeatBreederAnswer({
      from: r.animal.id,
      to: r.repeatBreederAnswer.animalId,
    }),
    /** Every time she has calved. */
    calvings: r.many.calving({ from: r.animal.id, to: r.calving.damId }),
    /** Every time she was dried off, a Lactation to each. */
    dryOffs: r.many.dryOff({ from: r.animal.id, to: r.dryOff.animalId }),
    /** Her mother, for a calf born on this farm. */
    dam: r.one.animal({ from: r.animal.damId, to: r.animal.id }),
    /** Every time the Vet checked whether she was carrying, the negatives included. */
    pregnancyChecks: r.many.pregnancyCheck({
      from: r.animal.id,
      to: r.pregnancyCheck.animalId,
    }),
    /** How she left, for an animal sold to a buyer. */
    sale: r.one.sale({ from: r.animal.id, to: r.sale.animalId }),
    /** The Manager's last word on a Ready-for-Sale suggestion about her. */
    readySetAside: r.one.readySetAside({
      from: r.animal.id,
      to: r.readySetAside.animalId,
    }),
    /** The Venture whose animal she is, where she is not the Farm's own. */
    owner: r.one.venture({
      from: r.animal.ownerVentureId,
      to: r.venture.id,
    }),
  },
  service: {
    animal: r.one.animal({
      from: r.service.animalId,
      to: r.animal.id,
      optional: false,
    }),
    /** The farm's own bull, for a natural service. */
    sire: r.one.animal({ from: r.service.sireAnimalId, to: r.animal.id }),
  },
  ventureMovement: {
    /** The Venture whose money moved. */
    venture: r.one.venture({
      from: r.ventureMovement.ventureId,
      to: r.venture.id,
      optional: false,
    }),
  },
  moneyEvent: {
    category: r.one.moneyCategory({
      from: r.moneyEvent.categoryId,
      to: r.moneyCategory.id,
      optional: false,
    }),
    counterparty: r.one.counterparty({
      from: r.moneyEvent.counterpartyId,
      to: r.counterparty.id,
    }),
    approver: r.one.user({ from: r.moneyEvent.approvedBy, to: r.user.id }),
    // Who typed it: named beside an entry that looks like a second of it.
    recorder: r.one.user({ from: r.moneyEvent.recordedBy, to: r.user.id }),
    receipt: r.one.moneyReceipt({
      from: r.moneyEvent.id,
      to: r.moneyReceipt.moneyEventId,
    }),
    /** The Venture whose money this was, where it was not the Farm's. */
    purse: r.one.venture({
      from: r.moneyEvent.purseVentureId,
      to: r.venture.id,
    }),
    /** The Venture whose animals alone a Herd Cost is charged to, where it is one Venture's. */
    chargedVenture: r.one.venture({
      from: r.moneyEvent.chargedVentureId,
      to: r.venture.id,
    }),
    /** Whose Cash in Hand it went into or came out of. */
    holder: r.one.user({ from: r.moneyEvent.heldBy, to: r.user.id }),
  },
  wageDraw: {
    person: r.one.counterparty({
      from: r.wageDraw.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
    taken: r.many.wageDrawTaken({
      from: r.wageDraw.id,
      to: r.wageDrawTaken.drawId,
    }),
  },
  handover: {
    giver: r.one.user({ from: r.handover.fromUserId, to: r.user.id }),
    taker: r.one.user({ from: r.handover.toUserId, to: r.user.id }),
    trip: r.one.buyingTrip({
      from: r.handover.buyingTripId,
      to: r.buyingTrip.id,
    }),
  },
  cashCount: {
    counter: r.one.user({ from: r.cashCount.userId, to: r.user.id }),
  },
  headCount: {
    pen: r.one.pen({ from: r.headCount.penId, to: r.pen.id, optional: false }),
    counter: r.one.user({ from: r.headCount.countedBy, to: r.user.id }),
  },
  missing: {
    animal: r.one.animal({
      from: r.missing.animalId,
      to: r.animal.id,
      optional: false,
    }),
    pen: r.one.pen({ from: r.missing.penId, to: r.pen.id, optional: false }),
    finder: r.one.user({ from: r.missing.foundBy, to: r.user.id }),
  },
  weaning: {
    animal: r.one.animal({
      from: r.weaning.animalId,
      to: r.animal.id,
      optional: false,
    }),
  },
  supplierHeld: {
    supplier: r.one.counterparty({
      from: r.supplierHeld.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
    category: r.one.moneyCategory({
      from: r.supplierHeld.categoryId,
      to: r.moneyCategory.id,
    }),
    feedIn: r.one.feedIn({
      from: r.supplierHeld.feedInId,
      to: r.feedIn.id,
    }),
    medicinePurchase: r.one.medicinePurchase({
      from: r.supplierHeld.medicinePurchaseId,
      to: r.medicinePurchase.id,
    }),
  },
  supplierHeldUse: {
    supplier: r.one.counterparty({
      from: r.supplierHeldUse.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
    category: r.one.moneyCategory({
      from: r.supplierHeldUse.categoryId,
      to: r.moneyCategory.id,
    }),
    invoice: r.one.supplierInvoice({
      from: r.supplierHeldUse.invoiceId,
      to: r.supplierInvoice.id,
    }),
  },
  semen: {
    movements: r.many.strawMovement({
      from: r.semen.id,
      to: r.strawMovement.semenId,
    }),
  },
  strawMovement: {
    semen: r.one.semen({
      from: r.strawMovement.semenId,
      to: r.semen.id,
      optional: false,
    }),
  },
  wageEarner: {
    person: r.one.counterparty({
      from: r.wageEarner.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
    attendance: r.many.attendance({
      from: r.wageEarner.id,
      to: r.attendance.wageEarnerId,
    }),
  },
  attendance: {
    wageEarner: r.one.wageEarner({
      from: r.attendance.wageEarnerId,
      to: r.wageEarner.id,
      optional: false,
    }),
  },
  reservation: {
    buyer: r.one.counterparty({
      from: r.reservation.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
    animals: r.many.reservedAnimal({
      from: r.reservation.id,
      to: r.reservedAnimal.reservationId,
    }),
    earnest: r.many.earnestMoney({
      from: r.reservation.id,
      to: r.earnestMoney.reservationId,
    }),
  },
  reservedAnimal: {
    reservation: r.one.reservation({
      from: r.reservedAnimal.reservationId,
      to: r.reservation.id,
      optional: false,
    }),
    animal: r.one.animal({
      from: r.reservedAnimal.animalId,
      to: r.animal.id,
      optional: false,
    }),
    sale: r.one.sale({
      from: r.reservedAnimal.saleId,
      to: r.sale.id,
    }),
  },
  earnestMoney: {
    reservation: r.one.reservation({
      from: r.earnestMoney.reservationId,
      to: r.reservation.id,
      optional: false,
    }),
  },
  crop: {
    lines: r.many.cropLine(),
  },
  cropLine: {
    crop: r.one.crop({
      from: r.cropLine.cropId,
      to: r.crop.id,
      optional: false,
    }),
    money: r.one.moneyEvent({
      from: r.cropLine.moneyEventId,
      to: r.moneyEvent.id,
    }),
    bill: r.one.supplierInvoice({
      from: r.cropLine.supplierInvoiceId,
      to: r.supplierInvoice.id,
    }),
    receivable: r.one.statedReceivable({
      from: r.cropLine.receivableId,
      to: r.statedReceivable.id,
    }),
    feedIn: r.one.feedIn({
      from: r.cropLine.feedInId,
      to: r.feedIn.id,
    }),
    sale: r.one.storeSale({
      from: r.cropLine.storeSaleId,
      to: r.storeSale.id,
    }),
    movement: r.one.farmProductMovement({
      from: r.cropLine.productMovementId,
      to: r.farmProductMovement.id,
    }),
  },
  farmProductMovement: {
    product: r.one.farmProduct({
      from: r.farmProductMovement.productId,
      to: r.farmProduct.id,
      optional: false,
    }),
    recorder: r.one.user({
      from: r.farmProductMovement.recordedBy,
      to: r.user.id,
    }),
  },
  storeSale: {
    recorder: r.one.user({
      from: r.storeSale.recordedBy,
      to: r.user.id,
    }),
    buyer: r.one.counterparty({
      from: r.storeSale.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
    feedItem: r.one.feedItem({
      from: r.storeSale.feedItemId,
      to: r.feedItem.id,
    }),
    product: r.one.farmProduct({
      from: r.storeSale.productId,
      to: r.farmProduct.id,
    }),
    receivable: r.one.statedReceivable({
      from: r.storeSale.receivableId,
      to: r.statedReceivable.id,
    }),
  },
  statedReceivable: {
    category: r.one.moneyCategory({
      from: r.statedReceivable.categoryId,
      to: r.moneyCategory.id,
    }),
    buyer: r.one.counterparty({
      from: r.statedReceivable.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
  },
  receivablePayment: {
    category: r.one.moneyCategory({
      from: r.receivablePayment.categoryId,
      to: r.moneyCategory.id,
    }),
    buyer: r.one.counterparty({
      from: r.receivablePayment.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
  },
  medicinePurchase: {
    product: r.one.drugProduct({
      from: r.medicinePurchase.drugProductId,
      to: r.drugProduct.id,
      optional: false,
    }),
    seller: r.one.counterparty({
      from: r.medicinePurchase.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
  },
  vetFee: {
    animals: r.many.vetFeeAnimal({
      from: r.vetFee.id,
      to: r.vetFeeAnimal.vetFeeId,
    }),
  },
  vetFeeAnimal: {
    animal: r.one.animal({
      from: r.vetFeeAnimal.animalId,
      to: r.animal.id,
      optional: false,
    }),
  },
  dispatch: {
    buyer: r.one.counterparty({
      from: r.dispatch.buyerId,
      to: r.counterparty.id,
      optional: false,
    }),
    buyerStatement: r.one.buyerStatement({
      from: r.dispatch.buyerStatementId,
      to: r.buyerStatement.id,
    }),
  },
  buyerStatement: {
    buyer: r.one.counterparty({
      from: r.buyerStatement.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
    dispatches: r.many.dispatch({
      from: r.buyerStatement.id,
      to: r.dispatch.buyerStatementId,
    }),
  },
  stockCount: {
    feedItem: r.one.feedItem({
      from: r.stockCount.feedItemId,
      to: r.feedItem.id,
      optional: false,
    }),
    /** Who counted. */
    counter: r.one.user({ from: r.stockCount.countedBy, to: r.user.id }),
  },
  medicineCount: {
    product: r.one.drugProduct({
      from: r.medicineCount.drugProductId,
      to: r.drugProduct.id,
      optional: false,
    }),
    /** Who counted. */
    counter: r.one.user({ from: r.medicineCount.countedBy, to: r.user.id }),
  },
  feedIn: {
    feedItem: r.one.feedItem({
      from: r.feedIn.feedItemId,
      to: r.feedItem.id,
      optional: false,
    }),
    /** Who the farm bought it from — the seller, as on an Intake. Null for a Harvest. */
    seller: r.one.counterparty({
      from: r.feedIn.counterpartyId,
      to: r.counterparty.id,
    }),
    /** The Feed Making that made it, for made feed. */
    making: r.one.feedMaking({
      from: r.feedIn.feedMakingId,
      to: r.feedMaking.id,
    }),
    /** Its shares of what bringing it here cost: one for each Feed Carriage that brought it. */
    carried: r.many.feedCarriageLot({
      from: r.feedIn.id,
      to: r.feedCarriageLot.feedInId,
    }),
  },
  feedCarriage: {
    /** Who was paid for bringing it. */
    paidTo: r.one.counterparty({
      from: r.feedCarriage.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
    lots: r.many.feedCarriageLot({
      from: r.feedCarriage.id,
      to: r.feedCarriageLot.carriageId,
    }),
  },
  feedCarriageLot: {
    carriage: r.one.feedCarriage({
      from: r.feedCarriageLot.carriageId,
      to: r.feedCarriage.id,
      optional: false,
    }),
    lot: r.one.feedIn({
      from: r.feedCarriageLot.feedInId,
      to: r.feedIn.id,
      optional: false,
    }),
  },
  feedMaking: {
    output: r.one.feedItem({
      from: r.feedMaking.outputFeedItemId,
      to: r.feedItem.id,
      optional: false,
    }),
    inputs: r.many.feedMakingInput({
      from: r.feedMaking.id,
      to: r.feedMakingInput.feedMakingId,
    }),
    /** What it made, once it came into the store. */
    madeFeed: r.one.feedIn({
      from: r.feedMaking.id,
      to: r.feedIn.feedMakingId,
    }),
    recorder: r.one.user({ from: r.feedMaking.recordedBy, to: r.user.id }),
  },
  feedMakingInput: {
    feedItem: r.one.feedItem({
      from: r.feedMakingInput.feedItemId,
      to: r.feedItem.id,
      optional: false,
    }),
  },
  calving: {
    dam: r.one.animal({
      from: r.calving.damId,
      to: r.animal.id,
      optional: false,
    }),
    /** What was born — twins are two. */
    calves: r.many.animal({ from: r.calving.id, to: r.animal.calvingId }),
  },
  pregnancyCheck: {
    animal: r.one.animal({
      from: r.pregnancyCheck.animalId,
      to: r.animal.id,
      optional: false,
    }),
    /** The first service of the attempt checked. */
    service: r.one.service({
      from: r.pregnancyCheck.serviceId,
      to: r.service.id,
      optional: false,
    }),
  },
  venturePlan: {
    /** Its buying lines, in the order the Owner wrote them. */
    lines: r.many.venturePlanLine({
      from: r.venturePlan.id,
      to: r.venturePlanLine.planId,
    }),
    /** The weights from which it expects another price. */
    saleBands: r.many.venturePlanPriceBand({
      from: r.venturePlan.id,
      to: r.venturePlanPriceBand.planId,
    }),
  },
  sale: {
    animal: r.one.animal({
      from: r.sale.animalId,
      to: r.animal.id,
      optional: false,
    }),
    /** Who took her. */
    buyer: r.one.counterparty({
      from: r.sale.counterpartyId,
      to: r.counterparty.id,
      optional: false,
    }),
    recorder: r.one.user({ from: r.sale.recordedBy, to: r.user.id }),
  },
  readySetAside: {
    animal: r.one.animal({
      from: r.readySetAside.animalId,
      to: r.animal.id,
      optional: false,
    }),
    decidedBy: r.one.user({ from: r.readySetAside.setAsideBy, to: r.user.id }),
  },
  weighIn: {
    animal: r.one.animal({
      from: r.weighIn.animalId,
      to: r.animal.id,
      optional: false,
    }),
    weigher: r.one.user({ from: r.weighIn.recordedBy, to: r.user.id }),
  },
  dairyEntryPrice: {
    animal: r.one.animal({
      from: r.dairyEntryPrice.animalId,
      to: r.animal.id,
      optional: false,
    }),
  },
  fatteningJoining: {
    animal: r.one.animal({
      from: r.fatteningJoining.animalId,
      to: r.animal.id,
    }),
  },
  intake: {
    animal: r.one.animal({
      from: r.intake.animalId,
      to: r.animal.id,
      optional: false,
    }),
    /** Who the farm bought her from. */
    seller: r.one.counterparty({
      from: r.intake.counterpartyId,
      to: r.counterparty.id,
    }),
    /** The outing she came home on, when she came home on one. */
    buyingTrip: r.one.buyingTrip({
      from: r.intake.buyingTripId,
      to: r.buyingTrip.id,
    }),
    recorder: r.one.user({ from: r.intake.recordedBy, to: r.user.id }),
  },
  buyingTrip: {
    /** The Animals that came home on it. */
    intakes: r.many.intake({
      from: r.buyingTrip.id,
      to: r.intake.buyingTripId,
    }),
  },
  mortality: {
    animal: r.one.animal({
      from: r.mortality.animalId,
      to: r.animal.id,
      optional: false,
    }),
    /** Who wrote it down: a mortality is evidence, so its author is part of it. */
    recorder: r.one.user({ from: r.mortality.recordedBy, to: r.user.id }),
    /** What she is said to have died of, when a Vet concluded it — and through it, the report
     *  the farm owed the office. */
    diagnosis: r.one.diagnosis({
      from: r.mortality.diagnosisId,
      to: r.diagnosis.id,
    }),
  },
  animalMove: {
    animal: r.one.animal({
      from: r.animalMove.animalId,
      to: r.animal.id,
      optional: false,
    }),
    /** The Step that walked her, when the Playbook was what moved her. */
    completion: r.one.stepCompletion({
      from: r.animalMove.completionId,
      to: r.stepCompletion.id,
    }),
    toPen: r.one.pen({
      from: r.animalMove.toPenId,
      to: r.pen.id,
      optional: false,
    }),
    fromPen: r.one.pen({ from: r.animalMove.fromPenId, to: r.pen.id }),
    mover: r.one.user({ from: r.animalMove.movedBy, to: r.user.id }),
  },
  penRation: {
    pen: r.one.pen({ from: r.penRation.penId, to: r.pen.id, optional: false }),
    ration: r.one.ration({
      from: r.penRation.rationId,
      to: r.ration.id,
      optional: false,
    }),
  },
  ration: {
    pens: r.many.penRation({ from: r.ration.id, to: r.penRation.rationId }),
    versions: r.many.rationVersion({
      from: r.ration.id,
      to: r.rationVersion.rationId,
    }),
    currentVersion: r.one.rationVersion({
      from: r.ration.currentVersionId,
      to: r.rationVersion.id,
    }),
  },
  rationVersion: {
    ration: r.one.ration({
      from: r.rationVersion.rationId,
      to: r.ration.id,
      optional: false,
    }),
  },
  drugProduct: {
    /** Who wrote the withdrawal days — evidence at slaughter, so it is kept with them. */
    setBy: r.one.user({ from: r.drugProduct.daysSetBy, to: r.user.id }),
  },
  prescription: {
    animal: r.one.animal({
      from: r.prescription.animalId,
      to: r.animal.id,
      optional: false,
    }),
    /** What it treats: a course is given for something the Vet concluded. */
    diagnosis: r.one.diagnosis({
      from: r.prescription.diagnosisId,
      to: r.diagnosis.id,
      optional: false,
    }),
    product: r.one.drugProduct({
      from: r.prescription.productId,
      to: r.drugProduct.id,
      optional: false,
    }),
    vet: r.one.user({
      from: r.prescription.prescribedBy,
      to: r.user.id,
      optional: false,
    }),
    /** The doses it calls for, given or still owed. */
    treatments: r.many.treatment({
      from: r.prescription.id,
      to: r.treatment.prescriptionId,
    }),
  },
  treatment: {
    /** The course it belongs to, for a dose somebody prescribed. */
    prescription: r.one.prescription({
      from: r.treatment.prescriptionId,
      to: r.prescription.id,
    }),
    /** What went into her — a campaign's Version names it, a Prescription names it, and the
     *  Withdrawal is worked out from it either way. */
    product: r.one.drugProduct({
      from: r.treatment.productId,
      to: r.drugProduct.id,
      optional: false,
    }),
    animal: r.one.animal({
      from: r.treatment.animalId,
      to: r.animal.id,
      optional: false,
    }),
    /** The work raised for this dose, which says whether it is due, late or done. */
    // None for a dose not prescribed, which no work asked for.
    instance: r.one.sopInstance({
      from: r.treatment.instanceId,
      to: r.sopInstance.id,
    }),
    giver: r.one.user({ from: r.treatment.givenBy, to: r.user.id }),
  },
  campaignLotNumber: {
    instance: r.one.sopInstance({
      from: r.campaignLotNumber.instanceId,
      to: r.sopInstance.id,
      optional: false,
    }),
  },
  notifiableDisease: {
    /** Who put it on the list — the list is evidence, so its author is part of it. */
    addedByPerson: r.one.user({
      from: r.notifiableDisease.addedBy,
      to: r.user.id,
    }),
  },
  dlsReport: {
    diagnosis: r.one.diagnosis({
      from: r.dlsReport.diagnosisId,
      to: r.diagnosis.id,
      optional: false,
    }),
    /** The work raised to report it, when the farm has a procedure for it. */
    instance: r.one.sopInstance({
      from: r.dlsReport.instanceId,
      to: r.sopInstance.id,
    }),
    /** Which of the farm's listed diseases it was reported as. */
    disease: r.one.notifiableDisease({
      from: r.dlsReport.diseaseId,
      to: r.notifiableDisease.id,
    }),
    deliverer: r.one.user({ from: r.dlsReport.deliveredBy, to: r.user.id }),
  },
  roleAssignment: {
    user: r.one.user({ from: r.roleAssignment.userId, to: r.user.id }),
  },
  vetCase: {
    animal: r.one.animal({
      from: r.vetCase.animalId,
      to: r.animal.id,
      optional: false,
    }),
    vet: r.one.user({ from: r.vetCase.vetId, to: r.user.id, optional: false }),
    opener: r.one.user({ from: r.vetCase.openedBy, to: r.user.id }),
  },
  diagnosis: {
    animal: r.one.animal({
      from: r.diagnosis.animalId,
      to: r.animal.id,
      optional: false,
    }),
    /** What the round saw, when this Diagnosis answers one. */
    answers: r.one.observation({
      from: r.diagnosis.observationId,
      to: r.observation.id,
    }),
    /** The Vet whose act it is. */
    vet: r.one.user({
      from: r.diagnosis.diagnosedBy,
      to: r.user.id,
      optional: false,
    }),
    /** The report it owed the office, when the farm's list says it is notifiable. */
    report: r.one.dlsReport({
      from: r.diagnosis.id,
      to: r.dlsReport.diagnosisId,
    }),
    /** What was ordered for it — the next link in the health chain. */
    prescriptions: r.many.prescription({
      from: r.diagnosis.id,
      to: r.prescription.diagnosisId,
    }),
  },
  sopTraining: {
    definition: r.one.sopDefinition({
      from: r.sopTraining.definitionId,
      to: r.sopDefinition.id,
      optional: false,
    }),
    version: r.one.sopVersion({
      from: r.sopTraining.versionId,
      to: r.sopVersion.id,
      optional: false,
    }),
    person: r.one.user({ from: r.sopTraining.userId, to: r.user.id }),
  },
  sopDefinition: {
    versions: r.many.sopVersion({
      from: r.sopDefinition.id,
      to: r.sopVersion.definitionId,
    }),
    instances: r.many.sopInstance({
      from: r.sopDefinition.id,
      to: r.sopInstance.definitionId,
    }),
    currentVersion: r.one.sopVersion({
      from: r.sopDefinition.currentVersionId,
      to: r.sopVersion.id,
    }),
  },
  nomination: {
    nominees: r.many.nominee({
      from: r.nomination.id,
      to: r.nominee.nominationId,
    }),
    paper: r.one.nominationPaper({
      from: r.nomination.id,
      to: r.nominationPaper.nominationId,
    }),
  },
  dataErasure: {
    investor: r.one.investor({
      from: r.dataErasure.investorId,
      to: r.investor.id,
    }),
  },
  investorAccess: {
    investor: r.one.investor({
      from: r.investorAccess.investorId,
      to: r.investor.id,
    }),
  },
  paperTemplate: {
    versions: r.many.paperTemplateVersion({
      from: r.paperTemplate.id,
      to: r.paperTemplateVersion.templateId,
    }),
    currentVersion: r.one.paperTemplateVersion({
      from: r.paperTemplate.currentVersionId,
      to: r.paperTemplateVersion.id,
    }),
  },
  paperTemplateVersion: {
    template: r.one.paperTemplate({
      from: r.paperTemplateVersion.templateId,
      to: r.paperTemplate.id,
      optional: false,
    }),
  },
  sopVersion: {
    definition: r.one.sopDefinition({
      from: r.sopVersion.definitionId,
      to: r.sopDefinition.id,
      optional: false,
    }),
  },
  sopProposal: {
    definition: r.one.sopDefinition({
      from: r.sopProposal.definitionId,
      to: r.sopDefinition.id,
      optional: false,
    }),
    proposer: r.one.user({ from: r.sopProposal.proposedBy, to: r.user.id }),
    /** The Version it was drafted against: approved only while that is still the one in force. */
    basedOn: r.one.sopVersion({
      from: r.sopProposal.basedOnVersionId,
      to: r.sopVersion.id,
    }),
  },
  deviceSwitch: {
    device: r.one.shedPhone({
      from: r.deviceSwitch.deviceId,
      to: r.shedPhone.id,
      optional: false,
    }),
  },
  sopInstance: {
    /** The Lot Number a vaccination Campaign was given from. */
    campaignLotNumber: r.one.campaignLotNumber({
      from: r.sopInstance.id,
      to: r.campaignLotNumber.instanceId,
    }),
    /** The report this work is about, when a notifiable Diagnosis raised it. */
    report: r.one.dlsReport({
      from: r.sopInstance.id,
      to: r.dlsReport.instanceId,
    }),
    definition: r.one.sopDefinition({
      from: r.sopInstance.definitionId,
      to: r.sopDefinition.id,
      optional: false,
    }),
    version: r.one.sopVersion({
      from: r.sopInstance.versionId,
      to: r.sopVersion.id,
      optional: false,
    }),
    pen: r.one.pen({
      from: r.sopInstance.penId,
      to: r.pen.id,
    }),
    completions: r.many.stepCompletion({
      from: r.sopInstance.id,
      to: r.stepCompletion.instanceId,
    }),
    /** The animal this work is about, when something that happened to her raised it. */
    animal: r.one.animal({ from: r.sopInstance.animalId, to: r.animal.id }),
    /** The dose this work gives, when a Prescription raised it: one Treatment per piece of work. */
    dose: r.one.treatment({
      from: r.sopInstance.id,
      to: r.treatment.instanceId,
    }),
  },
  observation: {
    animal: r.one.animal({
      from: r.observation.animalId,
      to: r.animal.id,
      optional: false,
    }),
    /** The Step that recorded what was seen, when a round did. */
    completion: r.one.stepCompletion({
      from: r.observation.completionId,
      to: r.stepCompletion.id,
    }),
    /** The person who saw it. */
    observer: r.one.user({ from: r.observation.seenBy, to: r.user.id }),
    /** What the Vet made of it — the next link in the health chain. */
    diagnoses: r.many.diagnosis({
      from: r.observation.id,
      to: r.diagnosis.observationId,
    }),
  },
  stepCompletion: {
    instance: r.one.sopInstance({
      from: r.stepCompletion.instanceId,
      to: r.sopInstance.id,
      optional: false,
    }),
    animal: r.one.animal({ from: r.stepCompletion.animalId, to: r.animal.id }),
  },
  milkingSession: {
    instance: r.one.sopInstance({
      from: r.milkingSession.instanceId,
      to: r.sopInstance.id,
      optional: false,
    }),
    pen: r.one.pen({
      from: r.milkingSession.penId,
      to: r.pen.id,
      optional: false,
    }),
    records: r.many.milkRecord({
      from: r.milkingSession.id,
      to: r.milkRecord.sessionId,
    }),
  },
  milkRecord: {
    session: r.one.milkingSession({
      from: r.milkRecord.sessionId,
      to: r.milkingSession.id,
      optional: false,
    }),
    animal: r.one.animal({
      from: r.milkRecord.animalId,
      to: r.animal.id,
      optional: false,
    }),
    completion: r.one.stepCompletion({
      from: r.milkRecord.completionId,
      to: r.stepCompletion.id,
      optional: false,
    }),
  },
  alert: {
    user: r.one.user({ from: r.alert.userId, to: r.user.id, optional: false }),
  },
  auditEvent: {
    actor: r.one.user({ from: r.auditEvent.actorId, to: r.user.id }),
  },
  pushSubscription: {
    owner: r.one.user({
      from: r.pushSubscription.userId,
      to: r.user.id,
      optional: false,
    }),
    device: r.one.shedPhone({
      from: r.pushSubscription.deviceId,
      to: r.shedPhone.id,
    }),
  },
  needsReview: {
    raisedBy: r.one.auditEvent({
      from: r.needsReview.auditEventId,
      to: r.auditEvent.id,
      optional: false,
    }),
  },
  user: {
    roles: r.many.roleAssignment({
      from: r.user.id,
      to: r.roleAssignment.userId,
    }),
    penAssignments: r.many.penAssignment({
      from: r.user.id,
      to: r.penAssignment.userId,
    }),
    sessions: r.many.session({
      from: r.user.id,
      to: r.session.userId,
    }),
    accounts: r.many.account({
      from: r.user.id,
      to: r.account.userId,
    }),
  },
  session: {
    user: r.one.user({
      from: r.session.userId,
      to: r.user.id,
      optional: false,
    }),
  },
  account: {
    user: r.one.user({
      from: r.account.userId,
      to: r.user.id,
      optional: false,
    }),
  },
}));
