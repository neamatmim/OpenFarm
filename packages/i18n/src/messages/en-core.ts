/**
 * English is the source: developers add keys here — or, for a word read only at a desk or in the portal, in
 * ./en-desk.ts, by its area (`DESK_AREAS` in ../catalog-areas.ts; a test holds each key to its file). These are the words
 * every screen may need, and the only ones a Shed Phone fetches before its first screen is drawn.
 */
export const enCore = {
  "form.discardDraft": "Discard draft",
  "form.discardDraftWhy":
    "The draft text on this device will be removed and this form will be cleared.",

  "form.leaveTitle": "Leave this form?",
  "form.leaveWhy":
    "Your entries have not been saved to the farm. Leaving may lose unfinished work and selected photos.",
  "form.leave": "Leave form",
  "form.draftRestored":
    "Draft text restored from this device. Check the details and select photos again before saving.",
  "form.draftFailed":
    "This device could not keep the draft. Keep this page open until you save.",
  "work.finishKept":
    "Completion saved on this phone — waiting to send to the farm.",
  "work.waitingForFarm": "Work waiting to reach the farm",
  "work.waitingForFarmHint":
    "This phone has unsent work entries. The farm confirms who holds the job and checks completion after receiving them.",
  "work.unassigned": "No pens assigned",
  "work.unassignedHint":
    "Ask your manager to assign your pens so their work can appear here.",
  "mismatch.noneHint":
    "Only recorded discrepancies appear here. An empty list does not confirm that every milking has been recorded and compared.",
  "dispatch.missing.liters": "Enter a milk quantity greater than zero.",
  "dispatch.missing.price": "Enter a price per liter greater than zero.",
  "dispatch.missing.buyer": "Enter the buyer’s name.",
  "dispatch.missing.paid":
    "Enter the amount paid now, from zero up to the total milk price.",
  "feedPlan.invalid.startWeight":
    "Enter a starting weight from 0.1 to 2,000 kg.",
  "feedPlan.invalid.targetWeight":
    "Enter a target weight from 0.1 to 2,000 kg.",
  "feedPlan.invalid.adaptation": "Enter 0 to 60 whole days for adaptation.",
  "feedPlan.invalid.transition":
    "Enter 0 to 30 whole days for each ration change.",
  "feedPlan.invalid.review": "Enter 7 to 90 whole days between reviews.",
  "feedPlan.invalid.reserve": "Enter a feed reserve from 0% to 50%.",
  "feedPlan.invalid.startDay":
    "Choose a valid starting date, today or earlier.",
  "feedPlan.invalid.duration":
    "Choose a sale date 1 to 540 days after the starting date.",
  "feedPlan.invalid.arrival":
    "Choose an arrival ration for the adaptation period, or set adaptation to zero days.",
  "feedPlan.invalid.stages":
    "Select at least one growth ration with a weight range and expected gain.",
  "feedPlan.invalid.overlap":
    "Selected rations overlap in weight. Choose one ration for each weight band.",
  "feedPlan.invalid.gap":
    "There is a gap between the selected weight bands. Add a ration covering the missing weights.",
  "feedPlan.invalid.stageIncomplete":
    "A selected ration needs feed quantities and an expected gain. Update it in rations first.",

  "suppliers.everyoneLink": "Everyone the farm deals with",
  "suppliers.show": "Show suppliers",
  "suppliers.all": "All suppliers",
  "suppliers.title": "Suppliers",
  "suppliers.hint":
    "Keep supplier contacts, credit terms, purchase history and outstanding invoices together.",
  "suppliers.choose": "Choose a supplier",
  "suppliers.new": "New supplier",
  "suppliers.savedInvoices": "Saved invoices",
  "suppliers.chooseInvoice": "Choose an invoice",
  "suppliers.chooseInvoiceHint":
    "Choose an invoice for another delivery under the same bill. Only invoices dated on or before this delivery are offered.",
  "suppliers.searchInvoices": "Search invoice number or date",
  "suppliers.noEligibleInvoices":
    "No saved invoices are dated on or before this delivery.",
  "suppliers.useInvoice": "Use invoice",
  "suppliers.newInvoice": "Enter a new invoice",
  "suppliers.savedInvoiceHint":
    "This invoice's number and dates are kept. Enter only the payment made for this delivery.",
  "suppliers.invoiceBalance": "Current invoice balance: {money}",
  "suppliers.deliveryOwing": "Unpaid for this delivery",
  "suppliers.add": "Add supplier",
  "suppliers.edit": "Edit supplier",
  "suppliers.save": "Save supplier",
  "suppliers.saved": "Supplier saved",
  "suppliers.address": "Address",
  "suppliers.contact": "Contact person",
  "suppliers.creditDays": "Credit period (days)",
  "suppliers.retire": "Retire supplier",
  "suppliers.retired": "Retired",
  "suppliers.active": "Active suppliers",
  "suppliers.withDues": "Suppliers with dues",
  "suppliers.search": "Search name or phone",
  "suppliers.empty": "No suppliers match this view",
  "suppliers.view": "View account",
  "suppliers.closeDetails": "Close account",
  "suppliers.history": "Purchase history",
  "suppliers.noPurchases":
    "No feed or medicine bought from them is recorded yet.",
  "suppliers.purchaseCount":
    "{count, plural, one {# purchase} other {# purchases}}",
  "suppliers.paymentTerms": "Payment terms",
  "suppliers.fullyPaid": "Paid in full",
  "suppliers.credit": "Credit or partial payment",
  "suppliers.invoiceNumber": "Supplier invoice number",
  "suppliers.invoiceHint":
    "Required for credit. Use the same number and dates when one invoice covers several deliveries.",
  "suppliers.invoiceDate": "Invoice date",
  "suppliers.dueOn": "Payment due by",
  "suppliers.paidNow": "Paid at delivery",
  "suppliers.purchased": "Purchase value",
  "suppliers.paid": "Paid",
  "suppliers.owing": "Outstanding",
  "suppliers.overdue": "Overdue",
  "suppliers.pay": "Record payment",
  "suppliers.ownerPays": "The owner records supplier payments",
  "suppliers.payment": "Supplier payment",
  "suppliers.paymentSaved": "Supplier payment recorded",
  "suppliers.amount": "Amount paid",
  "suppliers.paidOn": "Paid on",
  "suppliers.voidPayment": "Void payment",
  "suppliers.voidHint":
    "Use this for a duplicate or incorrect entry. The invoice balance and cash book will be restored, with the reason kept in the audit trail.",
  "suppliers.paymentVoided": "Payment voided",
  "suppliers.printOrder": "Purchase order / PDF",
  "suppliers.statement": "Balance statement / PDF",
  "suppliers.voucher": "Payment voucher / PDF",
  "suppliers.invoices": "Supplier invoices",
  "suppliers.noInvoices": "No supplier invoices recorded.",
  "suppliers.invoiceRecorded": "Supplier invoice recorded",
  "suppliers.deliveriesPayments": "Deliveries and payments",
  "suppliers.deliveryReference": "Delivery reference",
  "suppliers.invoiceCopy": "Supplier invoice copy",
  "suppliers.copyKept": "Copy kept",
  "suppliers.viewCopy": "View invoice copy",
  "suppliers.hideCopy": "Hide copy",
  "suppliers.attachCopy": "Attach invoice image",
  "suppliers.copyReason": "Why are you attaching or replacing this copy?",
  "suppliers.copySaved": "Invoice copy saved",
  "suppliers.aging.current": "Not overdue",
  "suppliers.aging.1_30": "1–30 days overdue",
  "suppliers.aging.31_60": "31–60 days overdue",
  "suppliers.aging.61_90": "61–90 days overdue",
  "suppliers.aging.over_90": "Over 90 days overdue",
  "suppliers.missing": "This supplier could not be found.",
  "suppliers.retiredRefusal":
    "Restore this supplier before placing a new purchase.",
  "suppliers.changed":
    "This supplier record changed. Refresh and provide a reason before editing.",
  "suppliers.exists":
    "This supplier already exists. Select or edit the existing supplier.",
  "suppliers.openOrders":
    "Finish or cancel active orders before retiring this supplier.",
  "suppliers.invoiceDays":
    "Check the invoice, delivery and payment dates. A due date must follow the invoice date.",
  "suppliers.invoiceChanged":
    "This invoice number already has different dates. Use its recorded dates or a different invoice number.",
  "suppliers.invoiceRequired":
    "Record the supplier invoice before entering credit or partial payment.",
  "suppliers.invoicePurchase":
    "A supplier invoice can only accompany purchased feed.",
  "suppliers.invoiceOtherKind":
    "The bill by that number is for something else. Give another number.",
  "suppliers.invoiceSupplier":
    "This delivery must keep the supplier named on its invoice.",
  "suppliers.paymentLimit":
    "The payment cannot exceed the delivered value or outstanding invoice balance on that day.",
  "suppliers.attention": "Supplier bills need attention",
  "suppliers.attentionHint":
    "{count, plural, one {# supplier has overdue invoices.} other {# suppliers have overdue invoices.}}",

  "purchasing.incomingAvailable":
    "Placed orders arriving in time: {quantity} {unit}. Late deliveries and orders over their spending limit are excluded. Check outstanding approvals before requesting more.",
  "purchasing.title": "Feed orders",
  "purchasing.description":
    "Request feed, approve spending, place orders and record deliveries. Only deliveries enter stock and spending books.",
  "purchasing.request": "Ask for a feed order",
  "purchasing.requestHint":
    "One feed per request. Check outstanding requests before buying again. The owner approves quantity and spending before ordering.",
  "purchasing.submit": "Submit request",
  "purchasing.requested": "Feed order asked for",
  "purchasing.saved": "Feed order updated",
  "purchasing.quantity": "Quantity",
  "purchasing.unitPrice": "Quoted price per unit (৳)",
  "purchasing.budget": "Maximum spend (৳)",
  "purchasing.budgetHint":
    "Leave empty to use quantity × quoted price. Include allowed delivery charges in this ceiling.",
  "purchasing.quoteTotal": "Quoted total: {money}",
  "purchasing.supplier": "Supplier",
  "purchasing.phone": "Supplier phone (optional)",
  "purchasing.assignee": "Responsible person",
  "purchasing.neededOn": "Feed needed by",
  "purchasing.leadDays": "Supplier delivery time (days)",
  "purchasing.bufferDays": "Safety buffer (days)",
  "purchasing.orderBy": "Order by {day}",
  "purchasing.note": "Note (optional)",
  "purchasing.existing": "{count} outstanding requests or orders for this feed",
  "purchasing.incomingHint":
    "Orders promising delivery by this date: {quantity} {unit}. Deducted from the suggested request; this is not stock. Check pending approvals and late deliveries before submitting.",
  "purchasing.fromForecast": "Order from this forecast",
  "purchasing.approve": "Approve the order",
  "purchasing.approveHint":
    "Check the quote and approve quantity and maximum spend. Changing an existing approval requires a reason; earlier approvals stay in the audit trail.",
  "purchasing.revise": "Revise approval",
  "purchasing.reason": "Reason",
  "purchasing.place": "Record order placed",
  "purchasing.placeHint":
    "After ordering with the supplier, record its reference and promised delivery date here.",
  "purchasing.orderReference": "Supplier order reference",
  "purchasing.deliveryDue": "Promised delivery date",
  "purchasing.arrivingLate":
    "Delivery is promised after the feed is needed. Review stock coverage.",
  "purchasing.action.rejected": "Decline request",
  "purchasing.action.cancelled": "Cancel what is still to come",
  "purchasing.action.closed": "Close order",
  "purchasing.endHint":
    "Give a reason. Earlier deliveries and spending stay on the books. Closing or cancelling removes the remaining quantity from incoming plans.",
  "purchasing.receive": "Record delivery",
  "purchasing.received": "Received {quantity}",
  "purchasing.remaining": "Still to receive {quantity}",
  "purchasing.spent": "Spent {money}",
  "purchasing.budgetLeft": "Spending room {money}",
  "purchasing.orderLate":
    "Ordering deadline reached. Approve or place this order now, or review the need date.",
  "purchasing.deliveryLate":
    "Delivery overdue. Contact the supplier and check remaining feed coverage.",
  "purchasing.correctedAboveLimits":
    "A corrected delivery exceeds the approved quantity or spending. The owner must review this discrepancy.",
  "purchasing.history": "Order and delivery details",
  "purchasing.requestedOn": "Requested",
  "purchasing.approvedOn": "Approved",
  "purchasing.noReceipts": "No deliveries recorded",
  "purchasing.show": "Show orders",
  "purchasing.active": "Open orders",
  "purchasing.awaitingApproval": "Awaiting approval ({count})",
  "purchasing.all": "Open and recently closed orders",
  "purchasing.empty": "No orders in this view",
  "purchasing.deliveryLimits":
    "Remaining: {quantity} {unit} · Spending room: ৳{money}",
  "purchasing.deliveryLimitsHint":
    "Record what arrived and its actual cost. Use scale weight when available. The owner must revise approval before extra quantity or spending is accepted.",
  "purchasing.state.requested": "Awaiting approval",
  "purchasing.state.approved": "Approved · not ordered",
  "purchasing.state.ordered": "Awaiting delivery",
  "purchasing.state.delivered": "Fully received",
  "purchasing.state.rejected": "Declined",
  "purchasing.state.cancelled": "Cancelled",
  "purchasing.state.closed": "Closed",
  "purchasing.changed": "This order changed. Refresh before continuing.",
  "purchasing.futureDay": "Choose today or a later day for delivery.",
  "purchasing.budgetSmall":
    "The approval must cover the quoted total and every delivery already recorded.",
  "purchasing.activeAssignee":
    "Choose an active owner or manager of this farm.",
  "purchasing.forecastMissing":
    "This feed has no requirement in the selected forecast. Refresh the estimate.",
  "purchasing.terminal":
    "This action is unavailable at the order's current stage.",
  "purchasing.reasonNeeded":
    "Give a reason of at least three characters for changing approval.",
  "purchasing.needsApproval":
    "The owner must approve this request before ordering.",
  "purchasing.notOrdered":
    "Record this approved order as placed before receiving it.",
  "purchasing.wrongDelivery":
    "The feed and supplier must match the approved order.",
  "purchasing.deliveryDay": "A delivery cannot predate its order.",
  "purchasing.quantityLimit":
    "This delivery exceeds the approved remaining quantity. Ask the owner to revise approval.",
  "purchasing.budgetLimit":
    "This delivery exceeds approved spending room. Ask the owner to revise approval.",
  "purchasing.queue": "Feed orders need attention",
  "purchasing.queueHint":
    "{approvals} awaiting approval · {ordering} ordering deadlines reached · {deliveries} overdue deliveries",
  "purchasing.open": "Go to feed orders",
  "refusal.feedPlanAnimalLeft":
    "This animal has left the farm. Its feeding plan cannot be revised.",
  "refusal.feedPlanChanged":
    "Someone changed the plan. Refresh the page before saving a revision.",
  "refusal.feedPlanStartsInFuture":
    "Choose a plan start date on or before today.",
  "refusal.feedPlanRations":
    "Choose current rations from this farm, one for each weight band.",
  "refusal.feedPlanStages":
    "Check the arrival ration and choose continuous weight bands without overlaps. Each growth ration needs feed quantities and expected gain.",
  "refusal.feedPlanCoverage":
    "Add rations that cover the animal's projected weights through the sale date, including faster growth.",
  "feedPlan.rationsChanged":
    "Rations have changed since this plan was approved",
  "feedPlan.rationsChangedHint":
    "This forecast keeps the saved ration contents. Review and save a revision to use the current recipes.",
  "feedPlan.title": "Feeding plan",
  "feedPlan.create": "Create feeding plan",
  "feedPlan.revise": "Revise plan",
  "feedPlan.save": "Approve and save plan",
  "feedPlan.saved": "Feeding plan saved",
  "feedPlan.approvalHint":
    "Choose rations checked for this animal. Saving a plan keeps a forecast; pen feeding instructions change only when you assign a ration.",
  "feedPlan.startDay": "Plan start date",
  "feedPlan.startWeight": "Starting weight (kg)",
  "feedPlan.saleDay": "Planned sale date",
  "feedPlan.nineMonths": "Nine months from start",
  "feedPlan.target": "Target weight (kg)",
  "feedPlan.adaptationDays": "Arrival adaptation (days)",
  "feedPlan.adaptationHint":
    "The forecast assumes no weight gain during these days. Use 0 when this plan starts after adaptation.",
  "feedPlan.arrival": "Arrival ration",
  "feedPlan.stages": "Rations as weight increases",
  "feedPlan.stagesHint":
    "Choose a continuous set of weight bands with expected gains. Overlapping bands cannot be approved.",
  "feedPlan.transitionDays": "Ration transition (days)",
  "feedPlan.transitionHint":
    "For forecasting, old and new rations blend gradually over these days. Agree the actual change with your nutrition adviser.",
  "feedPlan.reviewDays": "Weigh again every (days)",
  "feedPlan.reserve": "Feed reserve (%)",
  "feedPlan.preview": "Fast growth scenario: {kg} kg at the sale date.",
  "feedPlan.checkStages":
    "Check dates, quantities and ration coverage before approving. The rations chosen must cover the animal through the fast growth scenario.",
  "feedPlan.manageRations": "Review rations and pen assignments",
  "feedPlan.empty": "No feeding plan yet",
  "feedPlan.emptyHint":
    "Plan from purchase to sale using this animal’s weights and the farm’s approved rations.",
  "feedPlan.modelHint":
    "A forecast from approved ration snapshots and the latest reliable weight. The day each ration starts is a suggestion to review, not an automatic ration change.",
  "feedPlan.revisions":
    "{count, plural, one {# saved revision} other {# saved revisions}}",
  "feedPlan.scenario": "Growth scenario",
  "feedPlan.slow": "Slower growth",
  "feedPlan.expected": "Expected growth",
  "feedPlan.fast": "Faster growth",
  "feedPlan.lastWeight": "Last reliable weight",
  "feedPlan.saleWeight": "Projected sale weight",
  "feedPlan.targetValue": "Target: {kg} kg",
  "feedPlan.nextWeigh": "Next weigh-in",
  "feedPlan.cost": "Estimated feed cost",
  "feedPlan.costHint": "Known costs at today’s prices",
  "feedPlan.leftFarm":
    "This animal has left. Its plan is kept for reference and excluded from farm purchases.",
  "feedPlan.finished": "Planned sale date has passed; review the plan",
  "feedPlan.overdue": "Weigh-in overdue",
  "feedPlan.recordWeight": "Record a weigh-in",
  "feedPlan.rationReview": "Ration review needed",
  "feedPlan.rationReviewHint":
    "At the recorded weight the plan uses {ration}. Check the animal’s pen and arrange a gradual change before moving her to the next ration.",
  "feedPlan.slowGain": "Growth needs attention",
  "feedPlan.slowGainHint":
    "Check health, feed offered and leftovers before increasing concentrate.",
  "feedPlan.targetRisk": "Target weight is uncertain",
  "feedPlan.targetRiskHint":
    "At least one growth scenario misses the target or lacks a suitable ration. Review the target and feeding plan.",
  "feedPlan.incomplete": "Forecast incomplete",
  "feedPlan.gap":
    "No single selected ration covers {kg} kg on {day}. Quantities shown stop there.",
  "feedPlan.baseline": "Original plan and measured progress",
  "feedPlan.baselineHint":
    "The first plan stays unchanged. New reliable weigh-ins update the remaining forecast; growth assumptions change only with a saved revision.",
  "feedPlan.originalWeight": "Original projected sale weight",
  "feedPlan.difference": "Latest weight versus original forecast",
  "feedPlan.actualGain": "Measured daily gain",
  "feedPlan.gainValue":
    "{kg} kg/day over {days, plural, one {# day} other {# days}}",
  "feedPlan.timeline": "Growth and ration review timeline",
  "feedPlan.timelineHint":
    "Dates depend on the chosen growth scenario. Check measured weight and pen grouping before acting.",
  "feedPlan.period": "Period",
  "feedPlan.days": "Feeding days",
  "feedPlan.weightRange": "Start → end weight",
  "feedPlan.quantities": "Feed needed by item",
  "feedPlan.quantitiesHint":
    "Quantities use the feed’s recorded unit, including fresh fodder. These are planned amounts offered, not measured individual consumption.",
  "feedPlan.remaining": "All remaining feeding days",
  "feedPlan.required": "Required",
  "feedPlan.withReserve": "With reserve",
  "feedPlan.retired": "Feed retired; review the plan",
  "feedPlan.knownCost": "Known feed cost: {money}",
  "feedPlan.unpriced":
    "{count, plural, one {# item has no price} other {# items have no price}}",
  "feedPlan.farmTitle": "Feeding plans",
  "feedPlan.farmHint":
    "Monthly demand as planned animals grow. Open an animal below to create or review its purchase-to-sale plan.",
  "feedPlan.plannedAnimals": "Animals with plans",
  "feedPlan.withoutPlan": "Animals without plans",
  "feedPlan.purchaseCost": "Estimated purchase cost",
  "feedPlan.withoutPlanWarning":
    "{count, plural, one {# animal is excluded because it has no plan} other {# animals are excluded because they have no plans}}",
  "feedPlan.incompleteWarning":
    "{count, plural, one {# plan has incomplete ration coverage} other {# plans have incomplete ration coverage}}",
  "feedPlan.coverageHint":
    "Demand is partial. Dairy animals and future purchases are outside these fattening plans.",
  "feedPlan.stockAssumption": "Stock is shared across all planned animals",
  "feedPlan.stockHint":
    "From today onward: expired stock is excluded, and earlier months’ planned use is deducted before this month. Future expiry, other herd use, upcoming receipts and spoilage are not included. Check lot dates before ordering.",
  "feedPlan.monthlyPurchases": "Monthly feed and purchase allowance",
  "feedPlan.carriedStock": "Stock after earlier use",
  "feedPlan.toBuy": "To buy with reserve",
  "feedPlan.noDemand": "No planned feeding days in this month",
  "feedPlan.animals": "Animal plans",
  "feedPlan.animalsHint":
    "Review overdue weights and ration changes before following the forecast.",
  "feedPlan.noAnimals": "No fattening animals on the farm",
  "feedPlan.projectedKg": "Projected: {kg} kg",
  "app.name": "OpenFarm",
  "app.tagline": "The farm's records and its Playbook, in one place.",
  "language.bn": "বাংলা",
  "language.en": "English",
  "language.switch": "Change language",
  "language.loadFailed":
    "Could not download this language. Your current language is still available.",
  "common.dataUpdated": "Last updated {at}",
  "common.dataOffline": "Offline · {updated}",
  "common.dataRefreshFailed": "Could not refresh · {updated}",
  "common.dataRefreshing": "Refreshing · {updated}",
  "common.dataIncomplete": "Some data has not loaded · {updated}",
  "outbox.details": "Sync details",
  "outbox.herdNever": "The herd has not been downloaded yet",
  "owner.milkSoFar": "Recorded so far",
  "auth.openAccountHint":
    "With the address the owner or a manager invited, and the code they gave you.",
  "auth.formIncomplete": "Fill in every field first.",
  "auth.firstFarmTitle": "Set up the farm",
  "auth.firstFarmHint":
    "Open the first account. Whoever opens it becomes the farm's owner, and invites everybody else from inside.",
  "auth.firstFarmRow": "Setting up the farm? Open the first account",
  "auth.firstFarmRowHint":
    "Whoever opens the first account becomes the farm's owner.",
  "auth.signOutHint": "Leave this account on this browser.",
  "common.goToStart": "Go to the start",
  "common.notFoundHint":
    "The page may have moved, or the address was mistyped.",
  "common.errorHint":
    "Try again. If it keeps happening, tell the farm's owner.",
  "setup.standard.chooseOne": "Choose at least one list, or skip.",
  "auth.shedPhone": "Shed phone",
  "auth.shedPhoneHint":
    "Staff sign in with their PIN. A new phone is set up with the manager's code.",
  "auth.signIn": "Sign in",
  "auth.promise.title":
    "Every job on the farm, done the way the farm decided — and written down as it happens.",
  "auth.promise.playbook":
    "The Playbook turns the farm's procedures into each day's work, for the right person, at the right pen.",
  "auth.promise.record":
    "Every liter, dose and sale is the record: signed, corrected in the open, ready for an inspector.",
  "auth.promise.offline":
    "Works in the shed with no signal, and sends everything when the phone is back in range.",
  "auth.formHint": "Use the account the farm set up for you.",
  "auth.signOut": "Sign out",
  "auth.myAccount": "My account",
  "auth.welcomeBack": "Welcome back",
  "auth.createAccount": "Create account",
  /** Said on the sign-up form only. The farm opens accounts against an invite, so somebody nobody asked for
   *  is told here rather than after filling the whole form in. */
  "auth.signUpHint":
    "For somebody the farm has invited. Open the account with the address you were invited on, then enter the code you were given.",
  "auth.name": "Name",
  "auth.email": "Email",
  "auth.password": "Password",
  "auth.submitting": "Submitting…",
  "auth.signUp": "Sign up",
  "auth.needAccount": "Invited? Open your account",
  "auth.haveAccount": "Already have an account? Sign in",
  "auth.forgotPassword": "Forgot password?",
  "auth.forgotTitle": "Set a new password",
  "auth.forgotHint":
    "Ask the owner or the manager for a code, then choose a password of your own.",
  "auth.code": "Code",
  "auth.newPassword": "New password",
  "auth.passwordSet": "Password set — sign in with it",
  "auth.backToSignIn": "Back to sign in",
  "auth.signInSuccess": "Signed in",
  "auth.goToYourAddress": "Go to your address",
  "auth.wrongAddress":
    "This address is not yours to sign in at. Sign in at your own: {address}",
  "auth.noLongerHere":
    "You no longer work on this farm. Ask the owner if this is wrong.",
  "auth.notInvited":
    "The farm has not invited this address. Ask the owner to invite you, then open the account with the code you are given.",
  "auth.onlyTheOwnerFirst":
    "The farm is not set up yet, and only its owner's address may open the first account.",
  "auth.setupCodeWrong":
    "That is not the setup code. It is in the server's log, printed when the server first started: journalctl -u openfarm | grep 'setup code'.",
  "auth.setupCode": "Setup code",
  "auth.setupCodeHint": "From the server's log, printed when it first started.",
  "auth.ownerNotNamed":
    "The farm is not open yet. Whoever runs the server must first name the owner's address (OPENFARM_OWNER_EMAIL).",
  "price.col": "Price and cost",
  "price.cost": "Cost {cost}",
  "price.breakEven": "pays for itself at {perKg} a kg",
  "price.margin": "{low} to {high} over cost",
  "price.costShort": "some costs have no price yet",
  "price.born": "born here: no purchase in the cost",
  "price.noPrice": "No price a kg set",
  "price.col.estimate": "Might fetch",
  "price.col.cost": "Cost so far",
  "keep.title": "Keep or sell",
  "keep.hint":
    "Whether keeping an animal {ahead, plural, one {# more day} other {# more days}} pays: feed, medicine, vet visits and share of the herd costs over the last {days, plural, one {# day} other {# days}}, over the kilos being put on now, against the price a kg. What the animal has cost already is spent either way, so it has no say here. It does not know the price will change at Eid.",
  "keep.hintUnset":
    "Whether keeping an animal a while longer pays: recent feed, medicine, vet visits and share of the herd costs, over the kilos being put on now, against the price a kg. What the animal has cost already is spent either way, so it has no say here. It does not know the price will change at Eid.",
  "keep.pays": "Keeping pays",
  "keep.close": "Depends on the price",
  "keep.costsMore": "Costs more to keep",
  "keep.over":
    "Next {days, plural, one {# day} other {# days}}: {over} over keep",
  "keep.ahead": "{gain} for {keep} of keep",
  "keep.perKg": "a kg costs {perKg} to put on",
  "keep.notGaining":
    "Not gaining: {keep} for {days, plural, one {# day} other {# days}} of keep",
  "keep.short": "some feed or medicine has no price yet",
  "keep.tooNew": "Keep or sell: too soon to tell",
  "keep.notFed": "Keep or sell: no feeding recorded lately",
  "keep.noRate": "Keep or sell: weigh again to tell",
  "keep.all": "Keep or sell: all",
  "cull.subtitle":
    "Cows the farm names for you to think about letting go, and why. Nothing here is decided: culling one is still a sale to a butcher, or a death recorded.",
  "cull.reason.milk_short": "Milk under keep",
  "cull.reason.open_long": "Empty too long",
  "cull.reason.repeat_breeder": "Will not settle",
  "cull.named": "Might be culled",
  "cull.namedHint": "Cows with at least one reason",
  "cull.milkHint":
    "Milk over the last {days, plural, one {# day} other {# days}} fetched less than her keep",
  "cull.milkHintUnset": "Recent milk fetched less than her keep",
  "cull.openHint":
    "Not in calf {days, plural, one {# day} other {# days}} after calving, or dry and not in calf",
  "cull.repeatHint": "Served heat after heat without settling",
  "cull.openHintUnset":
    "Not in calf long after calving, or dry and not in calf",
  "cull.all": "All cows",
  "cull.col.reasons": "Reasons",
  "cull.col.milk": "Milk against keep",
  "cull.col.calving": "Calving",
  "cull.milk": "Milk {worth} · keep {keep}",
  "cull.over": "{over} over keep in {days, plural, one {# day} other {# days}}",
  "cull.rate": "{liters} L a day · a liter costs {cost}",
  "cull.noneToBulk": "no milk to bulk",
  "cull.dry": "Dry: no milk",
  "cull.tooSoon": "Too soon after calving to weigh",
  "cull.notFed": "No feeding recorded lately",
  "cull.noPrice": "No milk sold lately to price it",
  "cull.inCalf": "In calf, due {day}",
  "cull.sinceCalving":
    "{days, plural, one {# day} other {# days}} since calving",
  "cull.notInCalf": "Not in calf",
  "cull.price":
    "Milk is priced at {price} a liter: what the farm's dispatches fetched over the last {days, plural, one {# day} other {# days}}.",
  "cull.unpriced":
    "No milk sold in the last {days, plural, one {# day} other {# days}}, so no cow's milk can be set against her keep.",
  "cull.unpricedUnset":
    "No milk sold lately, so no cow's milk can be set against her keep.",
  "cull.none": "No cow gives a reason to cull",
  "cull.noneHint":
    "Every cow in milk pays for her keep, every one that should be is in calf, and none is failing to settle.",
  "cull.noneInFilter": "No cow in this list",
  "cull.hint":
    "For you alone, and never a decision: her recent milk and keep, whether she is in calf, and whether she has settled.",
  "market.title": "Market price",
  "market.hint":
    "What a kilo of live weight is fetching, as you judge it. The farm's own animals are priced at it; a venture's animals at their venture's own prices. Yours to read: the manager and investors do not see prices.",
  "market.recent":
    "Your sales to buyers in the last {days, plural, one {# day} other {# days}} fetched {perKg} a kg, over {animals, plural, one {# animal} other {# animals}}.",
  "market.noRecent":
    "No sales to a buyer in the last {days, plural, one {# day} other {# days}}.",
  "market.none": "Not set: the farm's own animals have no estimated price yet.",
  "market.line": "{low} to {high} a kg, set on {day}",
  "market.set": "Set market price",
  "market.change": "Change market price",
  "market.lowShort": "Low price",
  "market.highShort": "High price",
  "market.unitKg": "kg",
  "market.unitPerKg": "{currencySign}/kg",
  /** The price by weight: a heavy animal's kilo may fetch another price than a light one's. */
  "market.everyWeight": "Every animal",
  "market.under": "Under {to} kg",
  "market.between": "{from} kg to under {to} kg",
  "market.andOver": "{from} kg and over",
  "market.band": "From another weight",
  "market.fromKg": "From what weight",
  "market.addBand": "Add a price for another weight",
  "market.removeBand": "Remove this price",
  "market.byWeightHint":
    "Where heavier or lighter animals fetch another price a kg. Each animal is priced by her latest weight.",
  "market.sameWeight": "Two prices start from the same weight",
  "market.recentHere":
    "sold at {perKg}, {animals, plural, one {# animal} other {# animals}}",
  "market.setOn": "Set on {day}.",
  "market.saved": "The market price is saved",
  "projection.title": "Projected profit",
  "projection.hint":
    "Your own estimate, worked from the Venture's plan: its sale prices, and what it has still to buy. Investors see it only once you show projections on the Investors page, and it is never printed on a paper.",
  "projection.lowAboveHigh": "The low price is above the high one",
  "projection.range": "{low} to {high}",
  "projection.profit": "Profit",
  "projection.perUnit": "A Unit",
  "projection.kgAtSale": "Weight at sale",
  "projection.prices": "Sale price a kg",
  "projection.pricesOverall": "The prices by weight, averaged",
  "projection.charged": "Costs counted",
  "projection.realized": "Already sold for",
  "projection.fromPlan": "Worked from plan version {version}, saved on {day}",
  "projection.lossAtLow":
    "At the low price this is a loss, and a loss comes off the Investors' capital.",
  "projection.onCapital.title": "Projected return on capital",
  "projection.onCapital.low": "At the low price",
  "projection.onCapital.high": "At the high price",
  "projection.onCapital.days":
    "Over all the capital, from the day the venture stops gathering it to the end of the sale window — about {days, plural, one {# day} other {# days}}",
  "projection.onCapital.ownersOnly":
    "An estimate, not a promise. Only you see this — investors read a projection in taka only.",
  "projection.switch.title": "Projections for Investors",
  "payInNote.switch.title": "Pay-in notes from investors",
  "payInNote.switch.show": "Turn on",
  "payInNote.switch.hide": "Turn off",
  "payInNote.switch.shownHint":
    "An investor may tell you in the portal that they sent money towards their agreement. You check the venture account and record it, or answer not found. No money moves through the portal.",
  "payInNote.switch.hiddenHint":
    "Off. Turn it on only once the lawyer and the Shariah scholar have seen it — their approval was of a portal that only says where to pay.",
  "payInNote.switch.confirmTitle": "Turn on pay-in notes?",
  "payInNote.switch.confirmWhy":
    "Have the lawyer and the Shariah scholar seen it? Once on, every invited investor who still owes on an agreement may tell you they sent money, and you are told at once.",
  "payInNote.switch.shownDone": "Pay-in notes are on",
  "payInNote.switch.hiddenDone": "Pay-in notes are off",
  "projection.switch.shown": "Shown",
  "projection.switch.hidden": "Hidden",
  "projection.switch.show": "Show projections",
  "projection.switch.hide": "Hide projections",
  "projection.switch.shownHint":
    "Invited Investors see each Venture's projected profit, as an estimate, on their Ventures and on the Ventures offered to them.",
  "projection.switch.hiddenHint":
    "Investors see no projections. You can read them in the Portal Preview before you show them.",
  "projection.switch.confirmTitle": "Show projections to Investors?",
  "projection.switch.confirmWhy":
    "Every invited Investor will see what each Venture might make at your sale prices, labeled as an estimate. The farm's lawyer and Shariah scholar approved the portal without projections: show their wording to them first.",
  "projection.switch.shownDone": "Investors now see projections",
  "projection.switch.hiddenDone": "Projections are hidden from Investors",
  "auth.signUpSuccess": "Account created",
  "auth.invalidEmail":
    "Enter an email address in the right form, like name@example.com",
  "auth.showPassword": "Show password",
  "auth.hidePassword": "Hide password",
  "auth.signUpRefused": "The account could not be opened",
  "auth.accountSlowed":
    "Too many wrong passwords for this account. Wait a minute and try again.",
  "auth.refused": "Could not sign you in",
  "auth.wrongEmailOrPassword":
    "That email and password do not go together: check both",
  "auth.wrongPassword": "That is not your present password",
  "auth.passwordTooLong": "That password is too long",
  "auth.alreadyHasAccount": "Somebody already has an account with that email",
  "auth.signInAgainFirst":
    "Sign in again first: it has been a while since you did",
  "auth.passwordTooShort":
    "Password must be at least {min, plural, one {# character} other {# characters}}",
  "auth.passwordTooCommon":
    "That password is one of the most common, and anybody could guess it. Choose another.",
  "auth.nameTooShort":
    "Name must be at least {min, plural, one {# character} other {# characters}}",
  "nav.people": "People and access",
  "people.search": "Search by name or email",
  "people.noneFound": "Nobody by that name",
  "people.standing.working": "Working",
  "people.standing.gone": "No longer here",
  "people.standing.waitingForTheOwner": "Waiting for the owner",
  "people.standing.waitingToSignUp": "Waiting to sign up",
  "people.pensHeld": "{count, plural, one {# pen} other {# pens}}",
  "people.col.pens": "Pens",
  "people.signedInOn": "Signed in on",
  "people.signedInNowhere": "Not signed in anywhere",
  "people.signedInSince": "Since {date}, last seen {seen}",
  "people.signOut": "Sign out",
  "people.signedOut": "Signed out",
  "people.passwordCode": "Forgotten password",
  "people.passwordCodeWhy":
    "Hand them this code. They enter it on the sign-in screen and choose their own password — the farm never sets one for them.",
  "people.newPasswordCode": "New password code",
  "people.name": "Name",
  "people.correctName": "Correct the name",
  "people.bvc.title": "BVC registration",
  "people.bvc.why":
    "The Bangladesh Veterinary Council number, as the council's certificate prints it. Printed beside the vet's name on the treatment register, the disease history, an animal's papers and the letter to the livestock office.",
  "people.bvc.number": "BVC registration number",
  "people.bvc.save": "Save the number",
  "people.bvc.saved": "BVC number saved",
  "people.email": "Email",
  "people.roles": "Roles",
  "people.status": "Status",
  "people.active": "Active",
  "people.disabled": "Disabled",
  "people.disable": "Remove access",
  "people.enable": "Restore access",
  "people.disableTitle": "Remove {name}'s access?",
  "people.disableWhy":
    "They are signed out at once and cannot sign in again until access is restored. Their records stay.",
  "people.saveRoles": "Save roles",
  "people.approve": "Approve",
  "people.invite": "Invite a person",
  "people.inviteSend": "Send invite",
  "people.shedPhoneOnly":
    "Works only on the shed phones, with a PIN — no email",
  "people.shedPhoneOnlyHint":
    "For someone with no email or phone of their own. They get no login; once given pens and a PIN, they work on the shed phones.",
  "people.shedPhoneOnlyAdd": "Add",
  "people.shedPhoneOnlyAdded": "Added — now give them their pens and a PIN",
  "people.shedPhoneOnlyWaiting":
    "Added — they can start once the owner approves",
  "people.shedPhoneOnlyShown": "Shed phone only",
  "people.inviteSent": "Invite recorded",
  "people.handOverTitle": "Give {name} this code",
  "people.handOverHow":
    "They sign up with {email} and enter the code. It works once, and only for that email. It is shown only now.",
  "people.newCode": "New code",
  "people.withdrawInvite": "Withdraw invite",
  "people.inviteWithdrawn": "Invite withdrawn",
  "people.standing.codeLapsed": "Code lapsed — give a new one",
  "people.kpi.toApprove": "Waiting for approval",
  "people.subtitle":
    "Who works on the farm, what each may do, and who is waiting to join.",
  "people.filter.anyRole": "Any role",
  "people.filter.anyStatus": "Any status",
  "people.filter.clear": "Clear filters",
  "people.inviteWhy":
    "They get a code to sign up with. An invite from the owner works at once; one from a manager waits for the owner.",
  "people.rowActions": "{name} — more actions",
  "people.copy": "Copy the code",
  "people.copied": "Copied",
  "people.codeOnce":
    "Shown only this once. Copy it or write it down before closing.",
  "people.codeScan":
    "Or point the phone's camera at this: it opens the set-up with the code already in.",
  "people.codeDone": "Done",
  "people.tab.access": "Access & work",
  "people.tab.signIns": "Sign-ins",
  "people.tab.training": "Training",
  "people.change": "Change",
  "people.rolesWhy": "What they may see and do on the farm.",
  "people.ownOwnerRoleStays":
    "Your own owner role stays: another owner takes it off, so the farm is never left with nobody to run it.",
  "people.pensWhy": "Their daily work comes from these pens.",
  "people.pinWhy":
    "Four digits to switch to themselves on a shed phone. It is never shown again.",
  "people.enableWhy": "They can sign in again with their own password.",
  "people.trainingNone": "Not trained on anything in the Playbook yet",
  "people.signInsWhy":
    "Browsers and phones signed in as them. Sign one out if it is lost or shared. Shed phones are kept apart.",
  "people.unknownDevice": "Unknown device",
  "people.col.device": "Device",
  "people.col.lastSeen": "Last seen",
  "people.col.since": "Signed in",
  "people.col.from": "Network address",
  "join.title": "Join the farm",
  "join.subtitle":
    "You were given a code by whoever invited you. Enter it to start work.",
  "join.code": "Invitation code",
  "join.submit": "Join",
  "join.joined": "Welcome — you can start work",
  "join.wrongEmail":
    "Signed in as {email}. The code only works for the email you were invited under.",
  "people.rolesSaved": "Roles saved",
  "people.approved": "Approved",
  "people.noPending": "No invites waiting",
  "role.owner": "Owner",
  "role.manager": "Manager",
  "role.staff": "Barn staff",
  "role.vet": "Vet",
  "setup.title": "Set up the farm",
  "setup.intro": "Name the farm. You become its owner.",
  "setup.farmName": "Farm name",
  "setup.create": "Create the farm",
  "setup.done": "The farm is ready",
  "setup.goOn": "Go to the farm",
  "setup.standard.title": "Start with the standard lists",
  "setup.standard.intro":
    "Tick what the farm starts with instead of an empty store. Anything it already has by name is left as it is, and all of it can be changed later.",
  "setup.standard.feed": "Feed items",
  "setup.standard.feedHint":
    "{count, plural, one {# common feed} other {# common feeds}}, in kg — no prices, no stock",
  "setup.standard.rations": "Rations",
  "setup.standard.rationsHint":
    "{count, plural, one {# ration} other {# rations}}, not yet fed to any pen. They bring the feed items they name.",
  "setup.standard.health": "Medicine list and notifiable diseases",
  "setup.standard.healthHint":
    "{drugs, plural, one {# medicine} other {# medicines}} for the vet to finish with their withdrawal days, and the {diseases, plural, one {# disease} other {# diseases}} the DLS must be told of",
  "setup.standard.products": "What the farm makes",
  "setup.standard.productsHint":
    "No animal eats it, and the farm sells it: {names}",
  "setup.standard.more": "Other feeds you buy",
  "setup.standard.moreHint":
    "Tick only those the farm buys. Every feed on the list is counted each week.",
  "standardPicks.addNone": "Add",
  "standardPicks.add": "Add {count, plural, one {# thing} other {# things}}",
  "setup.standard.playbook":
    "The standard procedures wait in the Playbook, for you to read and publish one at a time.",
  "setup.standard.start": "Start with these",
  "setup.standard.skip": "Start empty",
  "setup.standard.done": "The farm has its standard lists",
  "setup.standard.feedRetired":
    "The standard rations feed {feed}, which this farm has retired: restore it on the Feed items tab first",
  "setup.standard.bundlesByTheHead":
    "The standard rations give {feed} by body weight, and this farm counts it in bundles: start without the rations and write them by hand",
  "common.error": "Something went wrong",
  "common.loading": "Loading…",
  "common.loadFailed": "Could not load this — check the connection",
  "params.advanced": "Advanced rules",
  "params.advancedHint":
    "Set once and seldom changed. Open one to see or change it.",
  "params.alerts": "Alerts and quiet hours",
  "params.records": "Records",
  "params.pinAutoLock": "Shed phone locks after",
  "animals.groupTick": "Choose {tag} to move",
  "animals.groupChosen":
    "{count, plural, one {# animal} other {# animals}} chosen",
  "animals.groupMove": "Move {count, plural, one {# animal} other {# animals}}",
  "animals.groupMoved":
    "{count, plural, one {# animal} other {# animals}} moved",
  "animals.groupQueued":
    "{count, plural, one {# move} other {# moves}} held on this phone until it has signal",
  "animals.groupAlreadyThere":
    "{count, plural, one {# animal was} other {# animals were}} already in that pen",
  "animals.groupRefused":
    "{count, plural, one {# animal} other {# animals}} could not be moved",
  "params.breeding": "Breeding calendar",
  "params.fatteningAndPapers": "Fattening and papers",
  "params.alertsHint":
    "When the day's digest goes out, the quiet hours, and how long before a lot expires it is warned of.",
  "params.recordsHint":
    "How far a reading may drift before it is flagged, and how long barn staff may correct their own records.",
  "params.checks": "Checks on the manager",
  "params.range": "From {min} to {max}",
  "params.notAWholeFigure": "Write a whole number",
  "params.checksHint":
    "How long work may run late before you are told, how long the manager may correct records, and what spending waits for your approval. Yours to set: you are told when the manager changes any other setting.",
  "params.breedingHint":
    "The days the Playbook times breeding work from, the same for every cow.",
  "params.fatteningAndPapersHint":
    "The weight a fattening animal is aimed at; how many days of weigh-ins her gain is judged over against her ration, and at what share for a deshi animal or a female; and how early the farm is warned before its registration runs out.",
  "params.digestTimes": "Digest times (comma separated)",
  "params.quietFrom": "Quiet from",
  "params.quietUntil": "Quiet until",
  "params.escalation": "Tell the owner when work is overdue after",
  "params.milkTolerance": "Milk tank tolerance",
  "params.feedTolerance": "Feed stock tolerance",
  "params.staffCorrection": "Staff may correct for",
  "params.managerCorrection": "Manager may correct for",
  "params.keepAndCull": "Keep, sell or cull",
  "params.keepAndCullHint":
    "How far back an animal's keep is read for keep-or-sell and the culling list, how far ahead keeping her is weighed, and what puts a dairy cow on that list. Yours alone to set, as the two are yours alone to read.",
  "params.monthlyCosts": "Monthly costs",
  "params.monthlyCostsHint":
    "From this day of the month, each category marked as paid every month with nothing entered that month is shown to the manager and to you, and so is anybody paid a wage last month and not this month.",
  "params.returns": "Returns",
  "params.returnsHint":
    "What the Returns page puts a year. Money tied up fewer days than this, on average, shows its share and its days but no rate a year, because a few weeks scaled to a year is a figure nobody earned. Yours alone to set, as the page is yours alone to read.",
  "params.returnYearFloorDays":
    "Put a return a year once money was tied up at least",
  "params.keepReadDays": "Read an animal's keep over the last",
  "params.keepAheadDays": "Weigh keeping an animal over the next",
  "params.keepNeedsDays": "Judge an animal's keep once she has been here",
  "params.keepRateGapDays": "Trust a gain between weigh-ins at least",
  "params.cullOpenDays": "Empty too long after calving",
  "params.monthlyCostsFromDay": "From this day of the month",
  "params.receivable": "Receivables",
  "params.receivableHint":
    "Money a buyer still owes with no day promised — a milk buyer who pays on a round — is overdue after this many days.",
  "params.receivableDays": "Overdue with no promised day after",
  "params.cullMilkAfterDays": "Weigh milk against keep from, after calving",
  "params.cullCalfMilkDays": "A cow's milk is her calf's for the first",
  "params.cullMilkPriceDays": "Price milk from dispatches of the last",
  "params.ventures": "Ventures",
  "params.venturesHint":
    "What a venture is planned by when you open one: the least it is worth starting on, how much of its capital keeps the animals rather than buys them, and how long it keeps selling after its window closes.",
  "params.ventureFloor": "A venture\u2019s floor, of what it is after",
  "params.ventureRunning":
    "Kept back to feed them, of a venture\u2019s capital",
  "params.ventureInvestors":
    "The investors’ share of the profit, where a new agreement starts",
  "params.windUp": "Selling after the window closes",
  "params.priceWeighIn":
    "How old a weighing may be to price an internal sale or the buy-back on",
  "params.adjustmentThreshold": "Worth adjusting a settlement over",
  "params.investorCap": "Investors at a time, at most",
  "params.investorWarnAt": "Warn from this many investors",
  "params.runningBudgetWarn":
    "Warn when a venture has less than this to feed with",
  "params.people": "people",
  /** The Ventures the Manager is looking after cattle for. Budgets, spend and warnings only — whose
   *  money it is never reaches this screen. */
  "venturesAtWork.title": "Ventures",
  "venturesAtWork.hint":
    "The ventures whose cattle you are looking after, and what each has left to feed them with.",
  "venturesAtWork.feedingLeft": "{left} left to feed with",
  "venturesAtWork.spent": "{spent} spent",
  "venturesAtWork.standing": "{standing} cattle standing",
  "venturesAtWork.sellingBy": "selling by {day}",
  "venturesAtWork.runningLow": "Feeding money is low",
  /** What a Venture wants the Owner for, on her own page. A stale bank month and one that disagreed
   *  are said apart: one needs the statement read again, the other needs explaining. */
  "ventureTrouble.title": "Ventures needing you",
  "ventureTrouble.decisionDue":
    "Decide by {day}, and still {currencySign}{short} short of the floor: bring in the rest, or call it off",
  "ventureTrouble.decisionDueUnsigned":
    "Decide by {day}, and still {currencySign}{short} short of the floor: get the rest signed for, or call it off",
  "ventureTrouble.runningBudgetLow":
    "Running low on feeding money — {currencySign}{left} left",
  "ventureTrouble.pastWindUp":
    "The wind-up period is over with {standing} cattle still unsold",
  "ventureTrouble.bankStale":
    "The bank needs reading again for {months} — the farm changed its mind about those months",
  "ventureTrouble.bankDisagrees":
    "The bank did not agree for {months} — say what you found out",
  "ventureTrouble.sumsMissed":
    "{currencySign}{missed} of monthly sums missed — ring the investors behind",
  "ventureTrouble.reimbursementDue":
    "{month} not yet reimbursed to the farm — {currencySign}{owed}",
  "ventureTrouble.statementsDue":
    "{count, plural, one {# progress statement} other {# progress statements}} to hand out this month",
  "ventureTrouble.requestsWaiting":
    "{count, plural, one {# request to join} other {# requests to join}} to answer",
  "ventureTrouble.payoutsUnsent":
    "{count, plural, one {# payout} other {# payouts}} approved and not yet sent",
  /** "Investor statements" in full, and the third paper named for what it is: a bare "Statements" or
   *  "Settlement" would collide with the bank's statement a Bank Check reads and with the Venture's own
   *  Settlement, whose button sits on the same card. */
  "statements.title": "Investor statements",
  "statements.for": "{name}'s papers",
  "statements.joining": "Joining letter",
  "statements.progress": "Progress",
  "statements.progressAll": "Everybody's progress",
  "statements.progressAllHint":
    "This month's progress statement for every investor, one after another, each on a page of its own.",
  "statements.settlement": "Settlement statement",
  "statements.agreementCopy": "Print a copy of the Agreement",
  "statements.signedPaper": "The signed paper's photo",
  "statements.noPaperPhoto": "No photo of the signed paper kept yet",
  "statements.copyTitle": "Copy of the Agreement",
  "statements.copyHint":
    "The Agreement as it was signed — marked as a copy on every page, so it is never signed again as an original.",
  "statements.paperTitle": "The signed Agreement paper",
  "statements.paperHint":
    "The photo of the stamped, signed original, as the farm kept it.",
  "statements.download": "Download the photo",
  "statements.photoOf": "The animal tagged {tag}",
  "statements.noCapitalYet":
    "No capital has arrived against that agreement yet, so there is nothing to acknowledge",
  "statements.capitalReturned":
    "That agreement's capital has been refunded, so the Farm holds none of it",
  "statements.notSettledYet":
    "That Venture's Settlement has not been approved yet",
  "statements.noSuchAgreement": "No such agreement on this farm",
  "statements.farmNotRegistered":
    "Write the farm's DLS registration number down first — every paper carries it",
  "farmCapital.theFarm": "The farm (its own capital)",
  "farmCapital.ownCapital": "Own capital",
  "farmCapital.take": "The farm takes units",
  "farmCapital.takeHint":
    "The farm puts its own money into {venture}, at the same unit price and on the same terms as everyone. It shares profit and loss on that money as any investor does, and every investor's agreement names its units before they sign.",
  "farmCapital.units": "The farm's units",
  "farmCapital.unitsHint": "At most half the venture's units: {most}",
  "farmCapital.splitIs":
    "On the farm's split: investors {investors}%, the farm {farm}%",
  "farmCapital.taken": "The farm's units are recorded",
  "farmCapital.refused.farmHasUnitsAlready":
    "The farm holds units of this venture already",
  "farmCapital.refused.investorsSignedAlready":
    "An investor has signed already. The farm takes its units before anybody signs, so all sign knowing",
  "farmCapital.refused.offerStanding":
    "An agreement offered in the app is waiting, laid out without the farm's units. Withdraw it first",
  "farmCapital.refused.paperLaidOut":
    "A paper has already been printed for an investor to sign without the farm's units. The farm takes its units before any is",
  "farmCapital.refused.wordingTellsNothing":
    "The investment agreement in force has no clause telling investors of the farm's own units. Publish one first",
  "farmCapital.refused.overHalf":
    "The farm may hold at most half of a venture's units",
  "farmCapital.refused.unitsGone":
    "Not that many units of this venture are left",
  "photo.added": "Photo added",
  "photo.none": "No photo yet",
  "photo.tooLarge":
    "That photo is too large to send. Take it again, or choose a smaller one.",
  "photo.notRead":
    "That photo could not be read. Take it again, or choose another.",
  "byHand.receiptTake": "Photograph the receipt",
  "renewal.certificateTake": "Photograph the certificate",
  "refusal.settlementApproved":
    "A settlement has been approved on these figures: raise a settlement adjustment instead",
  "refusal.madeGoodNotPriced":
    "She was made good at what she had cost the venture: there is no rate to put right",
  "refusal.pricedFromThisWeighing":
    "A price was struck from this weighing: put the sale right instead",
  "refusal.settlementFigure":
    "That is the settlement's own figure: put its day or reference right, never its amount",
  "picker.findAnimal": "Type a tag or a pen to find her",
  "picker.noMatch": "Nothing matches what you typed",
  "money.purseWas": "{venture}'s money",
  "refusal.keepNeededLongerThanRead":
    "An animal's keep is judged within the days it is read over: {readDays, plural, one {# day} other {# days}} at the most. Change the two together.",
  "refusal.milkWeighedTooSoon":
    "A cow's milk is weighed only past her calf's days and then the days her keep is read over: {soonestDays, plural, one {# day} other {# days}} at the soonest. Change them together.",
  "refusal.cattleMoneyShort":
    "What is short of the Cattle Parts has changed since you looked; look again before starting",
  "refusal.agreementRescinded": "This agreement has been rescinded",
  "refusal.cattlePartAllIn":
    "This agreement's cattle part is all in: there is nothing unpaid to rescind it for",
  "refusal.farmUnitsNotRescinded": "The farm's own units are not rescinded",
  "refusal.ventureNotByTheMonth":
    "Only an agreement on a venture paid by the month is rescinded for its cattle part",
  "refusal.capitalOverUnits":
    "That is more than this agreement's units are worth",
  "refusal.refundNotItsMoney":
    "That refund names money this venture never took",
  "refusal.wageIsTheFarms":
    "A wage is the farm's own — the farm provides the people",
  "refusal.venturePaidInFull":
    "A venture's animal leaves paid in full — its investors' money is never lent to a buyer",
  "refusal.paidMoreThanPrice": "That is more than it came to",
  "refusal.receivableNeedsAPromise":
    "Write the day he promised to pay the rest by",
  "refusal.promiseBeforeItLeft":
    "He cannot have promised to pay by a day before it left",
  "refusal.paidMoreThanOwed":
    "He owes {currencySign}{owingMoney}; say in a note why he paid more",
  "refusal.noSuchBuyer": "The farm has never sold to anybody by that name",
  "refusal.aBullCalfIsNoHeifer":
    "A bull calf does not stay as a heifer — choose his fattening pen",
  "refusal.owedBelowWrittenOff":
    "{currencySign}{writtenOffMoney} is written off on it: lower the write-off first, then put this right",
  "refusal.owedBelowPaid":
    "His payments have already cleared {currencySign}{paidMoney} of it: put the payment right instead",
  "refusal.paidOnIt":
    "He has paid on it, or some was written off: put those right first",
  "refusal.sheIsBuiltOn":
    "Something has been written about her since she came — a move, a weighing, a dose: she is a real animal now",
  "refusal.voidHerIntake": "She was bought in: void her intake instead",
  "refusal.onlyCapitalIsVoided":
    "Only a capital payment written twice is voided; this money moved",
  "refusal.confirmedFromANote":
    "This payment was confirmed from the investor's own pay-in note: void the other one",
  "refusal.capitalReferenceTaken":
    "This venture has already taken capital under that reference",
  "refusal.capitalReferenceTwice": "The same reference is on two lines",
  "refusal.payoutReferenceTwice": "The same reference is on two lines",
  "correct.voidWhy": "Entered twice, or it never happened",
  "correct.voidIt": "Void it: it comes off the farm's books, with its money",
  "correct.voidAnimal": "Void her: written down twice, or she never came",
  "correct.voidCapital": "Void this payment: written twice",
  "refusal.paidOnByThisBuyer":
    "He has paid on it, or some was written off: put those right before naming another buyer",
  "refusal.serviceOfACalf":
    "A calf is not served: she is months from her first service",
  "refusal.pricedFromTheFuture":
    "Her price counts from a day that has come: today at the latest",
  "refusal.workAboutAnotherAnimal":
    "This work is about another animal: record it against her",
  "refusal.skipReasonNotOffered":
    "That is not one of this step's reasons to skip: choose one from the list",
  "refusal.doseNotDueYet":
    "This dose is not due yet. Give the dose before it first, or wait until nearer its time",
  "refusal.courseStopped": "The vet has already stopped this course",
  "refusal.countedTwice": "Each medicine is counted once in a count",
  "refusal.notShorter":
    "A withdrawal can only be made shorter. Choose a day and time before the one it stands at",
  "refusal.noWithdrawalDays":
    "The vet has written no withdrawal days for this medicine, so it cannot be given yet",
  "refusal.doseIsDue": "Her dose has come: give it, or say why it waits.",
  "refusal.notReadyForSale":
    "She is not ready for sale: give the dose, or say why it waits.",
  "refusal.observationCorrected":
    "That sighting was corrected since this list was opened. Answer the one in its place",
  "refusal.feedOnARation":
    "A ration a pen is on still feeds it ({ration}). Change that ration first",
  "refusal.feedInTheStore":
    "The store still holds {left} of it. Count it to nothing at the store count, then retire it",
  "refusal.penHoldsAnimals":
    "Animals stand in this pen. Move them out before retiring it",
  "refusal.penOnARation":
    "This pen is on a ration. Take it off the ration before retiring it",
  "refusal.penIsQuarantine":
    "This is a quarantine pen. Unmark it before retiring it",
  "refusal.penRetired":
    "That pen is retired. Bring it back on the sheds page first",
  "refusal.shedHasPens":
    "Pens in this shed are still in use. Retire each of them first",
  "refusal.shedRetired":
    "That shed is retired. Bring it back on the sheds page first",
  "refusal.categoryIsStandard":
    "A standard category keeps its name: the farm's own records book under it",
  "refusal.registrationBackwards":
    "The registration cannot run out before the day it was issued. Check the year on both dates",
  "refusal.arrivedBeforeTheTrip":
    "She can't have come home before the outing that brought her went. Check the day",
  "refusal.wentInTheFuture":
    "A lorry can't have gone on a day that hasn't come yet",
  "refusal.floatStillOut":
    "The livestock market money for {wentTo} is still out: count it home before buying closes",
  "refusal.beforeSheWasHere":
    "She wasn't here yet then, or was moved after that time. Check the day and time",
  "refusal.movedInTheFuture": "That day has not come yet",
  "refusal.paidBeforeTheBooks":
    "The farm paid for her before the app. To make her a venture's, record an internal sale.",
  "refusal.moveDayIsFixed":
    "That move's day is not put right here: how she came is on her intake, and a move made by work is on that work.",
  "refusal.moveOutOfOrder":
    "That does not fit between the moves before and after it. Their days must follow one another.",
  "refusal.stateSinceThen":
    "She came to the state she is in after that day. Check the day",
  "refusal.bornInTheFuture": "A birth date can't be in the future",
  "refusal.correctTheStep":
    "That was given or seen on a piece of work: put it right on its step",
  "refusal.alreadyWithdrawn": "That has already been withdrawn",
  "refusal.notWrittenOff": "She is not written off as lost",
  "refusal.capitalTakenOnIt":
    "Capital has been taken on this agreement: what it says is what the money rests on",
  "refusal.sexRestsOnBreeding":
    "Her breeding, a calving or a calf of hers rests on what she is: her sex stays",
  "refusal.notHerDam": "Her dam is a cow of this farm's: give her tag",
  "refusal.prescribedForIt":
    "A course was prescribed for it: stop the course and put its doses right first",
  "refusal.herDeathNamesIt":
    "Her death is put down to it: put her death right first",
  "refusal.reportDelivered":
    "Its report has reached the office: a letter that went, went",
  "refusal.adjustmentNotClosed": "That adjustment is not paid or waived",
  "refusal.laterAdjustmentRestsOnIt":
    "A later adjustment was worked out from this one: open that one first",
  "refusal.countedSince":
    "A cash count of that hand since stands on it: put the count right first",
  "refusal.handoverOfAnOuting":
    "That cash went with an outing or into a venture: put it right there",
  "refusal.floatNotCounted": "That float has not been counted",
  "refusal.notExcused": "That dose was not excused",
  "refusal.releasedOnIt":
    "He has been released on it: give the dose in the herd",
  "refusal.notOnTheFarm":
    "The farm does not have that record: it has not arrived yet from a phone, or was taken away. Open the page again in a moment",
  "refusal.recordedByALeaver":
    "Recorded under somebody who no longer works on this farm: give it back to them, or write it again yourself",
  "refusal.alreadySold": "She has already been sold",
  "refusal.exitNeedsARecord":
    "An animal leaves the herd by the record of how she went — a sale, a death — not by a change of state",
  "refusal.meatWithdrawal": "She is still inside her meat withdrawal",
  "refusal.noSuchAnimal": "That animal is no longer here to show",
  "refusal.couldNotBeDone": "This one could not be done; try it again",
  "refusal.noSuchProduct": "That medicine is not on the farm's drug list",
  "refusal.noSuchVenture": "That venture is not one of yours",
  "refusal.notNotifiable":
    "That diagnosis is not one the farm's list says must be reported",
  "refusal.ownerWritesTheirOwn": "The owner writes down their own number",
  "refusal.prescriptionRaisesIt":
    "A prescription raises this work, one dose at a time",
  "refusal.itsRecordRaisesIt":
    "Its own record raises this work — a diagnosis, or the farm's registration: it is not raised by hand",
  "refusal.readyNeedsConfirming":
    "Ready for sale is confirmed against her withdrawal record, from the ready-for-sale list",
  "refusal.servedInTheFuture": "A service cannot be later than now",
  "refusal.tooManyForOnePaper":
    "One paper carries at most {limit, plural, one {# animal} other {# animals}}: make it in parts",
  "refusal.browserListensForAnother":
    "This phone's browser is already giving notices to somebody else: they turn theirs off first",
  "refusal.caseAlreadyOpen": "That vet already has a case open on her",
  "refusal.notAVisitingVet":
    "That person is not a visiting vet on this farm now",
  "refusal.visitEndsBeforeToday": "A visit has to last until today at least",
  "refusal.visitingVet":
    "A visiting vet sees only the animals on their own cases",
  "refusal.alreadyTrained":
    "That person is already marked as trained on this version",
  "refusal.notOverdueYet":
    "This work is not late yet: it has not had its chance",
  "refusal.movedOnSince":
    "She is no longer where this was decided on: open her page again and look",
  "refusal.sayHowMuchCame":
    "Say how much came — in its own unit, or in bags or maunds",
  "refusal.diedInTheFuture": "A death cannot be on a day that has not come yet",
  "refusal.arrivedInTheFuture":
    "An animal cannot have arrived on a day that has not come yet",
  "refusal.notASightingWord":
    "That is not one of the things the farm records seeing: choose from the list",
  "refusal.sayWhatWasSeen": "Say what was seen",
  "refusal.notInMilk": "Only a cow in milk can be giving less milk",
  "refusal.vetAskedAlready": "The vet has already been asked about her",
  "refusal.notThisAnimals":
    "That belongs to another animal: open it from her own page",
  "refusal.cannotDoThatWork":
    "That person does not hold the role this work is for",
  "refusal.notCheckedByAnyone": "Nobody signs this work off",
  "refusal.notYoursToSignOff": "This work is signed off by another role",
  "refusal.ownWorkNotSignedOff":
    "Work is signed off by someone other than the person who did it",
  "refusal.yourOwnNumber":
    "Only you, or whoever runs the farm, may write down your number",
  "refusal.tooManyRows":
    "Too many rows at once: split the sheet into smaller ones",
  "refusal.stateNotOfSide":
    "That state is not one of this side's: choose the other side, or another state",
  "refusal.noSuchChangeOfState":
    "An animal cannot go from the state she is in to that one",
  "refusal.alreadyInThatPen": "She is already in that pen",
  "refusal.calfMovedBeforeThat":
    "The calf was moved before that time, so the calving can't be after it",
  "refusal.soldOnSince":
    "She has been sold on since she was bought. Her owner is put right on the internal sale",
  "refusal.notOnThatLorry":
    "Not on that day's lorry: {tags}. Only animals still standing, or sold that day, can be",
  "refusal.soldInTheFuture": "A sale can't be on a day that hasn't come yet",
  "refusal.insideWithdrawalThatDay":
    "On that day she was still inside her meat withdrawal, so the sale can't be moved there",
  "refusal.leftBeforeHerLorry":
    "She went on a selling trip after that day, so she can't have left before it",
  "refusal.moneyMovedSince":
    "Money has moved on this since: the buyer has paid, something was written off, or the venture is settled. Correct it instead",
  "refusal.cannotBeVoided":
    "This was written before it could be voided. Correct it instead",
  "refusal.stateChangedSince":
    "Her state has changed since this was made. Look at her page and do it again",
  "refusal.chooseAPen": "Choose at least one pen first",
  "refusal.noSuchPen": "That pen is no longer on the farm's list",
  "refusal.penNotYours": "That pen isn't one of yours. Ask the manager",
  "refusal.workClosed": "This work was already closed",
  "refusal.reviewClosed": "Somebody has already looked at this",
  "refusal.notHeldWork":
    "Only work a phone sent and the farm held can be taken in",
  "refusal.savedOtherwise":
    "This was already saved, with other details. Look in the list first; if this is another one, press save again",
  "refusal.stillApplying":
    "The farm is still writing this down. It will be tried again",
  "refusal.pinNotProved":
    "The farm could not tell who was signed in on this phone when this was done. It is kept for the manager",
  "refusal.keepAnotherOwner": "The farm must keep at least one other owner.",
  "refusal.notSignedInThere": "They are not signed in there any more.",
  "refusal.visitUntilToday": "A visit has to last until today at least.",
  "refusal.visitIsForVets": "Only a vet is invited for a visit.",
  "refusal.managerStaffOrVisiting":
    "A manager may only do this for barn staff or a visiting vet.",
  "refusal.managerStaffOnly": "A manager may only do this for barn staff.",
  "refusal.noInviteWaiting": "No invite is waiting to be taken up.",
  "refusal.notOnThisFarm": "That person is not on this farm.",
  "refusal.codeNotValid": "That code is not right. Ask for a new one.",
  "refusal.tooManyCodes":
    "Too many wrong codes. Wait fifteen minutes, then try again.",
  "refusal.pinTooEasy":
    "That PIN is one anybody would try first. Choose four digits that are not a run or one digit repeated.",
  "refusal.pinFourDigits": "A PIN is four digits.",
  "refusal.hasLeftTheFarm": "That person no longer works on this farm.",
  "refusal.cannotDisableYourself": "You cannot disable yourself.",
  "refusal.phoneRevoked":
    "This phone is no longer one of the farm's. Ask the manager for a code to enroll it again",
  "refusal.tooManyPins":
    "Too many wrong PINs: wait fifteen minutes, or ask the manager",
  "refusal.cannotWorkHere": "That person cannot work on this farm now",
  "refusal.staffOnlyOnShedPhone": "Only barn staff work on a shed phone",
  "refusal.calvedLately":
    "She calved too lately to calve again: this is the same calving written twice, or a twin of it, which is one calving with two calves",
  "refusal.calvedBeforeHerService":
    "That is too soon after the service she is carrying from to be its calving: check the day",
  "refusal.writtenOffMoreThanOwed":
    "Only {currencySign}{owingMoney} is still owed on it",
  "refusal.nothingOwedOnIt": "Nothing was ever owed on that",
  "refusal.ventureOwnsHer":
    "She belongs to a venture, and a venture's animal cannot cross to the dairy side",
  "refusal.notAVenturesAnimal":
    "A venture owns bought-in fattening animals and no others",
  "refusal.cattleBudgetShort":
    "The cattle budget is not holding that much — the rest of the account keeps the animals",
  "refusal.floatAlreadyDrawn":
    "This venture has given that outing a float already",
  "refusal.ventureBuysByBank":
    "A venture's bull bought with no outing is paid from its account by bank, with the reference",
  "refusal.notHeldHere":
    "That sale's cash is not held in this hand for this venture",
  "refusal.namesNoFarmAccount":
    "Say which of the farm's accounts the mobile money or bank money went into or came out of",
  "refusal.farmAccountNotThatKind":
    "That farm account is not the kind the money moved by",
  "refusal.farmAccountRetired": "That farm account has been retired",
  "refusal.needsItsReference":
    "Mobile money or bank money carries its transaction ID or reference",
  "refusal.referenceUsedAlready":
    "That transaction ID is on this farm account already",
  "refusal.farmAccountListedAlready": "That number is listed already",
  "refusal.farmAccountRetiredAlready":
    "That number is listed already, retired. Bring it back instead",
  "refusal.beforeTheFirstReading":
    "That month is before this account's first reading",
  "refusal.alreadyDeposited": "That sale's money has been deposited already",
  "refusal.ventureSaleNotByMobileMoney":
    "A venture's animal is paid for by bank or in cash, never by mobile money",
  "refusal.saleCashInAHand":
    "Sale cash is still in a hand, not yet deposited in the venture account",
  "refusal.floatAlreadyReconciled":
    "That outing's float has been counted; it takes nothing more",
  "refusal.floatOverspent":
    "One float bought {over} more than it was given: another purse's cash paid for it",
  "refusal.nameTheVenture":
    "Several ventures' floats went on that outing: say whose",
  "refusal.floatSpent":
    "This venture's float on the outing is {currencySign}{shortMoney} short of her: send more on the outing from the venture's page first.",
  "refusal.floatOver":
    "The animals, the outing's costs and the cash back come to more than went out",
  "refusal.floatShort":
    "The animals, the outing's costs and the cash back come to less than went out",
  "refusal.windowIsTheVentures":
    "A venture's animal is sold in the venture's target window; an amendment moves it, not the intake",
  "refusal.windowNeeded":
    "She is the farm's own now: say the window the farm sells her in",
  "refusal.newerPhotoKept":
    "Somebody photographed her after this photo was taken; the newer photo stays on her page",
  "refusal.sheIsGone":
    "She has left the farm — sold, died or culled — and nothing more can be written of her",
  "refusal.sheIsReadyForSale":
    "She is ready for sale, and a finished bull is not moved between purses",
  "refusal.alreadyThatPurse": "She is already theirs",
  "refusal.neverWeighed":
    "She has never been weighed, so there is no price anybody could defend",
  "refusal.weighedTooLongAgo":
    "Her last weighing is too old to price on — weigh her again first",
  "refusal.noQuarantinePen": "Mark a pen as a quarantine pen first",
  "refusal.notAQuarantinePen":
    "A bought animal comes into quarantine in a quarantine pen",
  "refusal.penHoldsQuarantine":
    "An animal in quarantine is in this pen — release or walk her first",
  "refusal.staysInQuarantine":
    "An animal in quarantine stays in a quarantine pen until she is released",
  "refusal.penHoldsHerd":
    "{tagNumber} of the dairy herd is in this pen — walk her out first",
  "refusal.shedNameTaken": "The farm has a shed by that name already",
  "refusal.notATimeOfDay": '"{time}" is not a time of day',
  "refusal.investorWarningAfterCap":
    "The investor warning comes before the cap, not after it",
  "refusal.aiWindowBackwards": "The AI window has to close after it opens",
  "refusal.aiWindowTooLong": "The AI window cannot be longer than a day",
  "refusal.quietHoursSame":
    "Quiet hours that begin when they end are not quiet hours. Set them apart",
  "refusal.penNameTaken": "This shed has a pen by that name already",
  "refusal.quarantinePenNotForHerd":
    "A quarantine pen is no place for the dairy herd",
  "refusal.arrivalDoseOwed":
    "Still owed: {doses} — he leaves quarantine once it is given, or the vet writes why it is not needed",
  "refusal.doseNotOwed": "He does not owe that dose",
  "refusal.deathNeedsAPhoto": "Add a photograph of her, her tag showing",
  "refusal.windUpNotOver":
    "The wind-up period has not ended; there are still days to sell in",
  "refusal.nothingLeftToBuy": "This venture has no animals left to buy",
  "refusal.bankRateFromTheFuture":
    "A bank's rate holds from a day that has come, not one still ahead",
  "refusal.crossingUnweighed":
    "Nobody has weighed her since she crossed. Weigh her first",
  "refusal.joiningNeedsAWindow":
    "Say which target window she is being fed towards; the next Eid could not be worked out",
  "refusal.anAnimalStillStands": "An Animal of this venture is still standing",
  "refusal.anAnimalIsMissing":
    "An animal of this venture is missing: find her, or write her off and the farm makes her good",
  "refusal.madeGoodWithTheFarmsMoney":
    "That made a lost animal good from the farm's own money. Written off against the wrong tag, take the write-off back on her page; found, she becomes the farm's",
  "refusal.notFattening":
    "Only an animal being fattened can be made ready for sale",
  "refusal.soldBeforeSheCame":
    "She cannot be sold on a day before she came, or before she last changed hands",
  "refusal.termsChanged":
    "It has been corrected since you read it. Read it again before approving",
  "refusal.handedLaterThanNow": "Cash cannot have changed hands later than now",
  "refusal.splitNotTheFarms":
    "The farm's own units in this venture are on a {investorsPercent}% split; every investor signs on the same",
  "refusal.splitNotTheVentures":
    "This venture's investors are on a {investorsPercent}% split: every investor signs on the same, or an amendment moves them all",
  "refusal.theFarmsOwnUnits":
    "The farm's own units are its own capital: they are signed, papered and told nothing as a person's are",
  "refusal.madeGoodNeedsReference":
    "A venture's lost animal is made good by the farm: give the transfer's reference",
  "refusal.aPriceIsMissing":
    "Feed was given or a dose used that nothing can put a price on",
  "refusal.aFloatIsOpen": "A buying float has not been counted home",
  "refusal.aPrepaymentIsOut":
    "The farm still holds some of the venture's money ahead: take a month from it, or send it back",
  "refusal.prepaymentOverKeepMoney":
    "That is more than the venture has left to keep its animals with",
  "refusal.prepaymentBackOver":
    "That is more than the farm holds of the venture's money",
  "refusal.prepaymentUsedAlready":
    "More than that of the venture's money has been used or sent back already",
  "refusal.prepaymentComesFirst":
    "The farm already holds some of this ahead, so there is less to send: look at the figures again",
  "refusal.transferNeedsReference": "Give the bank transfer's reference",
  "refusal.reimbursementOverKeepMoney":
    "The venture has not that much left to keep its animals with: put in an advance of your own first, or write down a payment that has come in",
  "refusal.noSuchPrepayment": "The farm holds nothing of this venture's ahead",
  "refusal.madeByTheReimbursement":
    "A month's reimbursement took that: put the reimbursement right instead",
  "refusal.aReimbursementIsOwed":
    "A month's reimbursement has not been transferred",
  "refusal.theAccountDoesNotAddUp": "The account does not add up",
  "refusal.theBankDisagrees":
    "A month has not been read against the statement, or did not agree",
  "refusal.nobodyHasSigned": "Nobody has signed for this venture",
  "refusal.agreementsDisagree":
    "This venture's agreements were signed on different splits",
  "refusal.alreadyApproved":
    "This venture's settlement has already been approved",
  "refusal.notYetApproved": "Nothing is owed until the settlement is approved",
  "refusal.alreadyPaid": "That has already gone out",
  "refusal.notWhatHeIsOwed": "That is not what this settlement owes him",
  "refusal.notYetPaid": "He cannot have had money nobody has sent him",
  "refusal.noAdvanceToRepay": "You put nothing of your own into this venture",
  "refusal.noFarmShareToTake": "This venture made the farm nothing to take",
  "refusal.advanceComesFirst":
    "Your own money comes back before any capital does",
  "refusal.alreadyAcknowledged": "He has already said he had it",
  "refusal.nothingToPayHim":
    "The run lost more than he put in, so there is nothing to send him",
  "refusal.adjustmentIsClosed": "That adjustment has already been dealt with",
  "refusal.nothingHasChanged":
    "Nothing has changed since this settlement was approved",
  "refusal.nothingToPayOnIt":
    "Nothing is owed on this adjustment; waive it instead",
  "refusal.weighedAgainSince":
    "She has been weighed since you read that price — check the new one",
  "refusal.notAFatteningAnimal":
    "Investor money funds fattening, and a dairy cow is the farm's",
  "refusal.buyerCannotTrade":
    "The venture taking her on is past taking animals on",
  "refusal.nothingToReimburse":
    "Its animals consumed nothing of the farm's that month",
  "refusal.noAnimalStoodThatMonth":
    "None of this venture's animals were on the farm that month, so the cost would fall on nobody. Take the animals in first",
  "refusal.earlierKeepPaidForNothing":
    "Where it was paid, write the feed or the medicine it paid for",
  "refusal.madeByTheEarlierKeep":
    "This was written with a month before the app. Open “Months before the app” in the venture's menu to put it right",
  "refusal.weighSheetNoTag": "No animal is named",
  "refusal.weighSheetDay": "The date could not be read",
  "refusal.weighSheetWeight": "The weight could not be read",
  "refusal.weighSheetTooLong":
    "At most {most, plural, one {# weight} other {# weights}} can be taken at once. Send them in parts",
  "refusal.weighedThatDayAlready":
    "There is another weight for that day already. If it is wrong, put it right on the animal's page",
  "refusal.monthAlreadyReimbursed": "That month has been reimbursed already",
  "refusal.monthNotOver": "That month is not over yet",
  "refusal.promisedAlready": "{tagNumber} is reserved for {buyer} already",
  "refusal.promisedToAnother":
    "She is reserved for {buyer}. Change that reservation first.",
  "refusal.earnestNotHeld": "The farm does not hold that much of his: {held}",
  "refusal.earnestHandedOnHow":
    "Say how the earnest money went to the venture's account",
  "refusal.earnestOverWhatWasPaid":
    "More earnest money than that went towards her: {earnestMoney}. Void the sale and write it again.",
  "refusal.earnestMetASale": "It went towards her price: put the sale right",
  "refusal.earnestGoneOn":
    "Some of it has been used or given back: put that right first",
  "refusal.wentAsPromised":
    "She went on this buyer's reservation. For another buyer, void the sale and write it again.",
  "refusal.onePurseATransfer":
    "One transfer goes into one account: sell the farm's and each venture's apart",
  "refusal.handedOverBeforePromised":
    "They cannot be handed over before they were reserved",
  "refusal.nobodyPromised": "No animal is reserved on it now",
  "refusal.attendanceNotYet":
    "That day has not come. Only leave may be written ahead, up to 60 days.",
  "refusal.attendanceWagePaid":
    "{name}'s wage for that month is paid, so its days stand. Take the wage off the books first.",
  "refusal.notHereThatDay": "They did not work here that day",
  "refusal.wageEarnerListed": "{name} is on the list already",
  "refusal.leftBeforeTheyBegan": "They cannot have left before they began",
  "refusal.markedOutsideTheirDays":
    "{day} is marked already, and falls outside those days",
  "refusal.bothWageEarners":
    "Both are on the attendance list, so they cannot be made one",
  "refusal.strawExists": "The farm already has a straw by that number",
  "refusal.strawHasNoNumber": "A straw's number has a letter or a digit in it",
  "refusal.monthClosed": "This month is closed — ask the owner",
  "refusal.monthNotEnded": "Only a month that has ended can be closed",
  "refusal.monthAlreadyClosed": "That month is closed already",
  "refusal.monthHasMoneyWaiting":
    "Some of that month's money still waits for your word: approve it first",
  "refusal.monthNotClosed": "That month is not closed",
  "refusal.farmAccountClosedByThen":
    "That account was closed before the month began: there is no statement of it to read",
  "refusal.givenSinceHerRecord":
    "The animal was in the app by that day. Untick it and write it as usual",
  "refusal.openingBalanceInTheFuture": "That day has not come yet",
  "refusal.openingBalanceDueBefore":
    "It cannot be due before the day it was owed",
  "refusal.billThereAlready":
    "That supplier has a bill by that number already. Give another number",
  "refusal.categoryNotOnCredit": "No supplier can be owed under this category",
  "refusal.moreThanSupplierHolds":
    "The supplier did not hold that much on that day",
  "refusal.heldForAnotherKind":
    "What they hold comes off a bill for the same thing only",
  "refusal.advanceNotForAnimals":
    "No advance under a category charged to the animals. Pay it once the work is done",
  "refusal.nothingBoughtByThat": "That purchase is no longer there",
  "refusal.sentBackBeforeItCame": "It had not come by that day",
  "refusal.moreThanThereIsToSendBack":
    "There is not that much to send back: {most} at most",
  "refusal.sentBackForMoreThanItCost": "That is more than it cost",
  "refusal.someOfItSentBack":
    "Some of it went back to the seller. Take that back first",
  "refusal.dosesAreWhole": "Write whole doses",
  "refusal.categoryNotSoldOnCredit": "No buyer can owe under this category",
  "refusal.nothingLeftOwing":
    "Nothing is left owing. Untick it where it was paid in full",
  "refusal.notThatMuchInTheStore":
    "The store did not hold that much from that day: {most} at most",
  "refusal.bundlesAreWhole": "Write whole bundles",
  "refusal.itsStoreSaleSays":
    "A sale out of the store left this owing. Take that sale back and write it again",
  "refusal.supplierInvoiceStated":
    "That bill was entered by its total, so what was on it is owed already. To enter the goods instead, void the bill first, or give these a bill of their own",
  "refusal.goneSinceItWasMade":
    "Some of it was sold or used since. Take that back first",
  "refusal.farmProductExists": "There is a product by that name already",
  "refusal.farmProductRetired": "That product is off the list",
  "refusal.nothingMoved": "Write how much",
  "refusal.notACropsMoney":
    "A month's wage, and money of the dairy or the fattening side, is no crop's",
  "refusal.notACut": "Only what was cut off our own land is a crop's",
  "refusal.notOnTheLand": "Only what went on the land is a crop's",
  "refusal.moreThanTheCropGave":
    "The crop did not give that much: {most} of it at most is left to sell",
  "refusal.theCropSoldOfIt":
    "Some of that cut was sold. Take the sale off the crop first",
  "refusal.cropExists": "There is a crop by that name already",
  "refusal.cropEndedBeforeItBegan": "It cannot end before it began",
  "refusal.billInUse":
    "A load, a payment or a copy stands on this bill, so it cannot be removed. Correct the amount instead",
  "refusal.monthBeforeTheVenture": "That month is before this venture opened",
  "refusal.sayWhatYouFoundOut":
    "Say what you found out about the month that did not agree",
  "refusal.ventureIsSettled":
    "That venture is settled — raise a settlement adjustment rather than changing what it was paid on",
  "refusal.ventureIsCanceled":
    "That venture was called off and its money sent back; what came in cannot change now",
  "refusal.oneSideOfASale":
    "That is one side of an internal sale: put the sale right from its row, and both sides follow",
  "refusal.reimbursementIsComputed":
    "A month's reimbursement is what its costs came to; its day and its reference are still yours to correct",
  "refusal.sellerCannotTrade":
    "The venture letting her go is past letting animals go",
  "refusal.cashBackNeedsASlip":
    "Cash coming back needs the day it was deposited and the slip's number",
  "nominees.title": "Nominees",
  "nominees.noneForAnOrganization":
    "An organization names no nominee: its share is its own, whoever signs for it",
  "nominees.hint":
    "Who collects their capital and share for their lawful heirs if they die before a Venture settles. Only a paper they sign changes them.",
  "nominees.none": "No Nominee",
  "nominees.noneHint":
    "If they die, the money goes straight to their lawful heirs, usually against a succession certificate.",
  "nominees.notSignedFor": "Not yet signed for",
  "nominees.notSignedForHint":
    "Written down before Nominations were kept. It counts once they sign a মনোনয়নপত্র or an Agreement naming them.",
  "nominees.offerInApp": "Offer in the app",
  "nominees.offerInAppHint":
    "They read it in the portal and agree with a code; once you approve it, it is their list.",
  "nominees.offerMinor":
    "A Nominee is a minor: this মনোনয়নপত্র is signed on paper, with their Receiver.",
  "nominees.offerStanding":
    "A মনোনয়নপত্র is offered to them in the app already; withdraw it before offering another.",
  "nominees.offered": "মনোনয়নপত্র offered in the app",
  "nominees.offerWaiting":
    "মনোনয়নপত্র offered in the app {on} — waiting for them to agree",
  "nominees.offerAgreed":
    "They agreed to the মনোনয়নপত্র offered in the app {on} — waiting for your approval",
  "nominees.offerApproved": "Their list of Nominees is updated",
  "nominees.offerApprovedAlready":
    "It is approved already; it is their list of nominees now.",
  "nominees.offerRetired":
    "A retired Investor signs nothing new; bring them back first.",
  "nominees.from.nomination": "মনোনয়নপত্র signed {day}",
  "nominees.from.agreement": "Named in the {venture} Agreement, signed {day}",
  "nominees.from.carried_over": "Carried over {day}",
  "nominees.from.in_app": "মনোনয়নপত্র agreed in the app {day}",
  "nominees.born": "Born {day}",
  "nominees.minor": "Minor",
  "nominees.share": "{share}%",
  "nominees.receiver": "Collected by {name}",
  "nominees.earlier": "Earlier Nominations",
  "refusal.signedInFuture": "A paper cannot be signed on a day still to come.",
  "refusal.signedBeforeStamped":
    "An agreement cannot be signed before its stamp was bought: give a signing day on or after the stamp's.",
  "refusal.signedBeforeOpened":
    "An agreement cannot be signed before its venture was opened. For one running before the app, correct the day it opened on its own page.",
  "refusal.openedInTheFuture":
    "A venture cannot have been opened on a day still to come.",
  "refusal.ventureUnderWayByThen":
    "Something was signed or paid before then. It cannot have opened after that.",
  "refusal.signedBeforeAmended":
    "The venture's agreements were amended after that day, so a paper signed before it names the old terms. Print a fresh one and have it signed.",
  "refusal.signedBeforeInForce":
    "This মনোনয়নপত্র is dated before the one in force. Check the day it was signed.",
  "nominees.problem.too_many": "At most three Nominees.",
  "nominees.problem.name_missing": "Every Nominee needs a name.",
  "nominees.problem.born_missing":
    "Every Nominee needs a date of birth: it decides who is a minor.",
  "nominees.problem.born_in_future": "A date of birth cannot be in the future.",
  "nominees.problem.shares_not_whole":
    "Each share is a whole percentage, at least 1.",
  "nominees.problem.shares_not_hundred": "The shares must add up to 100%.",
  "nominees.problem.receiver_missing":
    "A Nominee under eighteen needs a Receiver to collect for them.",
  "nominees.problem.receiver_not_needed":
    "Only a Nominee under eighteen has a Receiver.",
  "nominees.problem.nid_missing":
    "Every Nominee eighteen or over needs their NID number.",
  "nominees.problem.birth_registration_missing":
    "A Nominee under eighteen needs their birth registration number.",
  "nominees.problem.receiver_nid_missing":
    "The Receiver needs their NID number: they are the one who collects.",
  "nominees.new": "New মনোনয়নপত্র",
  "nominees.newTitle": "A new মনোনয়নপত্র for {name}",
  "nominees.newHint":
    "Write down every Nominee they want, then have them sign. It becomes the list in force for all their Agreements.",
  "nominees.section.who": "Nominees",
  "nominees.section.whoHint":
    "Everyone they name, each with a share; the shares must add up to 100%.",
  "nominees.section.how": "How they sign",
  "nominees.section.onPaper": "Signed on paper",
  "nominees.way.paper": "On paper, in front of you",
  "nominees.way.paperHint":
    "Print it and have them sign, then record the day and a photo of the paper.",
  "nominees.way.app": "In the app, with a code",
  "nominees.add": "Add a Nominee",
  "nominees.remove": "Take this one off",
  "nominees.place": "Nominee {place}",
  "nominees.name": "Name",
  "nominees.relation": "Relation to them",
  "nominees.bornOn": "Date of birth",
  "nominees.nid": "NID number",
  "nominees.birthRegistration": "Birth registration number",
  "nominees.phone": "Phone",
  "nominees.sharePercent": "Share",
  "nominees.receiverHeading": "Under eighteen: who collects for them",
  "nominees.receiverName": "Receiver's name",
  "nominees.receiverRelation": "Relation to the Nominee",
  "nominees.receiverPhone": "Receiver's phone",
  "nominees.receiverNid": "Receiver's NID number",
  "nominees.nidIs": "NID {number}",
  "nominees.birthRegistrationIs": "Birth registration {number}",
  "nominees.numberNotGiven": "No NID given",
  "nominees.birthRegistrationNotGiven": "No birth registration given",
  "nominees.total": "Shares so far: {total}%",
  "nominees.noneYet": "No Nominee: the money would go straight to their heirs.",
  "nominees.print": "Print the মনোনয়নপত্র to sign",
  "nominees.printHint":
    "Laid out from the Nominees above, for them to sign and date in front of you.",
  "nominees.paperTitle": "মনোনয়নপত্র",
  "nominees.signedOn": "Day they signed it",
  "nominees.photo": "The signed paper",
  "nominees.photoHint":
    "A photo of the signed মনোনয়নপত্র, kept as the farm's proof that they named these people themselves. No photo to hand? Add it later.",
  "nominees.photoTake": "Photograph the মনোনয়নপত্র",
  "nominees.record": "Record the মনোনয়নপত্র",
  "nominees.recorded": "মনোনয়নপত্র recorded: these are now their Nominees",
  "nominees.photoKept": "Photo kept",
  "nominees.photoMissing": "No photo kept yet",
  "nominees.keepPhoto": "Add the photo",
  "nominees.seePhoto": "See the photo",
  "nominees.replacePhoto": "Replace the photo",
  "nominees.photoTitle": "The signed মনোনয়নপত্র",
  "nominees.photoDialogHint":
    "As the farm keeps it. Have a clearer photo? Replace it: the new one takes this one's place.",
  "nominees.photoKeptNow": "Photo of the মনোনয়নপত্র kept",
  "refusal.nominationHasNoPaper":
    "Only a মনোনয়নপত্র has a paper of its own. Nominees named in an agreement are proved by the agreement's photo.",
  "nav.investors": "Investors",
  "nav.templates": "Agreement templates",
  "params.approvalThreshold": "Owner approves spending above",
  "params.aiWindowStart": "AI window opens after heat",
  "params.aiWindowEnd": "AI window closes after heat",
  "params.pregnancyCheck": "Pregnancy check after service",
  "params.gestation": "Gestation",
  "params.dryOffLead": "Dry off before calving",
  "params.calvingPrepLead": "Calving pen before calving",
  "params.repeatBreeder": "Repeat breeder after",
  "params.fatteningTarget": "Default fattening target",
  "params.readyLeadDays": "Suggest for sale this many days before Eid",
  "params.gainReadDays": "Judge a bull's gain against his ration over at least",
  "params.deshiGainPercent":
    "Judge a deshi animal at this share of its ration's expected gain",
  "params.femaleGainPercent": "Judge a cow or heifer at this share of it",
  "params.penGainPercent":
    "Point out one gaining under this share of his penmates",
  "params.renewalLead": "Warn before DLS registration expires",
  "params.minutes": "minutes",
  "params.hours": "hours",
  "params.days": "days",
  "params.percent": "%",
  "params.money": "{currencySign}",
  "params.kg": "kg",
  "params.attempts": "attempts",
  "params.save": "Save parameters",
  "params.saved": "Parameters saved",
  "sighting.report": "Report what you see",
  "sighting.hint":
    "No round asked, but something is wrong — or she is in heat. The vet sees it, and a heat starts the breeding work.",
  "sighting.what": "What did you see?",
  "sighting.note": "Anything to add (optional)",
  "sighting.noteNeeded": "Say what you saw",
  "sighting.save": "Record it",
  "sighting.recorded": "Recorded — the vet will see it",
  "sighting.queued": "Kept on this phone — it goes when there is signal",
  "sighting.reported": "reported",
  "visit.invite": "A vet called in for a visit",
  "visit.inviteHint":
    "They see only the animals you open a case for, and only until the end of this day.",
  "visit.lastDay": "Last day of the visit",
  "visit.until": "Visiting vet until {date}",
  "visit.change": "Change",
  "visit.changed": "Visit changed",
  "visit.end": "End the visit",
  "visit.ended": "Visit ended — their cases are closed",
  "cases.title": "Cases for a visiting vet",
  "cases.hint":
    "A visiting vet sees and treats only the animals on their cases.",
  "cases.vet": "Visiting vet",
  "cases.reason": "Why they are called",
  "cases.open": "Open a case",
  "cases.opened": "Case opened",
  "cases.close": "Close",
  "cases.closed": "Case closed",
  "cases.none": "No visiting vet has a case on her",
  "cases.noVets": "No visiting vet has access now — invite one from People.",
  "cases.by": "{vet} · {reason}",
  "cases.mine": "Your cases",
  "cases.mineHint":
    "You were called in for these animals. You see and treat only them.",
  "cases.mineNone": "No cases open for you",
  "role.visitingVet": "Visiting vet",
  "common.retry": "Try again",
  "common.save": "Save",
  "common.forbidden": "This is not open to your role",
  "common.signedOut": "You have been signed out — sign in again",
  "common.refreshFailed":
    "Could not refresh — showing what this phone last had",
  "nav.audit": "Audit log",
  "nav.myRecords": "What I recorded",
  "nav.animals": "Animals",
  "nav.herd": "Sheds and pens",
  "nav.breeds": "Breeds",
  "breeds.subtitle":
    "The breeds an animal is written down under. The standard ones come with the farm; add your own. One no longer used is retired, never removed.",
  "breeds.add": "Add a breed",
  "breeds.new": "New breed",
  "breeds.newHint":
    "Give it the name the farm uses. An English name is shown to anyone reading in English.",
  "breeds.renameTitle": "Rename {name}",
  "breeds.renameHint": "Every animal of this breed takes the new name.",
  "breeds.nameBn": "Name in Bangla",
  "breeds.nameEn": "Name in English",
  "breeds.nameEnHint": "Optional",
  "breeds.standard": "Standard",
  "breeds.deshi": "Deshi",
  "breeds.markDeshi": "Mark as deshi",
  "breeds.col.gain": "Judged at",
  "breeds.gain.own": "Its own {percent}%",
  "breeds.gain.deshi": "The deshi share, {percent}%",
  "breeds.gain.asWritten": "The ration as written",
  "breeds.gain.farm":
    "{animals, plural, one {# bull} other {# bulls}} here: {median}% (middle half {low}–{high}%)",
  "breeds.gain.use": "Use {percent}%",
  "breeds.gain.used": "Judged at {percent}% now",
  "breeds.gain.cleared": "Judged as before",
  "breeds.gain.set": "Set its gain share",
  "breeds.gain.title": "{name}: its share of the expected gain",
  "breeds.gain.hint":
    "An animal of this breed is judged at this share of its ration's expected gain, in place of the deshi share. A cow or heifer is still judged at the female share on top. From 30% to 120%.",
  "breeds.gain.between": "From {least}% to {most}%",
  "breeds.gain.label": "Share of the ration's expected gain",
  "breeds.gain.farmHint":
    "{figure}. From bulls only — a cow or heifer carries the female share too.",
  "breeds.gain.noFigure":
    "Fewer than five of its bulls have been weighed long enough on a ration with an expected gain to say what they put on.",
  "breeds.gain.clear": "Judge it as before",
  "breeds.markCross": "Mark as not deshi",
  "breeds.deshiChoice": "Deshi — the country's own cattle",
  "breeds.deshiHint":
    "Deshi cattle put on less than a cross on the same feed, so an animal of this breed is judged against the farm's deshi share of its ration's expected gain.",
  "breeds.retired": "Retired",
  "breeds.retire": "Retire",
  "breeds.retireTitle": "Retire {name}?",
  "breeds.retireWhy":
    "No new animal can be written down under it. The animals already of it keep it, and it can be restored.",
  "breeds.restore": "Restore",
  "breeds.none": "No breeds yet",
  "breeds.manage": "Add or rename breeds",
  "breeds.choose": "Not known",
  "refusal.breedExists": "The farm already has a breed by that name",
  "common.retired": "Retired",
  "feed.retireTitle": "Retire “{name}”?",
  "feed.retireWhy":
    "Nothing new is fed, bought or counted as it. What a pen was fed with it keeps its name, and it can be restored.",
  "byHand.restore": "Restore",
  "notifiable.restore": "Restore to the list",
  "notifiable.restoreHint":
    "Say why it is reportable again: the office's word, and when.",
  "notifiable.restored": "Restored to the list",
  "refusal.drugExists": "That product is already on the list",
  "refusal.drugExistsRetired":
    "That product is on the list, retired — restore it rather than adding it twice",
  "refusal.diseaseExists": "That disease is already on the list",
  "refusal.diseaseExistsRetired":
    "That disease is on the list, taken off — restore it rather than adding it twice",
  "refusal.breedUnknown": "That breed is not on the farm's list",
  "refusal.breedRetired":
    "That breed is retired. Restore it on the Breeds page to write an animal under it.",
  "herd.addShed": "Add a shed",
  "herd.addPen": "Add a pen",
  "herd.quarantinePen": "Quarantine pen",
  "herd.quarantineAstray":
    "In quarantine, but not in a quarantine pen — walk them into one",
  "herd.shedName": "Shed name",
  "herd.penName": "Pen name",
  "herd.rename": "Rename",
  "list.rename": "Rename",
  "list.renameTitle": "Rename {name}",
  "list.renameHint":
    "Put a slip in the name right. Everything that named it before names it by the new name; the trail keeps the old one.",
  "herd.penRetired": "Retired",
  "herd.retirePen": "Retire pen",
  "herd.restorePen": "Bring back",
  "herd.penRetiredDone": "Pen retired: it is out of every list",
  "herd.penRestoredDone": "Pen brought back",
  "herd.retireShed": "Retire shed",
  "herd.restoreShed": "Bring back",
  "herd.shedRetiredDone": "Shed retired: it is out of every list",
  "herd.shedRestoredDone": "Shed brought back",
  "herd.noSheds": "No sheds yet",
  "herd.noShedsHint": "Add the farm's first shed, then the pens inside it.",
  "herd.subtitle":
    "The farm's buildings and the pens inside them. Renaming keeps every animal where it is.",
  "herd.animalCount": "{count, plural, one {# animal} other {# animals}}",
  "herd.headOfCapacity": "{head} of {capacity}",
  "herd.overCapacity": "{count} over",
  "herd.setCapacity": "Capacity",
  "herd.capacityTitle": "How many head fit in {pen}",
  "herd.capacityLabel": "Head it holds",
  "herd.capacityHint":
    "Count the stalls and the trough. Leave it empty if nobody has counted: a pen over its capacity is shown, never shut.",
  "animals.penOverCapacity":
    "After this move {head} will stand in {pen}, which is built for {capacity}.",
  "herd.import": "Opening register",
  "herd.importHelp":
    "Paste the CSV, or cells copied from a spreadsheet, with the template's columns: tag, sex, side, state, pen, source, breed, birth_date, calved_at, expected_calving, official_tag, alias, lactation, bought_on, price, buying_weight, seller. sex, side, state and source may be written in Bangla or English, as the screens say them. Dates are written year-month-day, like 2025-03-15. tag is the number on her ear tag, like D-0001; left blank, she is given the next number. lactation is the one a cow in milk or dry is in; left blank, her first. bought_on, price, buying_weight and seller are for a fattening animal of the farm's own: when, for how much and at what weight she was bought. No expense is booked for it. A row beginning # is passed over.",
  "herd.importRun": "Import",
  "herd.importCheck": "Check without importing",
  "herd.templateDownload": "Download the template",
  "herd.checked":
    "{count, plural, one {# row} other {# rows}} would go in — nothing has been imported yet",
  "herd.leftOverHint":
    "The rows that went in are gone from the box; only the ones refused are left, under the header, to put right and import again.",
  "herd.template.howTo":
    "Write one row for each animal under the header. A row beginning # is passed over: delete the # from the example to use it, or write your own rows below.",
  "herd.template.pens": "Pens: {pens}",
  "herd.template.breeds": "Breeds: {breeds}",
  "herd.template.exampleMark": "Lali",
  "herd.imported": "{count} imported",
  "herd.failedRows":
    "{count, plural, one {# row} other {# rows}} could not be imported",
  "herd.row.registerDateUnread":
    "the date “{value}” in {column} cannot be read — write it year-month-day, like 2025-03-15",
  "herd.row.registerValueUnread":
    "“{value}” in {column} cannot be read — see the runbook for what goes in it",
  "herd.row.registerUnknownPen":
    "no pen is called “{value}” — write the name as it is under sheds and pens",
  "herd.row.registerUnknownBreed":
    "“{value}” is not on the breed list — add it to the farm's breeds first",
  "herd.row.registerStateNotOfSide":
    "the state “{value}” does not belong to this row's side",
  "herd.row.expectedCalvingNeeded":
    "a pregnant heifer needs her expected_calving date",
  "herd.row.tagTaken": "{value} is already another animal's number",
  "herd.row.tagOfTheOtherSide":
    "{value} is a number of the other side — dairy numbers start D-, fattening F-",
  "herd.row.notATagNumber":
    "“{value}” is not a tag number — write it like D-0001",
  "herd.row.registerNotTaken": "the farm could not take this row",
  "herd.row.registerPriceNotOfRow":
    "A price is kept only for a bought fattening animal: source bought, and side fattening",
  "herd.row.registerBoughtBeforeBorn":
    "She cannot have been bought before she was born",
  "herd.row.registerPurchaseIncomplete":
    "{column} is needed: the day she was bought, her price, her weight then and her birth date go together",
  "herd.row.arrivedInTheFuture":
    "The day she was bought, “{value}”, has not come yet",
  "herd.row.penInTwoSheds":
    "two sheds have a pen by this name: write it as shed/pen",
  "herd.row.registerAlreadyOnTheFarm":
    "an animal with “{value}” in {column} is already on the farm — this row looks imported already; to bring in a different animal with the same mark, write the number on her ear tag",
  "herd.row.registerLactationNotOfState":
    "lactation “{value}” does not fit this row's state — a cow in milk or dry is in lactation 1 or more, any other animal 0",
  "herd.warnedRows":
    "{count, plural, one {# animal added without} other {# animals added without}} something the farm needs",
  "herd.row.registerNoCalvingDate":
    "{tag} added with no calved_at — how long she has been in milk cannot be said",
  "herd.line": "Line {line}",
  "weighSheet.title": "Add old weights",
  "weighSheet.description":
    "Take in the earlier weights from your notebook or spreadsheet at once. Each stands on its own day.",
  "weighSheet.twoWays":
    "Copy the cells out of your spreadsheet and paste them below, laid out either way: dates along the top and tags down the side, or one weight to a row.",
  "weighSheet.aDayToAColumn":
    "tag,3/10/2026,18/10/2026\nF-0001,205,214\nF-0002,,190",
  "weighSheet.aReadingToARow":
    "tag,date,weight\nF-0001,3/10/2026,205\nF-0001,18/10/2026,214",
  "weighSheet.days":
    "Dates are day, month, year: 3/10/2026 is 3 October. Bangla numerals are read too. Leave a cell blank where an animal was not weighed. The same list sent twice takes no weight twice.",
  "weighSheet.box": "The weights",
  "weighSheet.check": "Check without adding",
  "weighSheet.take": "Add the weights",
  "weighSheet.checked":
    "{count, plural, one {# weight} other {# weights}} would be added. Nothing has been added yet",
  "weighSheet.taken": "{count, plural, one {# weight} other {# weights}} added",
  "weighSheet.already":
    "{count, plural, one {# was} other {# were}} there already and not added again.",
  "weighSheet.refused":
    "{count, plural, one {# weight} other {# weights}} could not be taken",
  "weighSheet.noSuchTag": "No animal on the farm has this tag",
  "weighSheet.doubted":
    "{count, plural, one {# weight looks} other {# weights look}} doubtful: check",
  "herd.penCount": "{count, plural, one {# pen} other {# pens}}",
  "herd.noPens": "No pens in this shed yet",
  "herd.col.pen": "Pen",
  "herd.col.animals": "Animals",
  "herd.importDescription":
    "Bring in the animals already on the farm, one row each. Rows that cannot be read are listed with their line; the rest are added.",
  "herd.importFile": "Choose a CSV file",
  "herd.importRows": "Rows",
  "animals.subtitle":
    "Every animal on the farm you work, by her tag number. Type to narrow; press Find to open.",
  "animals.count": "{count, plural, one {# animal} other {# animals}}",
  "animals.searchPlaceholder": "D-0001",
  "goTo.label": "Go to a tag or page",
  "goTo.title": "Go to",
  "goTo.hint":
    "Type an animal's tag number or a page's name, as the menu says it; Enter opens it.",
  "goTo.matches": "Pages and animals by what was typed",
  "goTo.placeholder": "D-0001, or {page}",
  "goTo.placeholderTag": "D-0001",
  "goTo.none": "No page by that name, and no animal by that number.",
  "animals.milkHeld": "Milk held",
  "animals.meatHeld": "Meat held",
  "animals.noMatch":
    "No animal's tag number matches that. Check the number on her ear tag.",
  "animals.noneHint":
    "Animals appear here once they are registered or taken in.",
  "animals.col.tag": "Tag number",
  "animals.col.held": "Held",
  "animals.title": "Animals",
  "animals.search": "Find by tag number",
  "animals.find": "Find",
  "animals.none": "No animals here yet",
  "animals.register": "Register an animal",
  "animals.sex": "Sex",
  "animals.sex.female": "Female",
  "animals.sex.male": "Male",
  "animals.side": "Side",
  "animals.side.dairy": "Dairy",
  "animals.side.fattening": "Fattening",
  "animals.state": "State",
  "animals.pen": "Pen",
  "animals.source": "Source",
  "animals.source.born": "Born here",
  "animals.source.bought": "Bought",
  "animals.breed": "Breed",
  "animals.officialTag": "Official tag",
  "animals.aliases": "Old marks",
  "animals.registered": "Registered as {tag}",
  "animals.registerHint":
    "For an animal that did not come in through intake or a calving. The farm gives her the next tag number.",
  "animals.birthDate": "Date of birth",
  "animals.move": "Move",
  "animals.inPenFor":
    "In this pen {days, plural, one {# day} other {# days}}, since {since}",
  "animals.inPenToday": "Came into this pen today",
  "animals.daysInPenShort": "{days, plural, one {# day} other {# days}} in pen",
  "animals.stillSettling":
    "Not a week in this pen yet. A bull takes 5–7 days to settle to a new ration and new pen-mates; leave him a little longer if you can.",
  "animals.groupInPen":
    "In their pens from {least} to {most, plural, one {# day} other {# days}}",
  "animals.groupSettling":
    "Not a week in their pen yet: {tags}. A bull takes 5–7 days to settle to a new ration and new pen-mates.",
  "animals.moveTo": "Move to pen",
  "animals.onDay": "When",
  "animals.onDayHint":
    "The real day, where it was earlier. Writing up several, write the earliest first.",
  "animals.correctMove": "Correct the day she was moved",
  "animals.groupRelease": "Release them from quarantine first, then move them",
  "animals.moved": "Moved",
  "animals.moveQueued": "Kept on this phone — she moves when there is signal",
  "animals.retag": "Replace the ear tag",
  "animals.retagged": "Re-tag recorded",
  "animals.moveReason.born": "Born here",
  "animals.moveReason.intake": "Came in from the market",
  "animals.moveReason.registered": "Registered",
  "animals.moveReason.openingRegister": "From the opening register",
  "animals.moveReason.weaned": "Weaned",
  "animals.lastInPen": "Last in {pen}",
  "animals.lastPen": "Last pen",
  "animals.reason": "Reason",
  "animals.setState": "Change state",
  "animals.stateChanged": "State changed",
  "animals.photo": "Photo",
  "animals.photoTake": "Take a photo",
  "animals.photoSaved": "Photo saved",
  "animals.photoQueued":
    "Photo kept on this phone — it goes when there is signal",
  "animals.moveFromWork": "From the work",
  "animals.kpi.herd": "In the herd",
  "animals.kpi.herdHint": "Not counting animals that have left",
  "animals.kpi.sides": "Dairy · Fattening",
  "animals.kpi.milkHeldHint": "Milk kept out of the tank",
  "animals.kpi.meatHeldHint": "Not fit for sale yet",
  "animals.filter.allStates": "All states",
  "animals.filter.allPens": "All pens",
  "animals.filter.anyHold": "Held or clear",
  "animals.filter.held": "Anything held",
  "animals.filter.anyPhoto": "Any photo",
  "animals.filter.noPhoto": "No photo yet",
  "animals.filter.clear": "Clear filters",
  "animals.filter.open": "Filters",
  "animals.age": "Age",
  "animals.ageYears":
    "{years, plural, one {# year} other {# years}} {months, plural, one {# month} other {# months}}",
  "animals.ageWholeYears": "{years, plural, one {# year} other {# years}}",
  "animals.ageEstimated": "about {age}",
  "animals.bornAround": "around {month}",
  "common.more": "More",
  "animals.moreFor": "{tag} — more actions",
  "animals.tab.overview": "At a glance",
  "animals.tab.breeding": "Breeding",
  "animals.tab.health": "Health",
  "animals.tab.weight": "Weight & moves",
  "animals.tab.money": "Money & papers",
  "animals.papers": "Papers",
  "animals.papersHint": "What the farm hands a buyer or an inspector about her",
  "animals.about": "About her",
  "animals.withdrawal": "Withdrawal",
  "animals.daysInMilk": "day {days} in milk",
  "animals.recordedBy": "Recorded by",
  "animals.noAbortions": "No pregnancy lost",
  "animals.breedingNone": "Nothing on her breeding yet",
  "animals.breedingNoneHint":
    "Heats, services, pregnancy checks and calvings show here as they are recorded.",
  "animals.healthNone": "Nothing seen or given yet",
  "observations.all": "Everything",
  "observations.withdraw": "Withdraw",
  "observations.withdrawHint":
    "Seen against the wrong animal, or seen wrong: the work it raised is called off. Write it again against the animal really seen.",
  "observations.withdrawIt": "Withdraw it: she was not seen so",
  "observations.none": "Nothing has been noticed in the last few days",
  "observations.days": "Last {days, plural, one {# day} other {# days}}",
  "observations.col.saw": "Seen",
  "observations.col.when": "When",
  "observations.col.by": "Seen by",
  "observations.col.from": "From",
  "observations.col.outcome": "What became of it",
  "observations.outcome.open": "Still to see to",
  "observations.outcome.done": "Done",
  "observations.outcome.missed": "Not done in time",
  "observations.outcome.called_off": "No longer needed",
  "observations.outcome.diagnosed": "Seen by the vet",
  "observations.outcome.none": "Nothing raised",
  "observations.filter.open": "Still to see to",
  "nav.observations": "Observations",
  "animals.treatments": "What she has been given",
  "animals.dosesOwed": "Still owed",
  "animals.doseComesRound": "comes round again {day}",
  "animals.doseNotRaised": "not raised again yet",
  "animals.doseNotNeeded": "Not needed",
  "animals.excuseTakeBack": "Take back",
  "animals.excuseTakeBackHint":
    "The reason was for another animal: the dose is owed again and raised again for him. Not once he is released on it.",
  "animals.excuseTakeBackIt": "Take the excuse back: the dose is owed",
  "animals.doseNotNeededWhy": "Why it is not needed",
  "animals.doseNotNeededHint":
    "Write why this dose is not needed — given at the farm he came from, say, and you saw the card. It is then not owed, and he may leave quarantine.",
  "animals.doseExcused": "Vet: not needed — {reason}",
  "animals.fromCampaign": "campaign",
  "animals.observationWithdrawn": "Withdrawn",
  "sop.effect.registration_renewal": "Renews the registration",
  "sop.effect.license_renewal": "Renews the license",
  "sop.effect.observation": "What was seen (health, heat)",
  "sop.choices": "What may be chosen",
  "sop.choicesHelp": "Comma separated, in Bangla",
  "animals.movesHistory": "Moves",
  "animals.retagsHistory": "Re-tags",
  "animals.col.givenBy": "Given by",
  "animals.col.fromPen": "From pen",
  "animals.col.toPen": "To pen",
  "animals.notFound": "No animal with that tag number",
  "state.calf": "Calf",
  "state.heifer": "Heifer",
  "state.pregnant_heifer": "Pregnant heifer",
  "state.milking": "Milking",
  "state.dry": "Dry",
  "state.quarantine": "Quarantine",
  "state.fattening": "Fattening",
  "state.ready_for_sale": "Ready for sale",
  "state.sold": "Sold",
  "state.died": "Died",
  "state.culled": "Culled",
  "state.lost": "Lost",
  "nav.devices": "Shed phones",
  "device.add": "Enroll a phone",
  "device.name": "Phone name",
  "device.code": "Enrollment code",
  "device.codeHelp":
    "Type this code into the phone within {minutes, plural, one {# minute} other {# minutes}}",
  "device.claimed": "In use",
  "device.unclaimed": "Waiting to be set up",
  "device.revoked": "Revoked",
  "device.revoke": "Revoke",
  "device.lastSeen": "Last used {when}",
  "device.col.lastUsed": "Last used",
  "device.none": "No shed phones yet",
  "device.subtitle":
    "Farm phones kept in a shed. Barn Staff switch to themselves on one with their PIN.",
  "device.addWhy":
    "Name it after where it stays. A code to type into the phone comes next.",
  "device.codeTitle": "The code for {name}",
  "device.codeWhere":
    "On the phone, open OpenFarm, choose “Set up this phone” and type this code.",
  "device.expired": "Code expired",
  "device.rowActions": "{name} — more actions",
  "device.revokeTitle": "Revoke {name}?",
  "device.revokeWhy":
    "It stops working at once and is told nothing more. To use it again, add it afresh.",
  "device.promise.title":
    "The shed's work, written in the shed — one phone for everyone.",
  "device.promise.pin":
    "Everyone signs in with their own PIN, and their work is recorded as theirs.",
  "device.promise.offline":
    "It keeps working without signal, and sends everything when signal comes back.",
  "device.promise.lock": "It locks itself when nobody is using it.",
  "device.setup": "Set up this phone",
  "device.setupHelp":
    "Type the code on the manager's screen — ten letters and numbers.",
  "device.enroll": "Set up",
  "device.enrolled": "This phone is ready",
  "device.whoAreYou": "Who is working?",
  "device.checkingPin": "Checking the PIN…",
  "device.nothingKept":
    "{name}’s work is not on this phone yet. Open it once where there is signal; after that it works without.",
  "device.enterPin": "Enter your PIN",
  "device.wrongPin": "That PIN is not right",
  "device.pinDelete": "Delete the last digit",
  "device.lock": "Lock",
  "device.onShedPhone": "Working on the shed phone",
  "device.startWork": "Start work",
  "device.switchPerson": "Lock / switch person",
  "device.workingAs": "Working as {name}",
  "device.noRoster": "Nobody has a PIN yet. Ask the manager.",
  "device.offlineRoster": "Using the list saved on this phone",
  "people.pin": "PIN",
  "people.changePin": "Change PIN",
  "people.pinIsSet":
    "Has a PIN, and switches in on the shed phones with it. Once given it is never shown again; a new one replaces it.",
  "people.setPin": "Set PIN",
  "people.pinSet": "PIN set",
  "people.pinHelp": "Four digits",
  "nav.sops": "Playbook",
  "sop.title": "Playbook",
  "sop.subtitle":
    "Everything the farm does, written down — what raises it, who does it, who checks it.",
  "sop.none": "No procedures yet",
  "sop.version": "Version {number}",
  "sop.col.version": "Version",
  "sop.new": "New procedure",
  "sop.standard.title": "Standard procedures",
  "sop.standard.hint":
    "Procedures OpenFarm offers to start from. None raises work until you have read it and published it.",
  "sop.standard.adopt": "Read and publish",
  "sop.standard.need.calvingPen": "The calving pen",
  "sop.standard.need.weanedBullPen":
    "The fattening pen weaned bull calves go to",
  "sop.standard.need.fmdVaccine": "The FMD vaccine",
  "sop.standard.need.lsdVaccine": "The lumpy skin vaccine",
  "sop.standard.need.dewormer": "The dewormer",
  "sop.standard.need.flukeDrench": "The liver fluke drench",
  "sop.standard.need.hsVaccine": "The HS vaccine",
  "sop.standard.need.bqVaccine": "The BQ vaccine",
  "sop.standard.need.anthraxVaccine": "The anthrax vaccine",
  "sop.standard.need.tickSpray": "The tick and fly spray",
  "sop.standard.need.brucellaVaccine": "The brucellosis vaccine",
  "sop.standard.need.calfDewormer": "The calf dewormer",
  "sop.standard.choose": "Choose…",
  "sop.standard.noPens": "The farm has no pens yet",
  "sop.standard.noProducts":
    "Nothing on the medicine list may be given yet — the vet writes its withdrawal days first",
  "sop.edit": "Edit",
  "sop.publish": "Publish",
  "sop.propose": "Propose a change",
  "sop.published": "Published version {number}",
  "sop.proposed": "Sent to the owner",
  "sop.name": "Name",
  "sop.purpose": "Purpose",
  "sop.bangla": "Bangla",
  "sop.englishHint":
    "Optional. Cleared when the Bangla is changed, so it never says what the Bangla used to.",
  "sop.englishListHint": "In English, in the same order, comma separated",
  "sop.english": "English (optional)",
  "sop.days": "Days of the week",
  "sop.everyDay": "No day ticked: every day",
  "sop.onTheseDays": "Only on the ticked days",
  "sop.firstOfTheMonth": "The first in the month only",
  "sop.months": "Months",
  "sop.everyMonth": "Every month, when none is ticked",
  "sop.inTheseMonths": "Only in the months ticked",
  "sop.everyOtherWeek": "Every other week (fortnightly)",
  "sop.wholeFarm": "Once for the whole farm, not for each pen",
  "sop.wholeFarmHint":
    "For work about the farm itself — the footbath, the visitor book. Raised once, while any pen has an animal it is for.",
  "sop.weekday.0": "Sun",
  "sop.weekday.1": "Mon",
  "sop.weekday.2": "Tue",
  "sop.weekday.3": "Wed",
  "sop.weekday.4": "Thu",
  "sop.weekday.5": "Fri",
  "sop.weekday.6": "Sat",
  "sop.times": "Times of day",
  "sop.timesHelp": "Comma separated, e.g. 05:00, 16:00",
  "sop.triggers": "What raises this work",
  "sop.trigger.byHand": "Nothing raises this — the manager runs it on the day",
  "sop.trigger.withoutDelay": "The moment it is found, without delay",
  "sop.trigger.add": "Add a trigger",
  "sop.trigger.event": "Something that happened",
  "sop.trigger.state": "An animal's state",
  "sop.trigger.prescription": "A prescription",
  "sop.trigger.perDose": "One piece of work per dose",
  "sop.effect.treatment": "Records a dose given",
  "sop.trigger.after": "Days after",
  "event.move": "A move",
  "event.arrival": "An arrival",
  "sop.assignedRole": "Who does it",
  "sop.checkerRole": "Who signs it off",
  "sop.checkerNone": "Nobody",
  "sop.grace": "Grace (minutes)",
  "sop.effect": "What this step records",
  "sop.effect.product": "Which product",
  "sop.effect.prescriptionNames": "A prescription will name it",
  "sop.effect.none": "Only the evidence itself",
  "sop.effect.feeding": "Feeding the pen its ration",
  "sop.effect.milk_record": "A cow's milk record",
  "sop.effect.bulk_total": "The bulk tank total",
  "sop.effect.move": "Moving the animal to another pen",
  "sop.effect.needsPens": "Make a pen first",
  "sop.steps": "Steps",
  "sop.addStep": "Add a step",
  "sop.stepText": "What to do",
  "sop.repeatPerAnimal": "Once per animal",
  "sop.evidence": "What to record",
  "sop.evidence.tick": "Tick",
  "sop.evidence.number": "Number",
  "sop.evidence.choice": "Choice",
  "sop.evidence.photo": "Photo",
  "sop.evidence.note": "Note",
  "sop.evidence.datetime": "Date and time",
  "sop.unit": "Unit",
  "sop.min": "Least",
  "sop.max": "Most",
  "sop.noLimit": "Empty for no limit",
  "sop.moreAnswers": "Also asks",
  "sop.answerLabel": "What it asks, in Bangla",
  "sop.required": "Required",
  "sop.removeAnswer": "Remove this answer",
  "sop.addAnswer.note": "Ask for a note",
  "sop.addAnswer.photo": "Ask for a photo",
  "sop.addAnswer.bodyCondition": "Ask body condition",
  "sop.draftKept": "You were writing “{name}” on this device",
  "sop.draftCarryOn": "Carry on writing",
  "sop.draftLetGo": "Let it go",
  "sop.draftStay": "Keep writing",
  "sop.draftLeave": "Leave",
  "sop.draftLeaveTitle": "Leave the procedure you are writing?",
  "sop.draftLeaveWhy":
    "It is kept on this device, and the playbook offers it back when you return.",
  "sop.draftLetGoTitle": "Let this draft go?",
  "sop.draftLetGoWhy":
    "What you have written here is not published and will not be kept.",
  "sop.meanings": "What the farm does with these",
  "sop.meaning.heat": "a heat: sends the breeding work",
  "sop.meaning.urgent": "urgent: the manager within the hour",
  "sop.meaning.notFound": "opens a missing animal",
  "sop.meaning.unwell": "the manager sees to her",
  "sop.meaning.nothingToNote": "passed in one tap",
  "sop.meaning.notDue": "owed nothing later",
  "work.notDue": "Not due — dosed {day}",
  "sop.meaning.heldForSale": "held till sold, owed again back in fattening",
  "work.heldForSale": "Ready for sale — held",
  "sop.meaningLost":
    "“{was}” did this: {means}. Nothing on this step does now.",
  "sop.meaningLostWrite":
    "Write the new words for it, then give it to them here.",
  "sop.meaningGiveTo": "Give it to…",
  "sop.meaningGive": "Same thing, new words",
  "sop.skipReasons": "Skip reasons",
  "sop.skipHelp": "Comma separated, Bangla",
  "sop.proposalBy": "Proposed by {name}",
  "sop.col.proposer": "Proposed by",
  "sop.col.note": "Note",
  "sop.approve": "Approve and publish",
  "sop.reject": "Reject",
  "sop.rejected": "Turned down; the proposer has been told why",
  "sop.rejectWhy.title": "Turn this change down",
  "sop.rejectWhy.description":
    "Whoever proposed it is told, with what you write here.",
  "sop.rejectWhy.label": "Why not?",
  "sop.proposeWhy.title": "Send this change to the owner",
  "sop.proposeWhy.description":
    "The owner reads this beside your change before deciding.",
  "sop.proposeWhy.label": "Why should it change?",
  "sop.outOfDate": "Drafted on version {number}",
  "sop.outOfDateTitle":
    "Drafted on version {drafted}; version {number} is in force now",
  "sop.outOfDateWhy":
    "Approving it would undo what changed since. Turn it down and ask for it again on the version in force.",
  "sop.whatItChanges": "What it changes in version {number}",
  "sop.refused.proposalOutOfDate":
    "The procedure has had a new version since this change was drafted. Turn it down and ask for it again on version {version}.",
  "sop.refused.nameTaken":
    "Another procedure in force has this name, in Bangla or in English. Give this one a name of its own.",
  "sop.refused.standardAdopted":
    "The farm already has this standard procedure in force, under whatever name. Change that one, or retire it first.",
  "sop.refused.changedSinceYouBegan":
    "Version {version} was published while you were writing. Close this and start again from it, so nothing it changed is undone.",
  "sop.noProposals": "No changes waiting",
  "sop.blocker.noSteps": "Add at least one step",
  "sop.blocker.said": "{where}: {what}",
  "sop.problem.other": "this cannot be published as it is",
  "sop.problem.bangla": "write it in Bangla",
  "sop.problem.noEvidence": "say what is recorded",
  "sop.problem.rangeBackwards": "the least is more than the most",
  "sop.problem.noChoices": "write at least one thing to choose",
  "sop.problem.bodyConditionScale":
    "body condition is asked as its five scores, one to five — take it out and ask it again",
  "sop.problem.sameValue": "two choices are the same; make each one different",
  "sop.problem.farmReasonWords":
    "these words are the farm's own reason, which the farm offers itself; word this one differently",
  "sop.problem.ownReasonMeans":
    "a step's own reason may only mean unwell, not found, or nothing to note",
  "sop.problem.sameId":
    "two steps share the name “{value}”; remove one and add it again",
  "sop.problem.needsFigure": "this step records a figure, so ask for a number",
  "sop.problem.noPen": "choose the pens an animal may be moved to",
  "sop.problem.nothingToSee": "write what may be seen",
  "sop.problem.weanPen": "choose the fattening pen a weaned bull calf goes to",
  "sop.problem.doseProduct":
    "choose the medicine every animal in the pen is given",
  "sop.problem.prescriptionNames":
    "a prescription names its own medicine; choose none here",
  "sop.problem.prescriptionNeedsDose":
    "a prescription raises this work, so add a step that gives the dose",
  "sop.problem.prescriptionOnly":
    "this step gives a prescribed dose, so only a prescription may raise this work",
  "sop.problem.reportNeedsStep":
    "a notifiable disease raises this work, so add a step that records the report delivered",
  "sop.problem.notifiableOnly":
    "this step records a report, so only a notifiable disease may raise this work",
  "sop.problem.oneDose":
    "a procedure gives one dose; split the others into their own procedures",
  "sop.problem.oneDisease":
    "a procedure reports one disease; split the others into their own procedures",
  "sop.problem.lotNoCampaign":
    "a lot number belongs to a campaign, and no step here gives a medicine to the pen",
  "sop.problem.lotFirst": "ask for the lot number before the doses it numbers",
  "sop.problem.lotOnce": "ask for the campaign's lot number in one step only",
  "sop.problem.wholeFarmOnce":
    "work for the whole farm is done once, not animal by animal",
  "sop.problem.wholeFarmNoPen":
    "work for the whole farm has no pen, so it cannot write a pen's or an animal's record",
  "sop.problem.wholeFarmClock":
    "work for the whole farm comes up by the clock, not by what happens in a pen",
  "sop.problem.once": "this is done once, not animal by animal",
  "sop.problem.perAnimal": "this is done animal by animal",
  "sop.problem.shape":
    "its answers are not the ones this kind of step asks; choose what it records again",
  "sop.problem.notATime": "“{value}” is not a time of day; write it like 05:00",
  "sop.problem.notADay": "“{value}” is not a day of the week",
  "sop.problem.notAMonth": "“{value}” is not a month of the year",
  "sop.problem.notAState": "“{value}” is not a state an animal is in",
  "sop.problem.notALead":
    "“{value}” is not a lead the farm keeps before calving",
  "sop.problem.notAnEvent": "the farm does not record “{value}”",
  "sop.problem.tooFarAhead":
    "no later than {value, plural, one {# day} other {# days}} after",
  "sop.problem.needsTime":
    "write at least one time, or remove the days to raise it by hand",
  "sop.problem.whichDay": "choose the day of the week it falls on",
  "sop.problem.monthlyNotFortnightly":
    "choose monthly or every other week, not both",
  "sop.problem.wholeDays": "write whole days, from none upwards",
  "sop.problem.intervalMonths":
    "a campaign comes round in whole months, from one to twenty-four",
  "sop.problem.intervalNeedsDose":
    "a campaign comes round by each animal's last dose, and no step here gives every animal a product",
  "sop.problem.heatTimed":
    "a heat's work falls in the farm's AI window; leave the days empty",
  "sop.problem.serviceTimed":
    "a service's work falls on the farm's days to a pregnancy check; leave the days empty",
  "sop.problem.pregnancyByService":
    "a pregnancy check is raised by a service and nothing else",
  "sop.problem.grace": "write whole minutes, at most a day (1440)",
  "sop.problem.whoseService": "a service is recorded by the manager",
  "sop.problem.whoseStore": "the store is counted by the manager",
  "sop.problem.whoseMedicine": "the medicine is counted by the manager",
  "sop.problem.whoseCash": "the cash is counted by a manager or the owner",
  "sop.problem.whoseRenewal": "the registration is renewed by the owner",
  "sop.problem.whoseLicenseRenewal": "a license is renewed by the owner",
  "sop.problem.licenseNeedsStep":
    "a license coming up for renewal raises this work, and no step here renews it",
  "sop.problem.licenseOnly":
    "a step here renews a license, and only a license coming up for renewal raises that work",
  "sop.problem.oneKindOfPaper":
    "a procedure renews the registration or a license, not both",
  "sop.problem.wrongPaper":
    "a license's renewal work renews that license, and a step here renews the registration",
  "sop.problem.whoseCalving":
    "a calving is recorded by barn staff or the manager",
  "sop.problem.whosePregnancy": "a pregnancy check is the vet's",
  "sop.problem.whoseReport":
    "the report to DLS is taken by the manager or the owner",
  "sop.blocker.whole": "The procedure",
  "sop.cannotPublish": "This cannot be published yet",
  "sop.tab.procedures": "Procedures",
  "sop.tab.proposals": "Proposed changes",
  "sop.kpi.procedures": "Procedures",
  "sop.kpi.proceduresHint": "Published and in force",
  "sop.kpi.waiting": "Changes waiting",
  "sop.kpi.waitingOwner": "Waiting for you to publish or turn down",
  "sop.kpi.waitingManager": "With the owner to decide",
  "sop.kpi.byHand": "Raised by hand",
  "sop.kpi.byHandHint": "No clock or happening raises them",
  "sop.col.when": "When it comes up",
  "sop.byHand": "Raised when the farm needs it",
  "sop.checkedBy": "Signed off by: {role}",
  "sop.rowActions": "{name} — more actions",
  "sop.search": "Find a procedure by name",
  "sop.noMatch": "No procedure has that name",
  "sop.retire": "Retire",
  "sop.retired": "Retired",
  "sop.restore": "Restore",
  "sop.inForceNow": "In force",
  "sop.showing": "Which procedures",
  "sop.retireTitle": "Retire {name}?",
  "sop.retireWhy":
    "The farm stops raising its work. Work nobody has started is called off; work somebody has taken is theirs to finish. Its versions, its card and everything done under it are kept, and it can be restored.",
  "sop.retiredDone":
    "Retired — {count, plural, one {# piece of work} other {# pieces of work}} called off",
  "sop.restored": "Restored — its work is raised again the next time it is due",
  "sop.refused.retired":
    "This procedure has been retired. Restore it before changing it",
  "sop.refused.treatmentExists":
    "The farm already has a procedure a prescription raises. Retire that one first",
  "sop.refused.reportExists":
    "The farm already has a procedure a notifiable disease raises. Retire that one first",
  "card.retiredHint": "The farm no longer raises this work",
  "sop.withTheOwner": "With the owner",
  "sop.readProposal": "Read the proposed change",
  "sop.inForce": "Version {number} in force now",
  "sop.stepNumber": "Step {number}",
  "sop.removeStepNumber": "Remove step {number}",
  "sop.moveStepUp": "Move step {number} up",
  "sop.previewStep": "See how the phone shows step {number}",
  "sop.previewTitle": "Step {number} on the phone",
  "sop.previewHint":
    "What the shed will see, from the phone's own screen. Nothing you answer here is recorded.",
  "sop.previewNothingRecorded": "A preview: nothing was recorded",
  "sop.previewFromTheFarm":
    "On the phone this step also lists what the farm holds — the pen's ration, the store, the registration. The preview cannot show those lines.",
  "sop.moveStepDown": "Move step {number} down",
  "sop.removeStep": "Remove step",
  "sop.removeStepTitle": "Remove step {number}, “{words}”?",
  "sop.removeStepWhy":
    "Its words and what it asks go with it. Nothing is published until you publish.",
  "sop.setByEffect": "Set by what this step records",
  "sop.trigger.removeNumber": "Remove what raises it, number {number}",
  "sop.editor.details": "About this procedure",
  "sop.editor.detailsHint":
    "Its name and why it is done, in Bangla. English is optional.",
  "sop.editor.when": "When it comes up",
  "sop.editor.whenHint":
    "On the clock, when something the farm records happens, or both. Neither, and the manager raises it on the day.",
  "sop.editor.clock": "On the clock",
  "sop.editor.who": "Who does it and who signs it off",
  "sop.editor.whoHint":
    "The Role the work is given to, the Role that checks it, and how late it may run.",
  "sop.editor.stepsHint":
    "In the order they are done. Each step says what is recorded.",
  "sop.editor.noSteps": "No steps yet — add the first",
  "sop.editor.ready": "Ready",
  "sop.editor.blocked":
    "{count, plural, one {# thing} other {# things}} to put right",
  "sop.editor.publishHint": "Publishing makes a new version of this procedure.",
  "sop.editor.proposeHint":
    "Your change goes to the owner, who publishes it or turns it down.",
  "card.title": "SOP card",
  "card.pageHint":
    "The procedure as it goes on the shed wall, in Bangla, made from its published version. Print it on one A4 sheet.",
  "card.version": "Version {number} · {date}",
  "card.purpose": "Why",
  "card.who": "Who does it",
  "card.when": "When",
  "card.perAnimal": "Once per animal",
  "card.upTo": "up to {most}",
  "card.from": "from {least}",
  "card.gives": "Gives {product}",
  "card.choices": "Choose from: {choices}",
  "card.checker": "Checked by",
  "card.where": "Where",
  "card.eachPen": "Each pen with animals",
  "card.wholeFarm": "Once for the whole farm",
  "card.whenNeeded": "When needed",
  "card.steps": "Steps",
  "card.skippable": "May be skipped if",
  "card.madeFrom":
    "Made from the published version: the card on the wall and the work in the app are the same.",
  "training.title": "Who has been trained",
  "training.mark": "Mark as trained",
  "training.none": "Nobody has been marked yet",
  "training.on": "Version {number} · {date}",
  "training.hint":
    "Mark somebody once they have been taught from this card's version.",
  "training.who": "Who was taught",
  "training.current": "Knows the version in force",
  "training.behind": "Needs teaching version {number}",
  "changed.title": "This procedure has changed",
  "changed.versions": "Version {from} to {to}",
  "changed.onOlder": "This work is running on version {number}",
  "changed.step_added": "New step: {step}",
  "changed.step_removed": "Step removed: {step}",
  "changed.step_reworded": "Reworded: {step}",
  "changed.step_evidence": "What is recorded has changed: {step}",
  "changed.step_skip_reasons": "Skip reasons changed: {step}",
  "changed.step_per_animal": "Now once per animal: {step}",
  "changed.step_effect": "What this step records has changed: {step}",
  "changed.steps_reordered": "The order of the steps has changed",
  "changed.purpose_changed": "The purpose has changed",
  "changed.times_changed": "Times changed: {times}",
  "changed.grace_changed":
    "Grace is now {minutes, plural, one {# minute} other {# minutes}}",
  "changed.who_changed": "Now done by: {role}",
  "changed.now_whole_farm":
    "Now raised once for the whole farm, not for each pen",
  "changed.now_per_pen":
    "Now raised for each pen with animals, not once for the farm",
  "changed.checker_changed": "Now signed off by: {role}",
  "alerts.sopProposed": "{sop} — a change proposed",
  "alerts.sopRetired": "{sop} was retired — its work is no longer raised",
  "alerts.sopRestored": "{sop} was restored — its work is raised again",
  "alerts.sopPublished": "{sop} — new version {number}",
  "common.pages": "Pages",
  "common.pagerMore": "{from}–{to} of {total} and older",
  "common.pager": "{from}–{to} of {total}",
  "common.previousPage": "Previous page",
  "common.nextPage": "Next page",
  "common.view": "View",
  "common.col.actions": "Actions",
  "common.col.details": "Details",
  "form.notReady": "Not everything this needs is given yet.",
  "form.discardTitle": "Close without saving?",
  "form.discardWhy": "What you typed has not been saved yet.",
  "form.keepEditing": "Keep editing",
  "form.discard": "Close without saving",
  "common.selectPage": "Select every row on this page",
  "common.showDetails": "Show details",
  "common.hideDetails": "Hide details",
  "passwordAgain.title": "Your password, please",
  "passwordAgain.why":
    "Paying money out, approving money, opening the portal and copying an investor's data ask for it again after a quarter of an hour.",
  "passwordAgain.label": "Password",
  "passwordAgain.give": "Go on",
  "passwordAgain.wrong": "That is not your password.",
  "passwordAgain.slowed":
    "Too many wrong passwords. Wait a minute and try again.",
  "passwordAgain.notGiven": "Not done: it needs your password.",
  "common.noAnswer":
    "No answer came back, so this may or may not have been saved. What you wrote is still here. Look in the list; if it is not there, save again.",
  "common.noSignalNotSaved":
    "No signal: this was not saved. It is still here — save again when the phone has signal.",
  "common.figureRefused":
    "The farm will not take what was typed: look at each box and try again",
  "common.cannotKeepWork":
    "This phone cannot keep work, so nothing was recorded: open the app in its own browser, not a private window",
  "work.correctionKept":
    "Put right on this phone. It goes to the farm when the phone has signal.",
  "common.cancel": "Cancel",
  "papers.languageSwitch": "The paper's language",
  "common.close": "Close",
  "common.messages": "Messages",
  "nav.signOff": "To check",
  "nav.backups": "Backups",
  "explanations.show": "Show explanations",
  "explanations.why": "What this is",
  "nav.settings": "Your settings",
  "feed.subtitle":
    "What is in the store, what came in, and which ration each pen is on.",
  "feed.group.store": "Store",
  "feed.group.buying": "Buying",
  "feed.group.planning": "Planning",
  "feed.group.rations": "Rations and items",
  "feed.tab.stock": "Store",
  "feed.tab.estimate": "Monthly estimate",
  "feed.estimate.title": "Feed for a month",
  "feed.estimate.description":
    "A full month's feed at today's rate, with what the store can cover and what still needs buying or growing.",
  "feed.estimate.month": "Month to plan",
  "feed.estimate.basis": "Estimate from",
  "feed.estimate.rations": "Current rations",
  "feed.estimate.recent": "Recent feeding",
  "feed.estimate.rationsHint":
    "Today's animals and their assigned rations, held steady for the whole month. Weight-based feed uses their latest weights; growth and planned arrivals or sales are not included.",
  "feed.estimate.recentHint":
    "Average daily feed given over the last {days, plural, one {# day} other {# days}}, or since the first feeding if newer. Days with no feeding recorded count in the average. Items with no recent feeding have no estimate.",
  "feed.estimate.days":
    "{days, plural, one {# calendar day} other {# calendar days}}",
  "feed.estimate.daily": "Per day",
  "feed.estimate.required": "Needed for month",
  "feed.estimate.available": "Available now",
  "feed.estimate.toBuy": "To buy / grow",
  "feed.estimate.price": "Price per unit",
  "feed.estimate.cost": "Estimated supply cost",
  "feed.estimate.budget": "Full month's feed value",
  "feed.estimate.budgetHint": "Before subtracting available stock",
  "feed.estimate.costHint": "For the feed still needed after stock",
  "feed.estimate.itemsToBuy": "Items still needed",
  "feed.estimate.itemsHint": "Feed items the store cannot cover",
  "feed.estimate.partial": "Known amounts only · estimate incomplete",
  "feed.estimate.incomplete": "Some of the estimate is missing",
  "feed.estimate.missing":
    "{demand, plural, one {# feed item has no daily estimate} other {# feed items have no daily estimate}}; {prices, plural, one {# needed item has no price} other {# needed items have no price}}; {animals, plural, one {# animal has no assigned ration} other {# animals have no assigned ration}}. Missing amounts are excluded from the totals.",
  "feed.estimate.estimatedWeights":
    "{count, plural, one {# animal's weight is estimated} other {# animals' weights are estimated}} from the average of weighed animals in the same pen.",
  "feed.estimate.missingWeight": "Weigh the animals in the pen first",
  "feed.estimate.noRecent": "No recent feeding recorded",
  "feed.estimate.unpriced": "Not priced",
  "feed.estimate.none": "Add feed items to start a monthly estimate.",
  "feed.estimate.stockHint":
    "Available stock is today's balance, excluding expired feed. Prices are the store's average, or the farm's fodder value where no average is known. Home-grown feed is valued here; its value is not a cash payment. Future deliveries, use before a future month, and expiry during the month are not projected.",
  "feed.tab.feedIn": "Came in",
  "feed.tab.counts": "Counts",
  "feed.tab.rations": "Rations",
  "feed.tab.items": "Feed items",
  "feed.tab.sold": "Sold outside",
  "feed.tab.products": "Manure and products",
  "storeSale.sell": "Sell",
  "storeSale.hint":
    "Grass, maize, silage or organic manure beyond the farm's own need. It leaves the store, and the money goes in the books.",
  "storeSale.tabHint":
    "What was sold out of the farm's stores, the latest first.",
  "storeSale.what": "What was sold",
  "storeSale.day": "On what day",
  "storeSale.quantity": "How much ({unit})",
  "storeSale.rate": "Rate per {unit} ({currencySign})",
  "storeSale.worth": "In all ({currencySign})",
  "storeSale.notThatMuch": "The store holds {amount} {unit}",
  "storeSale.leaves": "Leaves {amount} {unit}",
  "storeSale.daysForOurOwn":
    "{days, plural, one {# day} other {# days}} of feed for our own animals",
  "storeSale.saved": "The sale is written down",
  "storeSale.nothingToSell": "There is nothing in the stores to sell.",
  "storeSale.none": "Nothing has been sold outside yet",
  "storeSale.col.quantity": "Quantity",
  "storeSale.col.worth": "Price",
  "storeSale.col.leftOwing": "Left owing",
  "storeSale.leftOwing": "Left owing {amount}",
  "storeSale.takeBackHint":
    "If it was written wrong, take it back and write it again. It goes back in the store, and its money and what was owed leave the books.",
  "nav.forecast": "Cash forecast",
  "forecast.subtitle":
    "What will come in and go out over the weeks ahead, and whether it will be enough.",
  "forecast.howFar": "How far ahead",
  "forecast.ahead": "{weeks, plural, one {# week} other {# weeks}}",
  "forecast.now": "There is now",
  "forecast.nowHint": "The farm's own, in hands and accounts",
  "forecast.lowest": "The least there will be",
  "forecast.end": "Left at the end",
  "forecast.short": "There may not be enough from {day}",
  "forecast.shortHint":
    "Open the week below to see why. Write a sale, a collection or a cost put off under “What I plan” to see what it does.",
  "forecast.weeks": "Week by week",
  "forecast.weeksHint": "Press a week to see what it is made of.",
  "forecast.leaves": "Leaves",
  "forecast.comesIn": "Comes in",
  "forecast.goesOut": "Goes out",
  "forecast.nothing": "Nothing",
  "forecast.kind.milk": "Milk",
  "forecast.kind.buyers": "Owed by buyers",
  "forecast.kind.reservations": "Reserved animals, the rest of their price",
  "forecast.kind.ventures": "Ventures paying back",
  "forecast.kind.otherIn": "Other money in",
  "forecast.kind.plannedIn": "Planned",
  "forecast.kind.feed": "Feed",
  "forecast.kind.medicine": "Medicine",
  "forecast.kind.suppliers": "Suppliers' bills",
  "forecast.kind.wages": "Wages",
  "forecast.kind.monthlyCosts": "Paid every month",
  "forecast.kind.otherOut": "Other costs",
  "forecast.kind.plannedOut": "Planned",
  "forecast.pace": "The daily pace",
  "forecast.paceHint":
    "{days, plural, one {From the last day} other {From the last # days}}; other money over as many as 90.",
  "forecast.noPace":
    "Once 14 days of money are kept, milk, feed and everyday costs are counted at their pace.",
  "forecast.aDay": "{amount} a day",
  "forecast.laterBy":
    "{days, plural, one {the rest about # day later} other {the rest about # days later}}",
  "forecast.left": "What is not counted",
  "forecast.left.overdue":
    "{amount} owed past its day: nobody knows when it comes.",
  "forecast.left.reserved": "{amount} on reservations with no day named.",
  "forecast.left.accounts": "Accounts never read once: {names}.",
  "forecast.left.cattle":
    "Cattle bought and sold, loans and large costs. Write what you know of under what you plan.",
  "forecast.planned.title": "What I plan",
  "forecast.planned.sectionHint":
    "What you know is coming and no record says yet. It writes no money; only the forecast reads it.",
  "forecast.planned.none": "Nothing yet.",
  "forecast.planned.add": "Add a plan",
  "forecast.planned.hint": "Five bulls sold before Eid, or a machine bought.",
  "forecast.planned.way": "In or out",
  "forecast.planned.name": "What",
  "forecast.planned.nameLike": "Five bulls sold",
  "forecast.planned.day": "On which day",
  "forecast.planned.save": "Save",
  "forecast.planned.saved": "Saved",
  "forecast.planned.dropped": "Taken off",
  "forecast.planned.edit": "Change {name}",
  "forecast.planned.drop": "Take {name} off",
  "forecast.planned.past": "Its day went by: not counted",
  "fertility.tab.herd": "The herd",
  "fertility.tab.calendar": "Calendar",
  "fertility.tab.semen": "Semen",
  "calendar.calving": "Calving",
  "calendar.calvingPrep": "Make ready",
  "calendar.dryOff": "Dry off",
  "calendar.pregnancyCheck": "Check",
  "calendar.returnHeat": "Watch for return",
  "calendar.firstHeat": "Watch for heat",
  "calendar.firstService": "Old enough",
  "calendar.served": "Served",
  "calendar.calved": "Calved",
  "calendar.late": "Its day went by",
  "calendar.none": "Nothing this month",
  "calendar.noneHint":
    "The days come from the heats, services and checks recorded.",
  "calendar.hint":
    "Worked out from what is recorded. “Watch for return” is from 18 days after a service to 24. A red outline is a day gone by with nothing written.",
  "semen.add": "Add semen",
  "semen.edit": "Change",
  "semen.save": "Save",
  "semen.saved": "Saved",
  "semen.sheetHint": "The number on the straw, and which bull it is.",
  "semen.code": "Straw number",
  "semen.codeHint": "Written on a service, it comes off the store by itself.",
  "semen.about": "Bull and breed (optional)",
  "semen.aboutLike": "Holstein 100%, BRAC",
  "semen.least": "Keep at least (optional)",
  "semen.leastHint": "Fewer than this reads as running low.",
  "semen.bought": "Straws in",
  "semen.lost": "Lost",
  "semen.counted": "Counted",
  "semen.howMany": "How many",
  "semen.howManyThere": "How many there are",
  "semen.day": "On which day",
  "semen.price": "Price ({currencySign}, optional)",
  "semen.priceHint":
    "Written, it goes in the books under Semen and breeding. Leave empty if free or on credit.",
  "semen.seller": "From whom",
  "semen.straws": "{count, plural, one {# straw} other {# straws}}",
  "semen.low": "Running low",
  "semen.countIt": "More given than came in: count them",
  "semen.retired": "No longer kept",
  "semen.retire": "No longer keep it",
  "semen.bringBack": "Keep it again",
  "semen.history": "Bought, lost and counted",
  "semen.notGiven": "Given to no cow yet.",
  "semen.given":
    "{count, plural, one {Given in # heat.} other {Given in # heats.}}",
  "semen.took": "Of {answered} answered, {took} took ({percent}%).",
  "semen.takeBackHint":
    "Take back an entry written wrong. The money it was paid by leaves the books too.",
  "semen.none": "No semen kept",
  "semen.noneHint":
    "For a farm with a tank of its own. Where the technician brings the straw, nothing is needed here.",
  "semen.hint":
    "What is given is read from the straw number each service names.",
  "dispatch.lately": "Handed to lately",
  "dispatch.moreHint":
    "Fat, SNF, delivery note, time, the buyer's address and phone, a note",
  "form.more": "More, if wanted",
  "write.open": "Write",
  "write.milk": "Milk handed over",
  "write.feed": "Feed came in",
  "write.money": "Money in or out",
  "write.intake": "An animal came",
  "write.sale": "An animal sold",
  "write.sighting": "Something seen of an animal",
  "sighting.whichOne": "Which animal",
  "sighting.findHer": "Type a tag number",
  "sighting.noAnimals": "No animals",
  "work.togetherCount": "{count, plural, one {# animal} other {# animals}}",
  "work.togetherOpen": "Open",
  "work.togetherClose": "Fold up",
  "write.seen": "Seen",
  "work.goOn": "Go on",
  "work.starting": "Starting…",
  "work.togetherPens": "{count, plural, one {# pen} other {# pens}}",
  "animals.milkFreeSince": "Milk fit for the tank since {date}",
  "nav.todayShort": "Today",
  "nav.theDayShort": "The day",
  "nav.signOffShort": "To check",
  "nav.farmShort": "Farm",
  "nav.moneyShort": "Money",
  "drugs.col.expiry": "Expires",
  "nav.attendance": "Attendance",
  "attendance.subtitle":
    "Who worked on which day, and what a month of it comes to.",
  "attendance.tab.day": "The day",
  "attendance.tab.month": "The month",
  "attendance.tab.people": "People",
  "attendance.present": "Present",
  "attendance.half": "Half day",
  "attendance.off": "Off",
  "attendance.absent": "Absent",
  "attendance.letter.present": "P",
  "attendance.letter.half": "H",
  "attendance.letter.off": "O",
  "attendance.letter.absent": "A",
  "attendance.notMarked": "Not marked",
  "attendance.aMonth": "{amount} a month",
  "attendance.aDay": "{amount} a day",
  "attendance.wagePaid": "Wage paid",
  "attendance.dayPays": "The day pays ({currencySign})",
  "attendance.why": "Why (optional)",
  "attendance.whyOf": "Why {name} did not come",
  "attendance.allMarked": "Everybody is marked.",
  "attendance.notSavedYet": "Not saved yet.",
  "attendance.unmarked":
    "{count, plural, one {# person not marked} other {# people not marked}}",
  "attendance.restPresent": "The rest are present",
  "attendance.save": "Save attendance",
  "attendance.saved": "Attendance saved",
  "attendance.dayBefore": "The day before",
  "attendance.dayAfter": "The day after",
  "attendance.whichDay": "Which day",
  "attendance.monthBefore": "The month before",
  "attendance.monthAfter": "The month after",
  "attendance.nobody": "Nobody on the list",
  "attendance.nobodyInMonth": "Nobody was on the list that month",
  "attendance.nobodyHint":
    "Write down once who the farm pays and what was agreed. They need no account in the app.",
  "attendance.addPeople": "Add people",
  "attendance.addPerson": "Add a person",
  "attendance.addAll": "Add them all",
  "attendance.added":
    "{count, plural, one {# person added} other {# people added}}",
  "attendance.paidLately": "Paid a wage lately and not on the list",
  "attendance.paidLatelyHint":
    "Each goes on at their last wage, by the month. Put it right after.",
  "attendance.personHint": "What they do here, and what was agreed.",
  "attendance.personSaved": "Saved",
  "attendance.saveIt": "Save",
  "attendance.edit": "Change",
  "attendance.name": "Name",
  "attendance.phone": "Phone (optional)",
  "attendance.work": "What they do (optional)",
  "attendance.workLike": "Milking, cutting grass",
  "attendance.paidBy": "Paid by",
  "attendance.byMonth": "The month",
  "attendance.byDay": "The day",
  "attendance.monthRate": "A month ({currencySign})",
  "attendance.dayRate": "A day ({currencySign})",
  "attendance.daysOff": "Days off a month that cost nothing",
  "attendance.rateFrom": "Paid from",
  "attendance.rateFromHint":
    "A month before it that is not paid yet stays at the old wage",
  "attendance.rateFromThis": "This month",
  "attendance.rateFromLast": "Last month",
  "attendance.rateFromAlways": "From the start: the old wage was written wrong",
  "attendance.daysOffHint":
    "Beyond these a day's share comes off. Left empty, nothing ever does.",
  "attendance.freeDays":
    "{count, plural, one {# day off a month} other {# days off a month}}",
  "attendance.startedOn": "Began on",
  "attendance.leftOn": "Last worked on",
  "attendance.leftHint": "When they have left",
  "attendance.left": "Left",
  "attendance.days": "{amount} d",
  "attendance.worked": "Worked",
  "attendance.notWorked": "Not worked",
  "attendance.wage": "Wage comes to",
  "attendance.drawn": "Drawn ahead",
  "attendance.toPay": "To pay",
  "attendance.toPayAtTheEnd": "To pay at the month's end",
  "attendance.cut": "{amount} taken off for days off.",
  "attendance.daysUnmarked":
    "{count, plural, one {# day not marked.} other {# days not marked.}}",
  "attendance.payAhead": "Pay something now",
  "attendance.markThem": "Mark them",
  "attendance.todayLeft":
    "{count, plural, one {# person to mark today} other {# people to mark today}}",
  "nav.crops": "Crops",
  "crops.subtitle": "What each crop cost, what it gave, and what that came to.",
  "crops.none": "No crop yet",
  "crops.noneHint":
    "One sowing on one field is a crop: winter maize 2026, say. Begin a standing grass like napier anew each year.",
  "crops.begin": "Begin a crop",
  "crops.edit": "Edit",
  "crops.saveIt": "Save",
  "crops.saved": "The crop is saved",
  "crops.sheetHint":
    "One sowing on one field, from making the ground ready to the last cut.",
  "crops.name": "Name",
  "crops.nameLike": "Winter maize 2026, say",
  "crops.field": "Which field (optional)",
  "crops.land": "How many decimals (optional)",
  "crops.landHint": "33 decimals to a bigha",
  "crops.decimals": "{count, plural, one {# decimal} other {# decimals}}",
  "crops.startedOn": "Begun",
  "crops.endedOn": "Last cut",
  "crops.endedHint": "Once it is over",
  "crops.ended": "Ended",
  "crops.since": "since {from}",
  "crops.fromTo": "{from} to {to}",
  "crops.whichCrop": "Which crop",
  "crops.noCrop": "No crop",
  "crops.col.crop": "Crop",
  "crops.cost": "Cost",
  "crops.gave": "Gave",
  "crops.gaveHint": "at our own fodder price, and what it sold for",
  "crops.result": "Profit or loss",
  "crops.perDecimal": "{amount} a decimal",
  "crops.costEach": "Cost to grow",
  "crops.each": "{amount} per {unit}",
  "crops.ourPriceIs": "our own fodder price is {amount}",
  "crops.whatItGave": "What it gave",
  "crops.whatItCost": "What it cost",
  "crops.nothingYet": "Nothing cut yet",
  "crops.noCosts": "No cost yet",
  "crops.cutSaid": "{amount} cut",
  "crops.soldSaid": "{amount} sold outside for {money}",
  "crops.takings": "Sold straight off the field",
  "crops.unpriced":
    "Some of what was cut is worth nothing yet: that feed has no fodder price of our own. Set it on the Feed page.",
  "crops.writeCost": "Write a cost",
  "crops.writeCut": "Write a cut",
  "crops.addEarlier": "Add earlier entries",
  "crops.addHint":
    "Costs, bills, cuts and sales written before and no crop's yet. Tick this crop's.",
  "crops.addThese": "Add {count}",
  "crops.added": "Added to the crop",
  "crops.showOnly": "Show",
  "crops.showAll": "All of them",
  "crops.tickAll": "Tick all {count}",
  "crops.showEvery": "Show all {count}",
  "crops.nothingToAdd": "Nothing written before to add",
  "crops.everyEntry": "Every entry",
  "crops.entriesHint":
    "Taken off, an entry stays in the books and leaves only this crop.",
  "crops.noEntries": "Nothing yet",
  "crops.letGo": "Take off",
  "crops.letGone": "Taken off the crop",
  "crops.is.spent": "Spent",
  "crops.is.taken": "Taken",
  "crops.is.bill": "Bill",
  "crops.is.owed": "Sold on credit",
  "crops.is.cut": "Cut",
  "crops.is.sale": "Sold out of the store",
  "crops.is.manure": "Put on the land",
  "farmProduct.hint":
    "What the farm makes and no animal eats: organic manure, worm compost, dried dung. How much was made, put on the land, sold, and is left.",
  "farmProduct.none": "No product yet",
  "farmProduct.add": "Add a product",
  "farmProduct.addHint":
    "If the animals eat it, add it to the feed items instead.",
  "farmProduct.addStandard": "Add the standard products",
  "farmProduct.addStandardHint":
    "Tick what the farm makes. How much there is, you count and write afterwards.",
  "farmProduct.added": "The product is added",
  "farmProduct.name": "Name",
  "farmProduct.nameLike": "Organic manure, say",
  "farmProduct.onHand": "{amount} {unit} there",
  "farmProduct.made": "Made",
  "farmProduct.used": "Put on our land",
  "farmProduct.sold": "Sold",
  "farmProduct.counted": "Counted",
  "farmProduct.howMuchMade": "How much was made ({unit})",
  "farmProduct.howMuchUsed": "How much was used ({unit})",
  "farmProduct.howMuchThere": "How much is there ({unit})",
  "farmProduct.whichHeap": "Which heap or pit (optional)",
  "farmProduct.whichField": "Which field (optional)",
  "farmProduct.save": "Save",
  "farmProduct.saved": "Written down",
  "farmProduct.takeBackHint":
    "If it was written wrong, take it back and write it again.",
  "feed.tab.leftovers": "Leftovers",
  "leftovers.summary":
    "In the last {days, plural, one {# day} other {# days}} the pens left feed worth {worth} uneaten.",
  "leftovers.hint":
    "What each pen left of each feed, and what it cost. More than {percent}% left means the ration gives more of it than they eat.",
  "leftovers.period": "Days to read",
  "leftovers.days": "{days, plural, one {# day} other {# days}}",
  "leftovers.none": "No feeding was written down in these days.",
  "leftovers.col.pen": "Pen",
  "leftovers.col.feed": "Feed",
  "leftovers.col.given": "Given",
  "leftovers.col.left": "Left over",
  "leftovers.col.worth": "What it cost",
  "leftovers.col.standing": "Standing",
  "leftovers.share": "{percent}% left",
  "leftovers.sessions":
    "Some left at {left} of {sessions, plural, one {# feeding} other {# feedings}}",
  "leftovers.unpriced": "Not priced",
  "leftovers.standing.wasting": "Given too much",
  "leftovers.standing.all_eaten": "Nothing ever left",
  "leftovers.standing.fine": "Fine",
  "leftovers.standing.too_few": "Too few feedings",
  "leftovers.why.wasting": "Give less of it in {ration}",
  "leftovers.why.wastingNoRation": "Give less of it",
  "leftovers.why.all_eaten":
    "They may want more — or nobody is writing the leftovers down",
  "feed.kpi.items": "Feed items in store",
  "feed.kpi.itemsHint": "Being fed now",
  "feed.kpi.low": "Running low",
  "feed.kpi.lowHint":
    "Below their level, short of days, or out of a feed a pen is on",
  "feed.kpi.value": "Store value",
  "feed.kpi.valueHint": "At average price",
  "feed.kpi.bought": "Bought this month",
  "feed.kpi.boughtHint": "{count, plural, one {# lot} other {# lots}}",
  "feed.itemsDescription":
    "What the farm feeds. A retired feed item stays named in the rations that fed it.",
  "feed.rationsDescription":
    "Each ration is a day's feed — each line for every animal, or for every 100 kg it weighs. Choose here which pen is on which.",
  "feed.targetDescription":
    "This session's feed for the pen you choose, worked out from the animals standing in it.",
  "feed.editRation": "Edit ration",
  "feed.inUse": "In use",
  "feed.col.status": "Status",
  "feed.items": "Feed items",
  "feed.addItem": "Add a feed",
  "feed.retire": "Retire",
  "feed.atMostADay": "No more than {kg} a day",
  "feed.retiredLine": "This feed is retired: empty its line to save the ration",
  "feed.retired": "Retired",
  "feed.restore": "Restore",
  "feed.rename": "Rename",
  "feed.renameTitle": "Rename {name}",
  "feed.renameHint":
    "Every ration, purchase and count of this feed takes the new name.",
  "feed.addStandard": "Add the standard feeds",
  "feed.addStandardHint":
    "Tick only what the farm uses: every feed on the list is counted each week. What they cost, how much is in the store and what their bags weigh stay yours to set.",
  "feed.addedStandard": "{count, plural, one {# feed} other {# feeds}} added",
  "feed.rationActions": "What to do with {name}",
  "feed.retireRationBusy":
    "Pens are fed on it — put them on another ration first",
  "feed.retiredRations": "Retired rations ({count})",
  "feed.retiredRationsHint":
    "Kept so past feedings still read by name. Bring one back to put a pen on it.",
  "feed.rationRetired": "Ration retired",
  "feed.rationRestored": "Ration restored",
  "feed.pen": "Pen",
  "feed.noRation": "This pen has no ration",
  "feed.setRation": "Save the ration",
  "feed.rationName": "Ration name",
  "feed.kgPerAnimal":
    "How much a day — for each animal, or for every 100 kg it weighs",
  "feed.basis.head": "a head",
  "feed.band": "For animals weighing",
  "feed.bandFrom": "From",
  "feed.bandTo": "Up to",
  "feed.bandHint":
    "Leave both empty for a ration that suits any weight. A bull outside the band is pointed out on the Fattening page.",
  "feed.bandWrong": "Both weights above nothing, and From below Up to",
  "feed.bandRange": "{from}–{to} kg",
  "feed.bandFromOnly": "from {from} kg",
  "feed.bandToOnly": "under {to} kg",
  "band.title": "In the wrong pen for their weight",
  "band.hint":
    "Weighed outside the band of their pen's ration. Move each to a pen whose ration suits his weight.",
  "band.outgrown": "Outgrown",
  "band.tooLight": "Too light",
  "band.inPen": "In {pen} · {ration} ({band})",
  "band.moveTag": "Move {tag}",
  "band.fitsIn": "Suits: {pens}",
  "band.noPenFits": "No pen's ration suits this weight yet",
  "band.showAll": "Show all {count}",
  "feed.expectedGain": "Expected gain, kg a day",
  "feed.expectedGainLow": "Low",
  "feed.expectedGainHigh": "High",
  "feed.expectedGainHint":
    "What a bull eating this ration should put on a day, low to high. One gaining under the low figure is listed on the Fattening page. Leave both empty for none.",
  "feed.expectedGainBoth": "Fill in both figures, or neither.",
  "feed.expectedGainRange": "{low}–{high} kg/day",
  "standards.subtitle":
    "What the app's standard figures are worked from, and the published guides to open when one is questioned.",
  "standards.usesTitle": "What the app works from",
  "standards.usesHint":
    "No Bangladeshi, BLRI, DLS or FAO guide says what a fattening ration should put on a bull. These figures are worked from the trials and feeding standards below, for a settled crossbred bull, and are yours to replace with your own in the ration editor.",
  "standards.col.ration": "Standard ration",
  "standards.col.band": "For animals weighing",
  "standards.col.gain": "Expected gain",
  "standards.col.firmness": "How firm",
  "standards.firmness.medium": "Medium",
  "standards.firmness.mediumLow": "Medium-low",
  "standards.firmness.low": "Low",
  "standards.settling": "Settling in",
  "standards.settlingDays":
    "{days, plural, one {# day} other {# days}} after a bull arrives, before his gain is judged",
  "standards.readOver": "Gain read over",
  "standards.readOverDays":
    "at least {days, plural, one {# day} other {# days}} of weigh-ins — your setting",
  "standards.deshi": "Deshi animals",
  "standards.breedShare": "A breed's own share",
  "standards.breedShareRule":
    "Where the farm has set a breed's own share from what its own bulls of it put on, that share replaces the standard figure and the deshi share for it — set on the breeds page.",
  "standards.female": "Cows and heifers",
  "standards.shareSet": "{percent}% of a ration's expected gain — your setting",
  "standards.penmates": "Behind his penmates",
  "standards.penmatesRule":
    "under {percent}% of his pen's middle gain, once {count, plural, one {# animal} other {# animals}} in it are weighed — your setting",
  "standards.ownFigures": "Your own figures",
  "standards.ownFiguresFrom":
    "shown once {count, plural, one {# animal} other {# animals}} of a kind have a gain",
  "standards.group.bangladesh": "From Bangladesh",
  "standards.group.feeding": "Feeding standards",
  "standards.group.weighing": "Weighing and settling in",
  "standards.group.breeding": "Breeding and milk",
  "standards.checked": "Every link was opened and working on {date}.",
  "standards.link": "Where these figures come from",
  "farmGains.yourFarm": "Your farm",
  "farmGains.group.cross": "crossbred bulls",
  "farmGains.group.deshi": "deshi bulls",
  "farmGains.group.unrecorded": "bulls, breed not recorded",
  "farmGains.group.female": "crossbred cows and heifers",
  "farmGains.figure": "{group} {gain} ({count})",
  "farmGains.offer":
    "Your crossbred bulls on this ration, middle half: {range} ({count})",
  "farmGains.use": "Use it",
  "farmGains.deshiShare":
    "On {ration}, your deshi bulls put on {percent}% of what your crossbred bulls did.",
  "farmGains.femaleShare":
    "On {ration}, your cows and heifers put on {percent}% of what your crossbred bulls did.",
  "gainOnRation.title": "Gaining less than they should",
  "gainOnRation.hint":
    "Over at least the last {days, plural, one {# day} other {# days}} of weigh-ins, these put on less a day than their pen's ration is written for, lost weight, or fell well behind their penmates. Look at each one: worms or liver fluke, teeth, feet, or whether he gets his share at the trough.",
  "gainOnRation.losing": "Losing weight",
  "gainOnRation.underPenmates": "Behind his penmates",
  "gainOnRation.penmates":
    "His penmates' middle, for an animal like him: {gain} ({count})",
  "gainOnRation.penmatesShort": "penmates {gain}",
  "gainOnRation.under": "Under the ration",
  "gainOnRation.within": "As the ration should",
  "gainOnRation.over": "Above the ration",
  "gainOnRation.gained":
    "{gain} over {days, plural, one {# day} other {# days}} · {from} to {to}",
  "gainOnRation.expects": "In {pen} · {ration} should give {range}",
  "gainOnRation.expectsShort": "Should give {range}",
  "gainOnRation.forDeshi": "deshi, {percent}%",
  "gainOnRation.forBreed": "its breed's own {percent}%",
  "gainOnRation.forFemale": "female, {percent}%",
  "gainOnRation.breedUnknown": "breed not recorded",
  "gainOnRation.outsideBand": "Not judged: outside this ration's weights",
  "feed.basis.weight": "per 100 kg body weight",
  "feed.basisOf": "How {item} is counted",
  "feed.chart.title": "Standard ration chart",
  "feed.chart.hint":
    "Rations worked out from published standards. Pick one to write from, or put it in the form and change it to suit the farm.",
  "feed.chart.pick": "Ration to look at",
  "feed.chart.bulls": "Fattening bulls, by weight",
  "feed.chart.others": "Calves, cows and others",
  "feed.chart.weight": "Worked out for an animal of",
  "feed.chart.concentrate": "How the concentrate is given",
  "feed.chart.byFeeds": "Each feed",
  "feed.chart.byMix": "On the mix",
  "feed.chart.mixHint":
    "The maize, bran and cakes as one line of {mix}. The mix has salt and minerals in it; only what the lightest bull gets too little of from the mix is a line of its own.",
  "feed.chart.grass": "How much grass there is",
  "feed.chart.grassFull": "All of it",
  "feed.chart.grassHalf": "Half",
  "feed.chart.grassSilage": "None — on silage",
  "feed.chart.grassNone": "None — on straw",
  "feed.chart.grassHalfHint":
    "Half the grass, and straw for the rest. If it lasts more than a month, give vitamin A as the vet advises.",
  "feed.chart.grassSilageHint":
    "Maize silage for the grass, as much dry matter as the grass held.",
  "feed.chart.grassNoneHint":
    "Urea-molasses straw and plain straw for the grass, and a tenth more concentrate. Change over 5–7 days, keep water always there, and if it lasts more than a month give vitamin A as the vet advises.",
  "feed.chart.ureaWarning":
    "Urea is poison given wrong: never to a calf under six months, never dry or in water. Start small for the first 7–10 days. If an animal trembles, froths or bloats, stop and call the vet.",
  "feed.chart.noUreaYet":
    "No urea for a bull just bought in, only straw. Give some green grass or silage if you can.",
  "feed.chart.feed": "Feed",
  "feed.chart.inRation": "In the ration",
  "feed.chart.aDay": "A day, one animal",
  "feed.chart.byHead": "{amount} {unit} a head",
  "feed.chart.kg": "{amount} {unit}",
  "feed.chart.total": "About {kg} kg a day in all for an animal of {weight} kg",
  "feed.chart.notHad": "Not on the farm's feed list",
  "feed.chart.notInKilos":
    "The farm does not count this in kilos: write it in the form yourself",
  "feed.chart.missing":
    "{count, plural, one {# feed is} other {# feeds are}} not on the farm's feed list and will be left out of the form. Add them to the list to have them put in.",
  "feed.chart.caution":
    "A starting point: check it against your own feed, what the animals leave and the vet.",
  "feed.chart.use": "Put it in the form",
  "feed.chart.replaces": "Replaces the amounts already typed below.",
  "feed.chart.used":
    "Put in the form. Change it below to suit the farm, then save.",
  "feed.perHundred": "{amount} {unit} per 100 kg",
  "feed.workingByWeight":
    "{perHundred} {unit} per 100 kg × {weight} kg ÷ {sessions} a day",
  "feed.herdWeight": "The pen weighs {weight} kg — {weighed} weighed",
  "feed.herdUnweighed": "{unweighed} not weighed, counted at the average",
  "feed.herdOldest":
    "oldest weight {days, plural, one {# day} other {# days}} old",
  "feed.weighFirst": "Weigh the pen first",
  "work.typeWhatWentOut":
    "Nobody in this pen has been weighed, so this has no target — type what you gave.",
  "feed.rations": "Rations",
  "feed.newRation": "New ration",
  "rationSpells.title": "{pen} — the rations it was on",
  "rationSpells.hint":
    "Which ration, from which day to which. What animals gain on a ration is counted from these days.",
  "rationSpells.none": "No ration has been written for this pen",
  "rationSpells.running": "On it now",
  "rationSpells.col.ration": "Ration",
  "rationSpells.col.from": "From",
  "rationSpells.col.until": "To",
  "rationSpells.col.days": "How long",
  "rationSpells.untilHint":
    "With no last day, it ran until the next ration began, or runs still where none did.",
  "rationSpells.add": "Add an earlier ration",
  "rationSpells.addHint": "A ration this pen was on and nobody wrote down.",
  "rationSpells.added": "Ration added",
  "rationSpells.correct": "Correct",
  "rationSpells.correctHint":
    "The days of the ration beside it move too, so none are left between.",
  "rationSpells.remove": "Delete",
  "rationSpells.removed": "The ration was taken out",
  "rationSpells.removeGoesOn":
    "For one this pen was never on. The ration before it, {ration}, is then said to have gone on.",
  "rationSpells.removeLeavesNone":
    "For one this pen was never on. Those days are then left with no ration.",
  "rationSpells.putOn": "The pen is on it",
  "rationSpells.putOnHint":
    "Give the day it was changed, where that was earlier. The ration before it ends the day before.",
  "feed.assign": "Put this pen on it",
  "feed.assigned": "This pen is on it",
  "feed.english": "English (optional)",
  "feed.unit": "Unit",
  "feed.bagSize": "Bag size",
  "feed.bagOf": "{kg} kg bags",
  "feed.setBagSize": "Bag size",
  "feed.bagSizeHint":
    "What one of its bags weighs, so an arrival can be written in bags. Leave it blank if it is not bought by the bag.",
  "feed.itemActions": "What to do with {name}",
  "feed.version": "Version {number}",
  "feed.pensOn": "On {count, plural, one {# pen} other {# pens}}",
  "feed.target": "This session's target",
  "feed.working":
    "{headcount, plural, one {# animal} other {# animals}} × {perAnimal} {unit} ÷ {sessions} a day",
  "feed.noItems": "Add a feed item first",
  "stock.recordArrival": "Record feed in",
  "stock.arrivalSourceHint": "Is this delivery for an existing purchase order?",
  "stock.againstOrder": "Against an existing order",
  "stock.againstOrderHint":
    "Choose the order to update its delivered quantity, cost and remaining balance.",
  "stock.directArrival": "Direct purchase / own harvest",
  "stock.directArrivalHint":
    "This records feed in without reducing any purchase order's remaining quantity. If an order already exists, receive against that order instead.",
  "bill.choose": "Several feeds on one bill",
  "bill.chooseHint":
    "When several feeds come from one supplier at once, write the supplier, the bill and the payment once, then add the feeds one after another.",
  "bill.title": "Several feeds on one bill",
  "bill.description":
    "Write the supplier, the day, the bill and how it was paid once. Add as many feeds below as came. One save writes them all.",
  "bill.lines": "What came on this bill",
  "bill.lineNumber": "Feed {number}",
  "bill.removeLine": "Take this feed off",
  "bill.addLine": "Add another feed",
  "bill.more": "Lot number, last day, farm scale",
  "bill.total":
    "Bill total {amount} · {count, plural, one {# feed} other {# feeds}}",
  "bill.save": "Record all the feed",
  "bill.recorded":
    "{count, plural, one {# feed recorded} other {# feeds recorded}}",
  "stock.chooseOrder": "Choose the purchase order",
  "stock.chooseOrderHint":
    "Only placed orders with feed still to arrive are offered. Check the supplier, reference and remaining quantity.",
  "stock.searchOrders": "Search feed, supplier or order reference…",
  "stock.noReceivableOrders":
    "No placed orders have feed still to arrive for this selection. Open feed orders to record the order, or choose direct purchase / own harvest.",
  "stock.useOrder": "Enter delivery against this order",
  "stock.changeArrivalSource": "Choose a different arrival source",
  "stock.linkedOrder": "This delivery updates order {reference} · {supplier}",
  "stock.sheetDescription":
    "Record purchased feed or a harvest. Keep payments and any unpaid supplier balance separately.",
  "stock.status.low": "Running low",
  "stock.status.out": "Nothing left",
  "stock.status.ok": "Enough",
  "stock.status.unwatched": "No level set",
  "stock.col.status": "Status",
  "stock.col.value": "Value",
  "stock.col.lowAt": "Running-low level",
  "stock.rowActions": "{name} — more actions",
  "stock.setFodderPrice": "What it is worth home-grown",
  "stock.fodderPriceSaved": "What home-grown fodder is worth is saved",
  "stock.fodderPriceHint":
    "What a unit of this is worth when the farm grows it itself — roughly what buying it would cost. Every cut from here on comes into the store at it, so the animals that eat it are charged for it. Blank for anything the farm does not grow.",
  "stock.perUnit": "{currencySign} per {unit}",
  "stock.setLevel": "Set running-low level",
  "stock.levelHint":
    "The manager and the owner are told when the store falls below this. Leave it blank to not be told.",
  "stock.levelSaved": "Level saved",
  "stock.allItems": "All feed items",
  "stock.filterItem": "Filter by feed item",
  "stock.noPriceYet": "No price yet",
  "stock.harvestUnpriced":
    "What this home-grown fodder is worth is not set yet. The cut is kept, and priced when the owner sets it",
  "stock.noArrivals": "Nothing has come in yet",
  "stock.noCounts": "No counts yet",
  "stock.noStock": "Nothing in the store — add a feed item first",
  "stock.adjustment": "expected {expected}, counted {counted}",
  "stock.averagePrice": "{currencySign}{amount} per {unit}",
  "stock.weighed": "Weighed on the farm's scale",
  "stock.weighedHint":
    "Optional. Weigh the lot as it comes: the scale is what goes into the store, and the slip is kept beside it.",
  "stock.scaleShort":
    "The slip says {slip} kg, the scale {weighed} kg — {short} kg short ({percent}%)",
  "stock.scaleOver":
    "The slip says {slip} kg, the scale {weighed} kg — {over} kg over",
  "stock.scaleSame": "The scale agrees with the slip",
  "stock.slipSaid": "slip said {slip} kg",
  "stock.shortOnScale": "{kg} kg short",
  "stock.overOnScale": "{kg} kg over",
  "scale.title": "Short on the scale, last 90 days",
  "scale.hint":
    "From the lots weighed as they came: each seller's slips against the farm's scale. A lot nobody weighed claims nothing.",
  "scale.none":
    "No lot has been weighed in the last 90 days. Weigh one as it comes to see how short each seller runs.",
  "scale.lots": "{count, plural, one {# lot weighed} other {# lots weighed}}",
  "scale.slipAndScale": "slips {slip} kg · scale {weighed} kg",
  "stock.lastBought": "Last bought at {currencySign}{amount} per {unit}, {day}",
  "stock.dearer": "{percent}% dearer than last time",
  "stock.cheaper": "{percent}% cheaper than last time",
  "stock.sameAsLast": "the same as last time",
  "stock.kind": "How it came",
  "stock.purchase": "Bought",
  "stock.harvest": "From our own fields",
  "stock.made": "Made on the farm",
  "stock.madeFrom": "Made from {inputs}",
  "feed.tab.made": "Made on the farm",
  "making.make": "Make feed",
  "making.title": "Make feed on the farm",
  "making.hint":
    "What goes in leaves the store; what it makes comes in, worth what went in. A transfer inside the store — no money moves.",
  "making.output": "What it makes",
  "making.madeOn": "Mixed or packed on",
  "making.madeTime": "At what time",
  "making.needsTime": "Say at what time it was mixed or packed.",
  "making.inputs": "What goes in",
  "making.addInput": "Add a feed",
  "making.removeInput": "Remove",
  "making.inputFeed": "Feed",
  "making.chooseFeed": "Choose a feed",
  "making.onHand": "{amount} {unit} in the store",
  "making.how": "When it comes into the store",
  "making.howNow": "Mixed now — in the store today",
  "making.howLater": "Silage — comes out of the pit later",
  "making.cameOutAmount": "How much it made ({unit})",
  "making.readyOn": "Ready to open about",
  "making.note": "Which pit or bags",
  "mix.title": "Standard mixes",
  "mix.hint":
    "Pick a mix and type how many kilos you will make: each feed's share is worked out and put in the form.",
  "mix.which": "Mix",
  "mix.liters": "{liters} L (about {kg} kg) · {part}%",
  "mix.umsCaution":
    "For when there is no grass. Chop the straw, dissolve the urea and molasses in a little water and work it evenly through the straw. Make only what 2–3 days will eat.",
  "mix.total": "Kilos of mix to make",
  "mix.least": "At least {kg} kg, so the salt can be weighed",
  "mix.part": "{part}%",
  "mix.kg": "{kg} kg · {part}%",
  "mix.makes": "Makes: {feed}",
  "mix.makesNotHad":
    "The mix is not on the feed list. Add it with the button below, or choose what you are making in the form.",
  "mix.makesNotKilos":
    "The farm does not count the mix in kilos: choose what you are making in the form.",
  "mix.caution":
    "About 16–17% protein. Rice polish must be fresh, and make no more than a week's worth. Baking soda only, no more than 1%, never washing soda. Check it against your own feed and the vet.",
  "mix.finishingCaution":
    "For a bull's last month or two before sale, past 350 kg. About 15% protein, and more energy from the extra maize. Change over from the other mix little by little over 5–7 days. Rice polish must be fresh, make no more than a week's worth, and baking soda only.",
  "mix.addMissing":
    "{count, plural, one {Add the # feed not on the list} other {Add the # feeds not on the list}}",
  "mix.used": "Put in the form. Check it below, then save.",
  "making.likeLastTime":
    "Filled in as it was made last time — change what differs.",
  "making.needsOutput": "Say what it makes.",
  "making.needsInputs": "Say how much of each feed went in.",
  "making.needsAmount": "Say how much it made.",
  "making.saved": "Feed made",
  "making.empty": "Nothing made on the farm yet",
  "making.emptyHint":
    "A home-mixed concentrate or silage: what goes in leaves the store, and what it makes comes in at what went in.",
  "making.col.madeOn": "Made",
  "making.col.item": "Made feed",
  "making.col.inputs": "What went in",
  "making.col.out": "Came out",
  "making.col.worth": "Worth",
  "making.inThePit": "In the pit",
  "making.readyAbout": "Ready about {day}",
  "making.cameOut": "It came out",
  "making.cameOutTitle": "Silage opened: how much came out",
  "making.cameOutHint":
    "What came out comes into the store on the day it was opened, priced at what went into the pit over what came out.",
  "making.cameOutOn": "Opened on, and at what time",
  "making.cameOutSaved": "In the store",
  "making.lost": "{amount} {unit} less than went in ({percent}%)",
  "making.unpriced": "No price yet: something that went in has none",
  "making.correct": "Correct this making",
  "making.inputAmount": "{feed} ({unit})",
  "refusal.notEnoughInTheStore":
    "The store could not spare that much, then or since: {feeds} at most. Check what went in.",
  "refusal.madeFromItself": "A feed cannot be made from itself.",
  "refusal.inputTwice": "Each feed goes in once.",
  "refusal.makingAlreadyOut":
    "It has already come out. Correct what came out instead.",
  "refusal.outBeforeItWasMade": "It cannot come out before it was made.",
  "refusal.makingOutputUsed":
    "Some of what it made has already been fed or made into other feed, so it cannot be voided, nor come out after that. Put the amount right instead.",
  "refusal.makingNotOutYet": "Nothing has come out of it yet.",
  "refusal.readyDayIsForAPit":
    "Only silage still in the pit has a day it should be ready.",
  "refusal.readyBeforeItWasMade": "Silage is ready after it is packed.",
  "refusal.madeFeedIsItsMaking":
    "Made feed is corrected on the making that made it.",
  "refusal.madeInTheFuture":
    "Feed cannot be made on a day that has not come yet.",
  "refusal.outInTheFuture":
    "A pit cannot be opened on a day that has not come yet.",
  "stock.howMuch": "How much",
  "stock.quantity": "How much ({unit})",
  "stock.maunds": "about {maunds, plural, one {# maund} other {# maunds}}",
  "stock.boughtAs": "bought as {count} {pack}",
  "stock.comesTo": "{quantity} {unit} in all",
  "stock.countedIn": "Counted in",
  "stock.bagHolds": "One bag holds {kg} kg",
  "stock.price": "What it cost in all ({currencySign})",
  "carriage.toggle": "Lorry fare or unloading paid to someone else",
  "carriage.toggleHint":
    "Not added to the seller's bill, but counted in what a kilo of the feed cost.",
  "carriage.amount": "Carriage ({currencySign})",
  "carriage.note": "What for",
  "carriage.notePlaceholder": "Lorry fare, unloading",
  "carriage.paidTo": "Paid to",
  "carriage.paidOn": "Paid on",
  "carriage.title": "Record what bringing feed cost",
  "carriage.description":
    "Pick the feed one lorry brought. The cost is shared by how much of each came, and counted in what a kilo of it cost.",
  "carriage.lots": "What this lorry brought",
  "carriage.noLots": "No feed bought came in on this day",
  "carriage.shareIs": "{amount} of it",
  "carriage.recorded": "Carriage recorded",
  "carriage.save": "Record carriage",
  "carriage.add": "Add carriage",
  "carriage.line": "Carriage {amount} · {person}",
  "carriage.shared":
    "{amount} in all, shared over {count, plural, one {# lot} other {# lots}}",
  "carriage.landed": "With carriage, {currencySign}{amount} per {unit}",
  "carriage.correct": "Put the carriage right",
  "refusal.carriageOnlyForPurchases":
    "Only feed bought carries a carriage cost",
  "refusal.carriageLots": "Pick what the lorry brought, two hundred at most",
  "refusal.paidInTheFuture": "Money cannot be paid on a day that has not come",
  "stock.seller": "Bought from",
  "stock.receivedOn": "The day it came in",
  "stock.record": "Record it coming in",
  "stock.received": "Recorded",
  "stock.col.item": "Feed item",
  "stock.col.onHand": "On hand",
  "stock.col.daysLeft": "Days left",
  "stock.daysLeft": "{days, plural, one {# day} other {# days}}",
  "stock.daysLeftLine":
    "{days, plural, one {# day} other {# days}} left at {perDay} {unit} a day",
  "home.lowStockDays":
    "{feed}: {onHand} {unit} left — {days, plural, one {# day} other {# days}} at the rate it is fed",
  "stock.col.averagePrice": "Average price",
  "stock.col.expected": "Expected",
  "stock.col.counted": "Counted",
  "stock.col.countedBy": "Counted by",
  "stock.col.quantity": "How much",
  "refusal.purchaseNeedsPriceAndSeller":
    "A purchase needs what it cost and who sold it",
  "refusal.harvestHasNoPrice": "A harvest from our own fields has no price",
  "refusal.receivedInTheFuture":
    "Feed cannot come in on a day that has not come yet",
  "refusal.ventureWrongState":
    "The venture is not where it would have to be for that",
  "refusal.venturePastDecideBy": "Its decide-by day has passed",
  "refusal.ventureNotShown": "It is not shown in the portal",
  "refusal.unitsBeyondAsked": "More units than they asked for",
  "refusal.unitsBeyondPromisable": "More units than are left to promise",
  "refusal.requestAlreadyAnswered": "This request has been answered already",
  "refusal.requestNotLive": "This request is no longer waiting",
  "refusal.requestNotTheirs":
    "This request is another investor's, or on another venture",
  "refusal.noSuchRequest": "There is no such request",
  "refusal.ventureUnderFloor":
    "The venture holds less than the floor it was opened on",
  "refusal.ventureHasSignatures":
    "Somebody has signed for this venture, so its terms are fixed",
  "refusal.ventureOfferWaiting":
    "An agreement is out to an investor on these terms: withdraw it first",
  "refusal.signedUnderFloor":
    "The units signed for come to less than the floor it was opened on",
  "refusal.ventureFloorOverTarget":
    "The floor cannot be more than the capital the venture is after",
  "refusal.ventureFloorOverUnits":
    "The floor is more than the units can ever raise: lower it, or add units",
  "refusal.ventureNoMonthToPayIn":
    "No 10th falls between the month after the decision date and the sale window: move a date, or have it paid before buying",
  "refusal.ventureNothingToPayMonthly":
    "The cattle budget is all the capital, so nothing is left to pay by the month",
  "refusal.ventureBudgetOverCapital":
    "The cattle budget cannot be more than the capital it comes from",
  "refusal.ventureUnitsGone": "The venture has fewer units left than that",
  "refusal.investorCapReached":
    "The farm already has as many investors as it may have at a time",
  "refusal.investorExists":
    "An investor of this name is written down already, on that same phone number",
  "refusal.organizationNamesNoNominee":
    "An organization names no nominee: its share is its own",
  "refusal.investorIsAPerson": "Only an organization has a signatory to change",
  "refusal.investorKindFixed":
    "A person stays a person and an organization an organization. Retire this one and write them down again.",
  "refusal.investorAlreadySigned":
    "This investor has signed for this venture already",
  "refusal.expiredWhenBought": "That lot had expired before it came in",
  "refusal.noFarmLossToCover":
    "This venture made no loss for the farm to carry",
  "refusal.investorRetired":
    "This investor is retired; restore them from the Investors page first",
  "refusal.rationInUse":
    "Pens are still fed on this ration. Put them on another ration first.",
  "refusal.penOnAnotherRation":
    "The pen was on another ration then. Put that one's days right first.",
  "refusal.penPutOnRationSince":
    "The pen's ration was changed after that day. Put its day right in the list below.",
  "refusal.rationSpellEndsBeforeItBegins":
    "The last day cannot be before the first.",
  "refusal.rationSpellNotYet": "That day has not come yet.",
  "refusal.rationSpellBesideLeftNoDays":
    "That leaves the ration beside it no days. If the pen was never on it, delete it first.",
  "refusal.rationRetired":
    "That ration is retired. Restore it to put a pen on it.",
  "refusal.investorStillIn":
    "Their money is in a venture still running; they can be retired once it settles or is called off",
  "refusal.capitalMustBeByBank":
    "A venture takes money by bank only — a transfer, a check or a deposit slip",
  "refusal.agreementHasNoPaper":
    "The photo of the stamped agreement has to be on file before its money is",
  "refusal.capitalNotSentBack":
    "Every {currencyOne} the venture took needs a refund with its own reference",
  "refusal.neverTheAnimals":
    "Wages, shed rent, utilities, repairs, shed hygiene, equipment, money coming in, and money outside the results (the owner's own, a loan and its principal, a machine or building) are never charged to the animals",
  "refusal.neverMonthly":
    "Only money going out that no record books, and that is a cost, may be marked as paid every month: not the owner's drawings, a loan's principal or a machine",
  "refusal.wagesWatchedByPerson":
    "A wage is looked for by the person paid, not by the category",
  "refusal.rationNotSaved":
    "This ration cannot be saved as written: check each amount, its weights and its expected gain",
  "refusal.feedRetired": "{feed} is retired: take it out, or restore it first",
  "refusal.bagSizeUnknown":
    "Say what one of its bags weighs first, on the Feed items tab",
  "refusal.bundlesByTheHead":
    "{feed} is counted in bundles, so it goes by the head, not by body weight",
  "refusal.packNeedsKg": "Only feed weighed in kilos comes in bags or maunds",
  "nav.feed": "Feed",
  "nav.standards": "Standards and sources",
  "nav.milk": "Milk",
  "dispatch.subtitle":
    "The day's tank beside what went out of the gate, and the records a processor or BFSA asks for.",
  "dispatch.intoTank": "Into the tank",
  "dispatch.handedOver": "Handed over",
  "dispatch.noneThatDay": "No milk handed over that day",
  "dispatch.day": "Day",
  "dispatch.liters": "liters",
  "dispatch.whenLeft": "When it left",
  "dispatch.when": "When it left (empty: now)",
  "dispatch.litersField": "Liters",
  "dispatch.buyer": "Buyer",
  "dispatch.buyerAddress": "Buyer's address",
  "dispatch.buyerPhone": "Buyer's phone",
  "dispatch.deliveryNote": "Delivery note number",
  "dispatch.price": "Price per liter ({currencySign})",
  "dispatch.fat": "Fat %",
  "dispatch.snf": "SNF %",
  "dispatch.note": "Note",
  "dispatch.save": "Record it",
  "dispatch.recorded": "Recorded",
  "dispatch.reports": "Records",
  "dispatch.from": "From",
  "dispatch.to": "To",
  "dispatch.recordPaper": "Dispatch record",
  "dispatch.recordHint":
    "Every dispatch with the buyer's name and address and the delivery note: what a processor or BFSA asks for.",
  "dispatch.production": "Milk production",
  "dispatch.productionHint":
    "Liters by day, session, pen and destination, with milk poured away under a withdrawal shown apart, for your own spreadsheet.",
  "dispatch.recordAction": "Record milk handed over",
  "dispatch.sheetDescription":
    "Milk from the tank handed to a buyer. Its price goes to the money book.",
  "dispatch.filledFrom": "Filled in from {name}'s last milk.",
  "dispatch.filledFromOnCredit":
    "Filled in from {name}'s last milk. He takes his milk on credit, so all of it is on credit until somebody says otherwise.",
  "dispatch.worth":
    "{liters, plural, one {# liter} other {# liters}} × {currencySign}{price} = {currencySign}{amount}",
  "dispatch.dayBefore": "Day before",
  "dispatch.dayAfter": "Day after",
  "dispatch.tab.mismatches": "Tank mismatches",
  "dispatch.kpi.handedOverHint":
    "{count, plural, one {# dispatch} other {# dispatches}} · {currencySign}{amount}",
  "dispatch.kpi.mismatchesHint": "Waiting for you to look",
  "dispatch.reportsHint": "Choose the dates; each record below covers them.",
  "dispatch.priceToFollow": "Price to follow",
  "dispatch.priceToFollowHint":
    "A collection center that tests fat and SNF and pays by its own statement: no price now and nothing paid. The buyer's statement sets it.",
  "dispatch.priceToFollowShort": "Price to follow",
  "dispatch.byStatement": "by statement",
  "dispatch.priceOrToFollow":
    "Price per liter ({currencySign}) — empty: price to follow",
  "dispatch.kpi.priceToFollowHint": "{liters} L price to follow",
  "statement.tab": "Buyer statements",
  "statement.title": "Buyer statements",
  "statement.listHint":
    "Each buyer's statement beside the milk the farm sent him in its days: his liters against ours, his amount, and the milk it priced.",
  "statement.none": "No buyer statement recorded yet",
  "statement.record": "Record a buyer's statement",
  "statement.sheetDescription":
    "The buyer's own statement for some days: his liters and what he pays. It prices the milk sent him in those days with its price to follow, and that becomes what he owes.",
  "statement.save": "Record the statement",
  "statement.recorded": "Statement recorded — the milk it covers is priced",
  "statement.pickBuyer": "Choose the buyer",
  "statement.fromDay": "First day it covers",
  "statement.toDay": "Last day it covers",
  "statement.statedOn": "Date on the statement",
  "statement.payBy": "He pays by (empty: the farm's days for credit)",
  "statement.liters": "His liters",
  "statement.amount": "His amount ({currencySign})",
  "statement.number": "Statement number",
  "statement.rate": "His rate per liter ({currencySign})",
  "statement.photo": "Photo of the statement",
  "statement.seePhoto": "See the photo",
  "statement.hidePhoto": "Hide the photo",
  "statement.farmSent":
    "The farm sent him {liters} L in these days; {count, plural, one {# dispatch has} other {# dispatches have}} the price to follow.",
  "statement.difference": "His count less ours: {liters} L ({percent}%)",
  "statement.differenceNoPercent": "His count less ours: {liters} L",
  "statement.pricedAtGate":
    "{liters} L was priced at the gate: {currencySign}{amount}, left as it is.",
  "statement.willPrice":
    "It prices {liters} L with the price to follow at {currencySign}{amount}, spread by liters.",
  "statement.amountBeside":
    "None of it was to follow: his amount less what the farm priced is {amount}.",
  "statement.theirLiters": "His {liters} L",
  "statement.ourLiters": "ours {liters} L",
  "statement.amountLabel": "His amount",
  "statement.rateSaid": "{currencySign}{rate} a liter by his rate",
  "statement.priced":
    "Priced {count, plural, one {# dispatch} other {# dispatches}}: {currencySign}{amount} owed",
  "statement.void": "Void it",
  "statement.voidTitle": "Void {name}'s statement",
  "statement.voidHint":
    "A wrong statement. The milk it priced goes back to its price to follow, owing nothing, for the right one to price.",
  "statement.voided": "Voided — its milk is back to price to follow",
  "statement.voidedBadge": "Voided",
  "statement.voidedWhy": "Voided: {reason}",
  "statement.waiting": "Milk with its price to follow",
  "statement.waitingHint":
    "Sent and waiting for its buyer's statement. Late ten days after the end of his statement period it falls in — the calendar month until he has sent one.",
  "statement.noneWaiting": "No milk is waiting for its price",
  "statement.waitingLine":
    "{count, plural, one {# dispatch} other {# dispatches}} · {liters} L",
  "statement.since": "since {day}",
  "statement.late": "{liters} L late",
  "statement.attention": "A buyer's statement is late",
  "statement.attentionHint":
    "{count, plural, one {# buyer has} other {# buyers have}} milk sent with the price to follow and no statement past its time: {liters} L in all.",
  "statement.seeWaiting": "See the milk",
  "statement.missing.buyer": "Choose the buyer.",
  "statement.missing.days": "Give its first and last day, in order.",
  "statement.missing.statedOn":
    "Give the statement's date: on or after its last day.",
  "statement.missing.payBy": "He cannot pay by a day before the statement.",
  "statement.missing.liters": "Give his liters.",
  "statement.missing.amount": "Give his amount.",
  "refusal.statementOverlaps":
    "A statement of his for some of these days is recorded already",
  "refusal.statementBelowPriced":
    "His amount is no more than the milk already priced at the gate: put those prices right first",
  "refusal.statementCoversIt":
    "His statement for those days is recorded: give this milk its price, or the owner voids the statement first",
  "refusal.statementNumberTaken":
    "A statement of his with that number is recorded already",
  "refusal.statementPaidOn":
    "His payments, or a write-off, stand on the milk it priced: put those right first",
  "refusal.statementVoided": "That statement is voided already",
  "refusal.statementDays":
    "Its days are not in order: first, last, its date — none after today — then the day he pays by",
  "refusal.pricedByStatement":
    "Its buyer's statement priced it: the owner voids the statement first",
  "refusal.priceToFollowPaysAtGate":
    "He pays for his milk at the gate: give it its price, or send it on credit",
  "statement.amountBesideRecorded":
    "His amount less everything the farm priced in its days: {amount}",
  "refusal.priceToFollowPaid":
    "Nothing is paid at the gate for milk whose price is to follow",
  "refusal.dispatchedInTheFuture": "Milk cannot have left later than now",
  "refusal.periodTooLong":
    "One report covers two years at most: the longest year the farm can have",
  "nav.ventures": "Ventures",
  "nav.guides": "Guides",
  "guides.subtitle":
    "How to do the farm's work with the app, step by step. Go straight to the part you need.",
  "guides.read": "Read the guide",
  "nav.ventureGuide": "Running a venture",
  "nav.money": "Income and expenses",
  "money.subtitle":
    "Every {currencyOne} in and out, as the farm's own records made it — and what waits for the owner's approval.",
  "money.period": "Period",
  "money.months": "Months",
  "money.thisMonth": "This month",
  "money.lastMonth": "Last month",
  "money.waitingBefore":
    "Money from before this period still waits for your approval",
  "money.thisFinancialYear": "This financial year",
  "money.lastFinancialYear": "Last financial year",
  "money.totalIn": "Money in",
  "money.totalOut": "Money out",
  "money.net": "In less out",
  "money.awaitingCount": "Awaiting approval",
  "money.group.book": "Book",
  "money.group.owed": "Owed",
  "money.group.reports": "Reports",
  "money.register": "Money book",
  "money.col.date": "Date",
  "money.col.what": "What",
  "money.col.with": "With",
  "money.col.status": "Status",
  "money.col.amount": "Amount",
  "money.approved": "Approved",
  "money.allCategories": "All categories",
  "money.anyStatus": "Any status",
  "money.anyWayPaid": "Paid any way",
  "money.handoversOnCash":
    "Money handed into or out of this account is on the Cash in hand tab, not here: count it too before reading this against the statement.",
  "money.clearFilters": "Clear filters",
  "money.whose": "Whose money",
  "money.whose.farm": "The farm's own money",
  "money.whose.all": "All together — farm and ventures",
  "money.ofVenture": "{venture}'s money, this period",
  "money.ofFarmAmongAll": "The farm's own only — the ventures' apart below",
  "money.venturesApart": "Ventures' money, this period",
  "money.ventureInOut": "in {in} · out {out}",
  "money.venturesApartHint":
    "A venture's money is its investors' — it is never added to the farm's own. In the list, a venture's rows carry its name.",
  "glance.tab": "At a glance",
  "glance.farms": "The farm's own money, now",
  "glance.farmsHint":
    "In hand and in the farm's bank and bKash accounts — the ventures' money left out.",
  "glance.ventures": "The ventures' money, now",
  "glance.venturesHint":
    "What each running venture's account should hold, and what it owes the farm. Its name opens its money book.",
  "glance.noVentures": "No venture is running now",
  "glance.farmGivesBack": "The farm gives back",
  "glance.advanceHeld":
    "The farm holds {amount} of its advance — taken off what it owes",
  "glance.inItsAccount": "Should hold",
  "glance.owesTheFarm": "Owes the farm",
  "glance.takeBack": "Take back {amount} for {month}",
  "glance.neverAdded":
    "The farm's money and a venture's are never added together — a venture's money is its investors'.",
  "money.prepaidUsedNoMove":
    "No money moved — this month's repayment was met from the advance the farm held",
  "money.ofPeriod":
    "The farm's own, this period — in hand, at the bank and on bKash",
  "money.ofAVenture": "A venture's money, this period",
  "money.ofNarrowed": "Only what is filtered",
  "money.search": "Search a name, tag, amount or note",
  "byHand.hint": "For money no other record makes: wages, dung sold, repairs.",
  "money.partialTotals": "These totals cover only the entries shown",
  "money.partialHint":
    "The period has more entries than one page. Narrow the period, or use the accountant's report for complete totals.",
  "money.shownOnly": "Entries shown only",
  "farmAccounts.title": "Farm accounts",
  "farmAccounts.why":
    "The farm's own mobile money numbers and bank accounts. Once one of a kind is listed, money by it names which one it went into or came out of, with its transaction ID.",
  "farmAccounts.none": "No accounts listed yet.",
  "farmAccounts.kind": "Kind",
  "farmAccounts.name": "Name",
  "farmAccounts.number": "Number",
  "farmAccounts.bank": "Bank",
  "farmAccounts.branch": "Branch",
  "farmAccounts.add": "Add account",
  "farmAccounts.added": "Account added",
  "farmAccounts.retire": "Retire",
  "farmAccounts.retired": "retired",
  "farmAccounts.retiredDone": "Account retired",
  "farmAccounts.retireTitle": "Retire {name}?",
  "farmAccounts.retireWhy":
    "No new money can be written to it. Money already written keeps its name, and you can bring it back.",
  "farmAccounts.bringBack": "Bring back",
  "farmAccounts.broughtBack": "Account brought back",
  "farmAccounts.readHint":
    "The balance the statement shows at the month's last day",
  "farmAccounts.outOnHome": "Statements that did not agree",
  "farmAccounts.unreadOnHome": "Statements not yet checked",
  "farmAccounts.unreadMonth":
    "{count, plural, one {# month's statement} other {# months' statements}} not checked yet, from {month}",
  "farmAccounts.check": "Check the statement",
  "farmAccounts.neverRead": "No statement read yet",
  "farmAccounts.heldNow": "The farm's books say {currencySign}{amount} now",
  "farmAccounts.lastRead": "last read {month}",
  "farmAccounts.disagrees":
    "The statement did not agree for {months} — say what you found out",
  "farmAccounts.stale":
    "The statement needs reading again for {months} — the farm changed its mind about those months",
  "farmAccounts.checkHint":
    "Hold what {account}'s statement read at the month's end against the farm's books. Where it does not agree, write what you found out.",
  "farmAccounts.firstReading":
    "This account's first statement: what it reads is what the account held, and every month after is checked from it.",
  "money.referenceWas": "ref. {reference}",
  "money.paidBy": "Paid by",
  "money.whichAccount": "Which farm account",
  "money.chooseAccount": "Choose an account",
  "money.reference": "Transaction ID or reference",
  "money.method.cash": "Cash",
  "money.method.mobile_money": "Mobile money",
  "money.method.bank": "Bank",
  "money.approve": "Approve",
  "money.awaiting": "awaiting approval",
  "money.approvedBy": "approved by {name}",
  "money.none": "No money recorded in this period",
  "money.from.dispatch": "Dispatch",
  "money.from.intake": "Intake",
  "money.from.buyingTrip": "Buying trip",
  "money.from.sellingTrip": "Selling trip",
  "money.from.saleBroker": "Broker at a sale",
  "money.from.saleLabor": "Hands at a sale",
  "money.from.wageDraw": "Wage draw",
  "selling.trip": "Write up a selling trip",
  "selling.tripHint":
    "What the day at the livestock market cost beyond the animals. Tick every beast that stood on the lorry — the ones that came home again paid for their place too.",
  "selling.wentTo": "Where it went",
  "selling.transport": "Lorry, both ways",
  "selling.keep": "Stall, food and lodging",
  "trips.labor": "Hired hands (catching, loading)",
  "selling.wentOn": "The day it went",
  "selling.soldThatDay": "Sold that day",
  "selling.noPen": "In no pen",
  "selling.whoWent": "Who went",
  "selling.nobodyToTake": "No animal on the fattening side to take",
  "selling.recordTrip": "Record the outing",
  "selling.tripRecorded": "The outing is written up",
  "selling.pastTrips": "Outings lately",
  "selling.shrink": "Those sold lost {percent}% on the way ({kg} kg)",
  "selling.tookAnimals": "{count} taken",
  "selling.chosen":
    "{count, plural, one {# animal chosen} other {# animals chosen}}",
  "selling.takeAllSold": "Take them all",
  "selling.leaveAllSold": "Leave them all",
  "selling.takePen": "Take the pen",
  "selling.leavePen": "Leave the pen",
  "money.from.sale": "Sale",
  "money.from.feedIn": "Feed purchase",
  "money.from.medicinePurchase": "Medicine purchase",
  "money.from.vetFee": "Vet fee",
  "money.from.internalSaleIn": "Sold to a venture",
  "money.from.internalSaleOut": "Bought from a venture",
  "money.from.reimbursement": "Reimbursed by a venture",
  "money.from.farmShare": "The farm's share of a venture",
  "money.from.farmLoss": "The farm's share of a venture's loss",
  "money.from.ventureMadeGood": "A venture's lost animal made good",
  "money.from.ventureCapitalOut": "The farm's capital into a venture",
  "money.from.ventureCapitalBack": "The farm's capital back from a venture",
  "money.from.ventureCapitalReturn": "The farm's return on its own capital",
  "money.from.venturePrepaid": "Paid ahead by a venture",
  "money.from.venturePrepaidUsed": "Taken from a venture's prepayment",
  "money.from.venturePrepaidBack": "A prepayment sent back to a venture",
  "money.from.settlementAdjustment": "A settlement adjustment",
  "owner.enteredBy": "entered by {name}",
  "owner.inPieces":
    "under the line alone, past it with this week's other pieces to the same person",
  "owner.moneyAwaiting": "Money awaiting your approval",
  "drugs.buy": "Medicine bought",
  "drugs.quantity": "How much (as on the box)",
  "drugs.doses": "About how many doses",
  "drugs.price": "Price ({currencySign})",
  "drugs.seller": "Bought from",
  "lots.lotNumber": "Lot number",
  "lots.expiresOn": "Expiry date",
  "lots.expiresOnHint":
    "As printed on the box: the store is warned before it, and a dose given after it is said of",
  "lots.feedExpiresOnHint":
    "Where the bag prints one; hay and harvests have none",
  "lots.expired": "Expired",
  "lots.expiresSoon": "Expires soon",
  "lots.col.lot": "Lot and expiry",
  "drugs.col.stock": "In stock",
  "drugs.expiredOnHand":
    "{doses, plural, one {# dose past its day} other {# doses past their day}}",
  "drugs.col.level": "Low-stock level",
  "drugs.col.lastBought": "Last bought",
  "stock.expiredLeft": "{quantity} {unit} past its day",
  "stock.col.lastIn": "Last came in",
  "drugs.countedDifference": "Doses the counts found against the book: {doses}",
  "drugs.dosesOnHand": "{doses, plural, one {# dose} other {# doses}}",
  "drugs.runningLow": "Running low",
  "drugs.setLowStock": "Set the low-stock level",
  "drugs.whatWasBought": "What was bought",
  "drugs.lowStockHint":
    "Below this many doses the store says it is running low. Leave it blank to watch nothing.",
  "drugs.lowStockSaved": "The level is saved",
  "drugs.lowStockLabel": "Doses",
  "lots.col.left": "Left",
  "stock.col.nextExpiry": "First to expire",
  "drugs.boughtOn": "Bought on",
  "drugs.recordPurchase": "Record the purchase",
  "drugs.bought": "Purchase recorded",
  "drugs.dosesHeld": "{doses, plural, one {# dose} other {# doses}}",
  "vetFee.title": "My visit fee",
  "vetFee.amount": "Fee ({currencySign})",
  "vetFee.visitedOn": "Visit day",
  "vetFee.animals": "Animals seen (tags)",
  "vetFee.note": "Note",
  "vetFee.record": "Record the fee",
  "vetFee.recorded": "Fee recorded",
  "vetFee.hint": "The only money you enter here, and the only money you see.",
  "vetFee.none": "No fee recorded yet",
  "vetFee.noAnimals": "No animal on the farm yet to say the vet saw",
  "vetFee.correct": "Put it right",
  "vetFee.correctHint":
    "The fee, the day of the visit or the note. Its money follows; the animals it was charged to stay as named.",
  "refusal.ownerOnly": "Only the owner can do this",
  "refusal.shedPhoneOnly":
    "They work only on the shed phones and have no login, so there is no password to set.",
  "refusal.pinIsForStaff":
    "A PIN is for barn staff: the shed phone works as barn staff and nothing more.",
  "refusal.personalPhoneOnly":
    "This is done from your own phone, not the shed's",
  "refusal.notAwaitingApproval": "That money is not waiting for approval",
  "refusal.visitedInTheFuture":
    "A visit cannot be on a day that has not come yet",
  "refusal.boughtInTheFuture":
    "Medicine cannot be bought on a day that has not come yet",
  "refusal.drugRetired":
    "That product is retired; the vet restores it before more is bought",
  "refusal.amountChanged":
    "The amount was corrected since you read it; read it again",
  "money.from.byHand": "Entered by hand",
  "byHand.title": "Enter money",
  "byHand.whichWay": "Which way the money went",
  "byHand.cameIn": "Money came in",
  "byHand.wentOut": "Money went out",
  "byHand.pickCategory": "Choose a category",
  "byHand.often": "Written most",
  "byHand.rest": "All the others",
  "byHand.category": "Category",
  "byHand.outsideTheResults":
    "Moves the cash, never counted as income or cost: the farm's results leave it out.",
  "byHand.in": "in",
  "byHand.out": "out",
  "byHand.amount": "Amount ({currencySign})",
  "byHand.on": "Day",
  "byHand.counterparty": "Paid to or received from",
  "byHand.wagePerson": "Who the wage is for",
  "byHand.phone": "Mobile (optional)",
  "byHand.place": "Area (optional)",
  "byHand.lookAlike":
    "Somebody is already written as “{names}”. Pick the name from the list if it is them; keep it as typed if it is somebody new.",
  "byHand.newPerson":
    "Nobody paid before is written so. A new person, or another spelling of somebody already paid? Pick the name from the list if it is them.",
  "wageRun.open": "Pay the month's wages",
  "wageRun.title": "The month's wages",
  "wageRun.hint":
    "Those on the attendance list by their days, and everybody else paid a wage the month before at that wage. Untick whoever is not paid, put right a wage that changed, and save them together. Draws still owed come off each wage, as at any payday.",
  "wageRun.nobody": "Nobody was paid a wage the month before",
  "wageRun.alreadyPaid": "This month's wage is entered already",
  "wageRun.lastMonth": "Last month {amount}",
  "wageRun.lessDraws": "Payday takes {taken} of the draws: {now} paid now.",
  "wageRun.drawsLeft": "{left} still drawn ahead, off the next wage.",
  "wageRun.notPaid": "Nothing typed: not paid",
  "wageRun.cashOnly":
    "The month's wages are paid in cash. A wage sent by bank or mobile money is entered on its own, with its transaction ID.",
  "wageRun.wageOf": "{name}'s wage",
  "wageRun.save": "{count, plural, one {Save # wage} other {Save # wages}}",
  "wageRun.paid":
    "{count, plural, one {# wage entered} other {# wages entered}}",
  "byHand.wageMonth": "Month the wage pays for",
  "byHand.wageMonthName": "Month",
  "byHand.wageYear": "Year",
  "byHand.pickMonth": "Choose a month",
  "byHand.note": "Note",
  "byHand.receipt": "Receipt photo",
  "byHand.save": "Enter it",
  "byHand.looksEntered": "This looks entered already",
  "byHand.looksEnteredSaid":
    "{by} already entered {amount} to {name} on {day}, under {category}.",
  "byHand.looksEnteredTold":
    "Save it again only if it really is a second one; the owner will hear of it.",
  "byHand.looksEnteredAsk": "Save it again only if it really is a second one.",
  "byHand.saveAgain": "Save it again",
  "byHand.somebody": "Somebody",
  "refusal.looksEnteredAlready":
    "This looks like money already entered: the same person, the same {currencySum}, the same day",
  "byHand.soldOnCredit":
    "The sale is written down. What is owed is in the buyer's receivables",
  "byHand.entered": "Entered",
  "byHand.retireTitle": "Retire the “{name}” category?",
  "byHand.retireWhy":
    "New money can no longer be entered under it. What is already written under it stays as it is.",
  "byHand.chargedToAnimals": "The animals carry it",
  "byHand.chargeToAnimals": "Charge it to the animals",
  "byHand.stopCharging": "Stop charging it to the animals",
  "byHand.paidMonthly": "Paid every month",
  "byHand.markMonthly": "Mark as paid every month",
  "byHand.stopMonthly": "No longer paid every month",
  "byHand.retire": "Retire",
  "byHand.newCategory": "New category",
  "byHand.direction": "In or out",
  "byHand.addCategory": "Add",
  "byHand.showReceipt": "Receipt",
  "byHand.wageFor": "wage for {month}",
  "byHand.retired": "Retired",
  "byHand.categoryName": "Name",
  "byHand.noCategories": "No categories yet",
  "byHand.categories": "Categories",
  "byHand.newCategoryHint":
    "A heading for money the farm enters by hand. One no longer used is retired, never removed.",
  "refusal.wageAlreadyEntered":
    "That person's wage for that month is already entered",
  "refusal.wageNeedsMonth": "A wage names the month it pays for",
  "refusal.chargedToNeedsAHerdCost":
    "Only money charged to the animals of a side names whose animals",
  "refusal.ventureKeepsNoAnimals": "That venture keeps no animals to charge",
  "refusal.monthIsForWages": "Only a wage pays for a month",
  "refusal.categoryExists": "The farm already has that category",
  "refusal.feedItemExists": "The farm already has a feed by that name",
  "refusal.categoryRetired": "That category is retired",
  "refusal.categoryKeptByRecords":
    "That category's money comes from its own record",
  "refusal.correctTheRecord":
    "That money comes from a record — a sale, an intake, a milk lorry, a vet's fee: put it right where it was written, and its money follows",
  "refusal.enteredInTheFuture":
    "Money cannot have moved on a day that has not come yet",
  "byHand.side": "Side",
  "byHand.wholeFarm": "Whole farm",
  "byHand.chargedTo": "Charged to",
  "byHand.chargedToAll": "Every animal on the side",
  "byHand.chargedToFarm": "The farm's own animals only",
  "byHand.chargedToVenture": "{name}'s animals only",
  "byHand.chargedToHint":
    "Which animals on this side it is split across, by their days. A venture pays its share back to the farm with the month.",
  "byHand.correct": "Correct",
  "refusal.categoryKeptForWages":
    "Wages are kept: a wage is one per person per month under them",
  "costs.title": "What she has cost",
  "costs.feed": "Feed",
  "costs.medicine": "Medicine",
  "costs.bought": "Bought for",
  "costs.sold": "Sold for",
  "costs.margin": "Margin",
  "costs.notSold": "not sold yet",
  "costs.liters": "Liters to bulk",
  "costs.perLiter": "Cost per liter",
  "costs.bySide": "Costs by side",
  "costs.unpricedNote":
    "{amount} kg of home-grown fodder was fed at no price, and costs nothing here",
  "costs.uncostedNote":
    "{amount, plural, one {# dose was of medicine the farm had not bought, and is not costed} other {# doses were of medicine the farm had not bought, and are not costed}}",
  "costs.strayHerdNote":
    "{currencySign}{amount} was spent on the animals of a side in a month when none were standing there, and is charged to nobody",
  "costs.strayTripNote":
    "{currencySign}{amount} was spent on buying trips that brought no animal home, and is charged to nobody",
  "costs.unallocatedNote":
    "{currencySign}{amount} of feed went to pens with no animals recorded in them, and is charged to nobody",
  "costs.vet": "Vet visits",
  "costs.market_toll": "Market toll",
  "costs.trips": "Buying and selling trips",
  "costs.herd": "Herd costs",
  "costs.overheads": "Overheads",
  "costs.overheadsHint":
    "Wages, rent, electricity and the like. Not charged to any animal, season or venture. What was spent on crops is not here.",
  "costs.overheadsTotal": "All of it",
  "costs.perHeadPerDay": "A head a day",
  "costs.headDays":
    "Worked over every animal's days on the farm, the ventures' among them: {days}.",
  "costs.costOfGain": "Cost per kg gained",
  "costs.thisLactation": "This lactation",
  "costs.soldInPeriod":
    "Fattening animals sold in this period, each over her whole life",
  "accountant.title": "For the accountant",
  "accountant.summary": "Income and expense",
  "accountant.csv": "Every money event",
  "accountant.hint": "For the period chosen above.",
  "accountant.summaryHint":
    "Income against expense by category, counterparty and side, who owed the farm at the period's end and whom it owed, on the farm's letterhead to print or save as a PDF.",
  "accountant.csvHint":
    "One row to each money event, with the record behind it, its side and account, and whether it is approved, to open in a spreadsheet.",
  "exports.csv": "Download CSV",
  "costs.bySideHint":
    "What each side's animals were fed, dosed and visited for in the period chosen above, and the fattening animals sold in it.",
  "work.wholeFarm": "The whole farm",
  "work.calledOff":
    "Called off — the farm no longer owes this work, and nothing more is recorded on it",
  "work.closedAsMissed":
    "Closed as missed by the manager — nothing more is recorded on it",
  "renewal.runsOut": "The registration runs out on {date}",
  "renewal.licenseRunsOut": "{license} {number} runs out on {date}",
  "renewal.newExpiry": "The renewed certificate runs out on",
  "renewal.certificate": "Photograph of the renewed certificate",
  "refusal.renewalNotLater":
    "A renewed registration or license runs out after the one it replaces",
  "refusal.renewalNamesNoLicense":
    "This work was raised for no license the farm holds",
  "refusal.bvcIsAVets": "Only a vet has a BVC number",
  "refusal.yourOwnBvcNumber":
    "Only the vet, or whoever runs the farm, writes down a BVC number",
  "refusal.renewalNeedsCertificate":
    "A renewal keeps a photograph of the renewed certificate",
  "refusal.renewalNeedsExpiry":
    "A renewal says when the renewed certificate runs out",
  "certificate.title": "Registration certificate",
  "certificate.taken": "Certificate photographed",
  "certificate.takenOn": "Photographed {date}",
  "certificate.none": "No photograph of the certificate yet",
  "certificate.take": "Photograph the certificate",
  "certificate.hint":
    "A clear photograph of the certificate, kept the moment it is taken. Take it again when the certificate is renewed.",
  "owner.papersToRenew": "Registration and licenses",
  "owner.registrationEnding": "The registration runs out on {date}: renew it",
  "owner.registrationExpired": "The registration ran out on {date}",
  "owner.licenseEnding": "{license} {number} runs out on {date}: renew it",
  "owner.licenseExpired": "{license} {number} ran out on {date}",
  "alerts.registrationRenewal":
    "The registration runs out on {date}: its renewal is on your list",
  "alerts.licenseRenewal":
    "{license} {number} runs out on {date}: its renewal is on your list",
  "alerts.restoreDrillOverdue":
    "The quarter's restore drill was due on {since} and has not been written down. See Backups.",
  "alerts.dayNotTurning":
    "The farm's schedule has not run cleanly since {since}: work may not be raised and notices may not go. See Backups.",
  "alerts.workMissed":
    "{count, plural, one {# piece} other {# pieces}} of work went late between {since} and now, while the farm's day was not turning. They are on the overdue list.",
  "alerts.takenBack": "{tag}: {what}",
  "alerts.proposalAnswered": "Your change to {sop} {answer}{note}",
  "alerts.openTheWorkList": "Open the work list",
  "alerts.openTheReviews": "Open what needs a look",
  "alerts.openTheOverdue": "Open the overdue list",
  "alerts.backupOverdue":
    "No copy of the farm has succeeded since {since}. See Backups.",
  "alerts.serverFailing":
    "The server has failed to answer {count, plural, one {# call} other {# calls}} since {since}. The phones keep their work in the Outbox until it answers again. See Backups.",
  "alerts.monthlyCopyFailed":
    "The monthly copy of the farm, the one kept for years, failed on {since}. See Backups.",
  "alerts.passwordGuessed":
    "{guesses} wrong passwords for {who} since {since}. The account now takes one try a minute.",
  "refusal.workInNoPen":
    "This step records a pen's work, and this work is in no pen",
  "renewal.issuedOn": "The renewed certificate was issued on",
  "nav.inspector": "Inspector view",
  "inspector.registration": "Registration",
  "inspector.herd": "Herd summary",
  "inspector.animals": "Animals on the farm",
  "inspector.byPen": "By pen",
  "inspector.onTheFarm": "On the farm",
  "refusal.registerHasNoCsv": "That register is printed, not given as a CSV",
  "refusal.registerHasNoPaper": "That register is given as a CSV, not printed",
  "inspector.vaccinations": "Vaccination register",
  "inspector.noVaccinations": "No vaccinations in this period",
  "inspector.lotNumber": "Lot number {lotNumber}",
  "inspector.vaccinatedBy": "Given by {giver}",
  "refusal.lotNumberMissing":
    "This is a vaccine: write the campaign's lot Number first, or this dose's own",
  "inspector.mortalities": "Mortality register",
  "inspector.noMortalities": "No deaths in this period",
  "inspector.movementLog": "Movement log (CSV)",
  "refusal.disposalAlreadyRecorded":
    "Her disposal is already written down; put it right with a correction",
  "inspector.subtitle":
    "Everything a DLS inspector asks to see, ready to show on this screen and hand over as paper.",
  "inspector.standing.unknown": "Expiry not recorded",
  "inspector.noNumber": "The farm's registration number is not written down",
  "inspector.noNumberHint":
    "Papers for an inspector carry it. Add it under farm identity before printing.",
  "inspector.asOfLine": "As of {date}",
  "inspector.period": "Period for the registers",
  "inspector.tab.registration": "Registration and herd",
  "inspector.tab.vaccinations": "Vaccinations",
  "inspector.tab.treatments": "Treatments",
  "inspector.tab.diseases": "Disease history",
  "inspector.tab.deaths": "Deaths",
  "inspector.tab.movements": "Movements",
  "inspector.kpi.valid": "Valid",
  "inspector.kpi.endingSoon": "Ending soon",
  "inspector.kpi.expired": "Expired",
  "inspector.kpi.unknown": "Not recorded",
  "inspector.kpi.expires": "Expires {date}",
  "inspector.kpi.onFile": "On file",
  "inspector.kpi.noPhoto": "Not yet",
  "inspector.periodHint":
    "Leave a day empty and each register reads its own usual period back.",
  "inspector.clearPeriod": "Clear the period",
  "inspector.movementHint":
    "Every Move, intake, sale and death in the period, as a spreadsheet for the inspector to take away.",
  "inspector.saveMovements": "Save the movement log as CSV",
  "inspector.treatments": "Treatment register",
  "inspector.diseases": "Disease history",
  "inspector.clear": "Milk clear {milk} · meat clear {meat}",
  "inspector.csv": "CSV",
  "inspector.givenBy": "Given by {giver} · prescribed by {vet}",
  "inspector.noTreatments": "No treatments in this period",
  "inspector.noDiseases": "No diagnoses in this period",
  "inspector.notifiable": "notifiable · DLS reference {reference}",
  "inspector.col.lotNumber": "Lot number",
  "inspector.col.prescribedBy": "Prescribed by",
  "inspector.col.milkClear": "Milk clear",
  "inspector.col.meatClear": "Meat clear",
  "inspector.col.notifiable": "Notifiable",
  "inspector.col.outcome": "Outcome",
  "inspector.col.cause": "Cause",
  "inspector.col.disposal": "Disposal",
  "inspector.col.dlsReference": "DLS reference",
  "refusal.periodBackwards": "A period ends after it begins",
  "refusal.farmIdentityIncomplete":
    "The farm's registration number is not recorded; write it in the farm details first",
  "home.until": "until {date}",
  "home.workDone": "Work done",
  "home.cowsHeld": "Milk held back",
  "home.subtitle":
    "What needs you first, then how the day is going pen by pen.",
  "home.waitingHint": "Things waiting for a decision",
  "home.queueHint":
    "Oldest and most urgent first. Each opens the work or the animal.",
  "home.allClearHint":
    "Nothing is overdue, waiting to be checked or held back. New work appears here as it falls due.",
  "home.pensWorking": "Pens with work today",
  "home.pensHint": "Tap a pen to see its work.",
  "home.endingSoon": "Ending soon",
  "home.queue": "What needs you",
  "cover.title": "Covering today",
  "cover.hint":
    "When a milker is away, hand their pens to somebody for the day. It ends by itself when the day turns, and the one away keeps their own pens.",
  "cover.away": "Who is away",
  "cover.chooseAway": "Who is away",
  "cover.by": "Who covers",
  "cover.chooseCover": "Who covers",
  "cover.setIt": "Cover for today",
  "cover.set": "Covered for today",
  "cover.ended": "Cover ended",
  "cover.line": "{away}'s pens today: covered by {cover}",
  "cover.end": "End now",
  "cover.themselves": "Somebody cannot cover their own pens",
  "cover.notBarnStaff": "Both must be barn staff here",
  "cover.noPens": "They have no pens for anybody to cover",
  "cover.notStanding": "That cover is not standing today",
  "home.overdue": "Late",
  "home.yours": "Yours to do now",
  "home.signOff": "Waiting for sign-off",
  "home.needsReview": "Needs review",
  "home.monthlyCosts": "Not entered yet",
  "home.wageNotEntered": "Wage: {name}",
  "home.withdrawal": "Under withdrawal",
  "home.pens": "Pen by pen",
  "home.progress": "{done} of {raised} done",
  "home.animalsIn": "{count, plural, one {# animal} other {# animals}}",
  "home.allClear": "Nothing needs you right now",
  "home.nothingRaised": "The day's work has not been raised yet",
  "nav.theDay": "Running the day",
  "owner.approvals": "Waiting for your sign-off",
  "owner.escalated": "Escalated to you",
  "owner.discardToday": "Discarded today",
  "owner.average":
    "{liters, plural, one {# liter} other {# liters}} on an average day",
  "owner.noNote": "No reason given",
  "owner.subtitle":
    "What only you can decide, then how the farm is doing today.",
  "owner.waitingCount": "{count} waiting for you",
  "owner.allFineHint":
    "No approvals, proposals or late work are waiting. Anything new that needs you appears here.",
  "owner.needsYou": "Needs you",
  "owner.allFine": "All fine",
  "owner.proposals": "Playbook proposals",
  "owner.endingWithdrawal": "Withdrawal ending",
  "owner.bulkToday": "To the tank today",
  "owner.liters": "{liters, plural, one {# liter} other {# liters}}",
  "owner.noRecord": "nothing recorded",
  "owner.weekTitle": "Milk to the tank, last 7 days",
  "owner.milkHint": "Yesterday {yesterday} L · average {average} L",
  "owner.monthNet": "In less out this month {net}",
  "owner.farmsOwnNow": "The farm's own money",
  "owner.accountsNotRead": "Not yet read, so counting nothing: {names}",
  "owner.farmsOwnAhead":
    "Of which {amount} is ventures' advance — to be given back if not used",
  "owner.farmsOwnHint":
    "In the hands and the farm's accounts, the ventures' cash left out",
  "owner.inAndOut": "In {in} · out {out}",
  "owner.herd": "Animals on the farm",
  "owner.bySide": "Dairy {dairy} · fattening {fattening}",
  "owner.entries": "{count, plural, one {# entry} other {# entries}}",
  "owner.moneyTotal": "Total {amount}",
  "owner.onTheFarm": "What the manager is on",
  "owner.onTheFarmHint": "The manager is on these; they are here so you know.",
  "owner.nothingLate": "Nothing late and nothing running low",
  "owner.moneyMonth": "This month's money",
  "owner.topSpending": "Where the money went",
  "owner.open": "Open",
  "owner.fatteningTitle": "Fattening and sale",
  "owner.maySell": "{count} may be sold",
  "owner.noneToSell": "None ready to sell yet",
  "owner.costsMoreToKeep": "{count} cost more to keep than they put on",
  "owner.feedLow": "{feed}: {onHand} {unit} left",
  "owner.allStocked": "No feed running low",
  "owner.noLosses": "No animals lost in the last 30 days",
  "owner.mightCull":
    "{count, plural, one {# cow} other {# cows}} might be culled",
  "owner.losses": "Lost in 30 days: {died} died · {culled} culled",
  "owner.lossesBornDead":
    "Lost in 30 days: {died} died · {culled} culled · born dead: {bornDead}",
  "owner.todayMark": "Today",
  "mortality.happenedAt": "When she went",
  "mortality.correct": "Correct it",
  "mortality.why": "Why the change",
  "mortality.saveCorrection": "Save the correction",
  "mortality.corrected": "Corrected",
  "event.death": "An animal dies",
  "event.heat": "A cow is seen in heat",
  "mortality.record": "Record a death or a cull",
  "mortality.kind": "How she went",
  "mortality.died": "Died",
  "mortality.culled": "Culled",
  "mortality.culledToButcher":
    "Sold to a butcher? That is a sale, not a death: record it as a sale and what he paid is kept.",
  "mortality.diagnosis": "What the vet found",
  "mortality.diagnosisHint":
    "Where she died of what the vet diagnosed, link it: the register then names the disease and the office's reference.",
  "mortality.noDiagnosis": "None of these",
  "boughtFrom.tab": "Sellers and markets",
  "boughtFrom.hint":
    "The last year's buying, by who sold the animals and where: how many, what they cost a kilo off the lorry, the middle animal's gain a day since settling in, and what was lost in the first 30 days.",
  "boughtFrom.none": "Nothing bought in the last year yet.",
  "boughtFrom.col.name": "Name",
  "boughtFrom.col.bought": "Bought",
  "boughtFrom.col.perKg": "Price a kilo",
  "boughtFrom.col.gain": "Gain since",
  "boughtFrom.col.early": "First 30 days",
  "boughtFrom.last": "Last on {date}",
  "boughtFrom.perKg": "{money} a kilo",
  "boughtFrom.notWeighed": "Not weighed long enough yet",
  "boughtFrom.weighedOf": "Weighed: {count}",
  "boughtFrom.early":
    "Died {died} · culled {culled} · ill {diagnosed} · weighed short {weighedShort}",
  "boughtFrom.noneLost": "None lost",
  "floatEstimate.title": "Work out how much to send",
  "floatEstimate.heads": "Animals meant to be bought",
  "floatEstimate.weight": "Weight of each (kg)",
  "floatEstimate.weightHint":
    "Left blank, the middle weight of the recent buys",
  "floatEstimate.animals":
    "Animals: {heads} × {kg} kg × {perKg} a kilo = {money}",
  "floatEstimate.toll": "Market toll: {money}",
  "floatEstimate.outingOwn": "This outing's own costs: {money}",
  "floatEstimate.outingRecent":
    "Lorry, broker and keep, as recent outings cost: {money}",
  "floatEstimate.cushion": "A tenth more for a dearer day: {money}",
  "floatEstimate.total": "Send: {money}",
  "floatEstimate.fromMarket":
    "Read from the farm's buys at {market} in the last 60 days. Buys read: {count}",
  "floatEstimate.fromFarm":
    "Read from all the farm's buys in the last 60 days. Buys read: {count}",
  "floatEstimate.nothingToRead":
    "Nothing bought in the last 60 days to work it out from.",
  "floatEstimate.overBudget":
    "The venture's cattle budget holds only {most}: no more than that can go.",
  "floatEstimate.use": "Put in {money}",
  "nav.counterparties": "Buyers and sellers",
  "counterparties.suppliersLink": "Suppliers' terms and bills",
  "counterparties.subtitle":
    "Everybody the farm buys from, sells to or pays, one record each, found again by name. Put a name, place or phone right here, and make two records of one man one.",
  "counterparties.search": "Search by name, place or phone",
  "counterparties.onlyAlike": "Only names or phones that match: {count}",
  "counterparties.none": "Nobody found.",
  "counterparties.lookAlike": "Looks like another record",
  "counterparties.col.name": "Name",
  "counterparties.col.place": "Place",
  "counterparties.col.phone": "Phone",
  "counterparties.money": "Money written by hand: {count}",
  "counterparties.newSeller": "New seller",
  "counterparties.newBuyer": "New buyer",
  "counterparties.newPerson": "Add somebody",
  "counterparties.newHint":
    "His name spelled once and right, with his place and phone: the sheets find him by it.",
  "counterparties.add": "Add",
  "counterparties.added": "Added: {name}",
  "counterparties.samePhone": "Same phone as another record",
  "counterparties.phoneIsHis":
    "The farm has this number under {name}: is it him?",
  "counterparties.useHim": "It is {name}",
  "counterparties.chosen": "Chosen from the list",
  "counterparties.unchoose": "Let go",
  "counterparties.col.what": "With the farm",
  "counterparties.sold": "Animals bought from him: {count}",
  "counterparties.bought": "Sold to him: {count}",
  "counterparties.supplies": "Supplies: {count}",
  "counterparties.inCategory": "Under this category: {count}",
  "counterparties.paid": "Wages: {count}",
  "counterparties.nothingYet": "Nothing written under him yet",
  "counterparties.otherPhones": "Other mobile numbers",
  "counterparties.otherPhone": "Other number {count}",
  "counterparties.removePhone": "Take this number away",
  "counterparties.addPhone": "Add another number",
  "counterparties.notHisNumber":
    "This number is not among {name}'s. Keep it as another of his?",
  "counterparties.keepNumber": "Yes, keep it",
  "counterparties.phoneKept": "Number kept",
  "counterparties.edit": "Put right",
  "counterparties.editTitle": "Put right: {name}",
  "counterparties.editHint":
    "His name, place or phone as the farm should know them. Every record under him follows.",
  "counterparties.reason": "Why",
  "counterparties.save": "Save",
  "counterparties.putRight": "Put right",
  "counterparties.merge": "Make one with another",
  "counterparties.mergeTitle": "Make one: {name}",
  "counterparties.mergeHint":
    "Two records of one man made one: everything written under this one moves to the one chosen, which keeps its name and takes this one's place and phone where it has none. This one is then gone.",
  "counterparties.mergeInto": "The record to keep",
  "counterparties.mergeSays": "Moving to {into}: everything under {from}.",
  "counterparties.merged": "Made one",
  "refusal.nameTaken":
    "Somebody else is already written under that name: make the two one instead",
  "refusal.bothSuppliers":
    "Both are suppliers with terms of their own: which terms stand is not the app's to choose",
  "refusal.mergeWouldClash":
    "Both have a record numbered or dated {clash}: put one right first",
  "refusal.mergeIntoHimself": "That is one record already",
  "early.title": "Lost soon after buying",
  "early.hint":
    "The last year: animals that died, were culled, fell ill or weighed under what they were bought at within 30 days of arriving, by who sold them and where.",
  "early.bySeller": "By seller",
  "early.byLivestockMarket": "By livestock market",
  "early.line":
    "bought {bought} · died {died} · culled {culled} · ill {diagnosed} · weighed short {weighedShort}",
  "early.none":
    "Nothing bought in the last year died, was culled or fell ill in its first 30 days.",
  "deaths.title": "Deaths among grown animals",
  "deaths.hint":
    "The last year, past weaning: deaths for every hundred head kept a year, culls counted apart.",
  "deaths.dairy": "Dairy",
  "deaths.fattening": "Fattening",
  "deaths.rate": "{rate} a hundred a year",
  "deaths.counts": "Died {died}, culled {culled}",
  "deaths.noneKept": "None kept",
  "deaths.causes": "What they died of: {causes}",
  "herd.healthTitle": "The dairy herd's year, and sickness",
  "herd.healthHint":
    "Every way a cow left the milking herd — died, culled, sold, crossed to fattening — and the heifers that joined it, over the cows kept; and diagnoses over the head kept.",
  "herd.leftTheHerd": "Cows that left the milking herd",
  "herd.leftCounts":
    "Died {died}, culled {culled}, sold {sold}, to fattening {crossed}, lost {lost}",
  "herd.joinedTheHerd": "Heifers that joined it",
  "herd.joinedCount":
    "{count, plural, one {# heifer calved} other {# heifers calved}} her first",
  "herd.sickDairy": "Sick in the dairy",
  "herd.mastitis": "Mastitis, over the cows",
  "herd.diseases": "What was found: {diseases}",
  "mortality.cause": "Cause, as far as the farm knows",
  "mortality.disposal": "What was done with the carcass",
  "mortality.stillbirth": "Stillbirth",
  "mortality.awaitingDisposal": "Awaiting",
  "mortality.recordDisposal": "Write the disposal",
  "mortality.buried": "Buried (six feet)",
  "mortality.burned": "Burned",
  "mortality.disposalNote": "Where, and how",
  "mortality.photo": "Photograph",
  "mortality.photoHint":
    "The dead animal, her ear tag showing — a newborn with no tag yet, beside her dam's",
  "mortality.photoTake": "Take a photo",
  "mortality.noPhoto": "No photograph — written before one was asked for",
  "mortality.photoAlt": "{tag}'s death photograph",
  "mortality.photoReplaced": "replaced by a newer one",
  "voided.photos": "Photos from records voided",
  "voided.photosHint":
    "Kept when a record of hers was voided. A death's photo shows the tag of the animal that really died.",
  "voided.fromDeath": "From a voided death",
  "voided.fromSale": "From a voided sale's receipt",
  "voided.deathPhotoAlt": "The photo taken for a death written against {tag}",
  "voided.receiptAlt": "The receipt of a sale written against {tag}",
  "mortality.recorded": "Recorded",
  "alerts.notifiableDiagnosis":
    "{tag} — {disease}: must be reported to DLS without delay",
  "notifiable.add": "Add a disease",
  "notifiable.name": "Disease name",
  "notifiable.nameEn": "English name (if any)",
  "notifiable.otherNames": "Other names",
  "notifiable.otherNamesAre": "Also written: {names}",
  "notifiable.otherNamesHint":
    "Separated by commas: the letters and other spellings a vet may write it by, such as FMD or খুরা রোগ. A diagnosis in any of them raises the report.",
  "notifiable.otherNamesSave": "Save the names",
  "notifiable.otherNamesSaved": "Other names saved",
  "notifiable.note": "What the ULO said",
  "notifiable.retire": "Take off the list",
  "notifiable.retired": "Off the list",
  "notifiable.none": "The list is empty",
  "notifiable.addedBy": "added by {name}",
  "notifiable.why": "Why it is coming off",
  "notifiable.col.addedBy": "Added by",
  "notifiable.subtitle":
    "Diseases the Upazila Livestock Officer has confirmed must be reported to DLS without delay.",
  "notifiable.onList": "On the list",
  "notifiable.col.status": "Status",
  "notifiable.rowActions": "{name} — more actions",
  "notifiable.added": "Disease added to the list",
  "notifiable.addHint":
    "As the ULO confirmed it. The English name too, if there is one, so a diagnosis written either way is matched.",
  "notifiable.takenOff": "Taken off the list",
  "notifiable.takeOffHint":
    "It stays here marked as taken off; your reason is kept in the audit log.",
  "notifiable.letter": "See the letter",
  "notifiable.letterTitle": "Letter to DLS",
  "nav.notifiable": "Notifiable diseases",
  "sop.trigger.notifiable": "A notifiable disease is found",
  "sop.effect.dls_report": "Records the letter delivered",
  "email.confirmCode.subject": "The code to confirm your email",
  "email.confirmCode.body":
    "The code to confirm your email in the {farm} Investor Portal: {code}\n\nEnter it on the portal's “Account” page. It works for {minutes, plural, one {# minute} other {# minutes}}. If you did not ask for it, ignore this email and tell the farm.",
  "signing.paper.agreement_offer": "investment agreement",
  "signing.paper.amendment_offer": "amendment",
  "signing.paper.nomination_offer": "মনোনয়নপত্র",
  "signing.paperIn.agreement_offer": "investment agreement",
  "signing.paperIn.amendment_offer": "amendment",
  "signing.paperIn.nomination_offer": "মনোনয়নপত্র",
  "signing.code.sms":
    "{farm}: your code to agree to the {paperIn} is {code}. It works for {minutes, plural, one {# minute} other {# minutes}}. Tell nobody.",
  "signing.code.subject": "Your code to agree to a paper",
  "signing.code.email":
    "The code to agree to the {paperIn} in the {farm} Investor Portal: {code}\n\nEntering it on the paper's page is your agreement, as your signature would be. It works for {minutes, plural, one {# minute} other {# minutes}}. Tell nobody; if you did not ask for it, tell the farm.",
  "signing.approved.sms":
    "{farm}: your {paper} no. {number} for {venture} is approved by the farm.",
  "signing.approvedNomination.sms":
    "{farm}: your {paper} no. {number} is approved by the farm.",
  "signing.approvedNomination.email":
    "{farm} has approved your {paper} no. {number}, which you agreed to in the portal with a code. It is your list of nominees from now on.",
  "signing.approved.subject": "Your paper is approved",
  "signing.approved.email":
    "{farm} has approved your {paper} no. {number} for {venture}, which you agreed to in the portal with a code. Its copy is on the portal's “Papers” page.",
  "sms.myNumber": "Your mobile number",
  "sms.title": "Text messages",
  "sms.why":
    "Only two notices go by text — a withdrawal ending, and a disease that must be reported",
  "sms.save": "Save the number",
  "sms.saved": "Number saved",
  "sms.withdrawalEnding":
    "{tag} — her milk withdrawal is ending. See the farm app.",
  "sms.notifiableDiagnosis":
    "{tag} — {disease}. Must be reported to DLS without delay. See the farm app.",
  "alerts.entryRejected":
    "{count, plural, one {# entry} other {# entries}} the farm could not take — {reason}",
  "alerts.withdrawalChanged": "{tag} — her withdrawal has changed",
  "alerts.moneyAwaiting":
    "{currencySign}{amount} for {category} is awaiting your approval",
  "alerts.lowStock": "{feed} is running low — {onHand} {unit} left",
  "alerts.receivableOverdue":
    "Receivable overdue since {since}: {currencySign}{amount} from {buyer}",
  "alerts.creditAfterWriteOff":
    "{buyer} took {currencySign}{lent} on credit again; {currencySign}{written} of his was written off, last on {day}",
  "alerts.monthlySumMissed":
    "{investor} has missed {currencySign}{amount} of monthly sums on {venture}, the latest due {day}",
  "alerts.seeWhoIsBehind": "See who is behind",
  "ventureTrouble.payInNotes":
    "{count, plural, one {# pay-in note} other {# pay-in notes}} to check against the bank",
  "alerts.payInNoteSent":
    "{investor} says they sent {currencySign}{amount} {way} on {day}, for {venture}",
  "alerts.checkThePayInNotes": "Check it against the bank",
  "alerts.applicationSent":
    "{name} sent their application to become an investor",
  "alerts.readTheApplication": "Read the application",
  "alerts.offerAgreed":
    "{investor} agreed in the app to join {venture}, waiting for your approval",
  "alerts.approveTheAgreement": "Approve the agreement",
  "alerts.seeWhoOwes": "See who owes what",
  "alerts.lotExpiring":
    "{item}, lot {lot}: expires on {date}, with {left} left",
  "alerts.lotExpired":
    "{item}, lot {lot}: expired on {date}, and {left} is still in the store",
  "alerts.medicineLowStock":
    "{item} is running low: {onHand, plural, one {# dose} other {# doses}} left",
  "alerts.expiredDoseGiven":
    "{tag} was given {item} from lot {lot}, which expired on {date}",
  "params.expiryWarn": "Warn of a lot expiring, this many days before",
  "drugs.doseWord": "doses",
  "alerts.investorStatementDue":
    "{venture}: {investors, plural, one {# investor is} other {# investors are}} due their progress statement ({occasion})",
  "alerts.reimbursementDue":
    "{venture}: {month}'s reimbursement is due — {currencySign}{amount}",
  "alerts.reimburseNow": "Reimburse",
  "alerts.joinRequested":
    "Request to join {venture} from {investor}: {units, plural, one {# unit} other {# units}}",
  "alerts.readTheRequests": "Read the requests",
  /** The one notice that leads somewhere: the screen where the paper it is about is made. */
  "alerts.makeThePaper": "Make the papers",
  "alerts.openTheWork": "Open the work",
  "alerts.openTheCard": "Open its card",
  "alerts.openHer": "See {tag}",
  "nav.farm": "Farm overview",
  "drugs.add": "Add a product",
  "drugs.name": "Product name",
  "drugs.milkDays": "Milk withdrawal days",
  "drugs.meatDays": "Meat withdrawal days",
  "drugs.blank": "Waiting for the vet",
  "drugs.save": "Write the days",
  "drugs.setBy": "written by {name}, {date}",
  "drugs.restore": "Restore",
  "drugs.rename": "Rename",
  "drugs.renameTitle": "Rename {name}",
  "drugs.renameHint":
    "Every prescription, dose and paper that names this product will say the new name. The old one stays in the audit trail.",
  "drugs.addStandard": "Add the standard medicines",
  "drugs.addStandardTitle":
    "Add {count, plural, one {# standard medicine} other {# standard medicines}}?",
  "drugs.addStandardHint":
    "These are added: {names}. None of them can be prescribed until the vet writes their withdrawal days.",
  "drugs.addedStandard":
    "{count, plural, one {# medicine} other {# medicines}} added",
  "drugs.managerAdds": "The vet will write the days",
  "drugs.retireTitle": "Retire {name}?",
  "drugs.retireWhy":
    "A retired product can no longer be prescribed or bought. Past treatments keep its name, and it can be restored.",
  "drugs.retire": "Retire",
  "drugs.retired": "Retired",
  "drugs.none": "Nothing on the list yet",
  "drugs.vetOnly": "Only the vet writes the days",
  "drugs.days": "{count, plural, one {# day} other {# days}}",
  "drugs.vaccine": "Vaccine",
  "drugs.markVaccine": "It is a vaccine",
  "drugs.unmarkVaccine": "Not a vaccine",
  "drugs.col.setBy": "Written by",
  "drugs.subtitle":
    "What the farm treats animals with, and how many days milk and meat are held after each.",
  "drugs.tab.products": "Products",
  "campaigns.tab": "Campaigns due",
  "campaigns.due": "Due",
  "campaigns.soon": "Within a fortnight",
  "campaigns.raisedOpen": "Raised — waiting to be walked",
  "work.raisedOpenAlready":
    "{count, plural, one {Already open in # pen — walk it there} other {Already open in # pens — walk them there}}",
  "campaigns.lastGiven": "Last given",
  "campaigns.dueOn": "Due on",
  "campaigns.noneGiven": "None on the farm",
  "campaigns.raise":
    "{count, plural, one {Raise it in # pen} other {Raise it in # pens}}",
  "campaigns.noneOwed": "No animal is due this campaign in the next fortnight.",
  "campaigns.noInterval": "No campaign comes round by itself yet",
  "campaigns.noIntervalHint":
    "Give a vaccination or a deworming in the playbook the months between doses, and the animals owed it are listed here.",
  "drugs.col.status": "Status",
  "drugs.col.perDose": "Per dose",
  "drugs.status.prescribable": "Can be prescribed",
  "drugs.kpi.onList": "On the list",
  "drugs.kpi.onListHint": "Not retired",
  "drugs.kpi.prescribable": "Can be prescribed",
  "drugs.kpi.prescribableHint": "Both days written",
  "drugs.kpi.waitingHint": "Nothing may be prescribed from these yet",
  "drugs.kpi.vaccines": "Vaccines",
  "drugs.kpi.vaccinesHint": "Marked as a vaccine",
  "drugs.rowActions": "{name} — more actions",
  "drugs.daysHint":
    "Whole days from the label, from none up to 365. Nothing may be prescribed until both are written.",
  "drugs.formulary.title": "What the formulary says",
  "drugs.formulary.meat": "Meat",
  "drugs.formulary.milk": "Milk",
  "drugs.formulary.range":
    "{low} to {high, plural, one {# day} other {# days}}",
  "drugs.formulary.notGiven": "Not given",
  "drugs.formulary.page": "page {page}",
  "drugs.formulary.longer":
    "A label from {country} says longer: meat {meat, plural, one {# day} other {# days}}, milk {milk, plural, one {# day} other {# days}}.",
  "drugs.formulary.longerNoMilk":
    "A label from {country} says longer: meat {meat, plural, one {# day} other {# days}}, and gives none for a cow in milk.",
  "drugs.formulary.choose": "What is in it",
  "drugs.formulary.chooseHint":
    "The name does not say. Choose what the label lists, if it is here. If not, go by the label's days.",
  "drugs.formulary.noneChosen": "Choose",
  "drugs.formulary.labelFirst":
    "The bottle's label comes first. Where the two differ, or there is more than one ingredient, the longer is the safe one.",
  "drugs.formulary.vaccine":
    "The formulary gives no days for a vaccine. Write them from the label.",
  "drugs.formulary.link": "Usual days for each medicine",
  "drugs.formulary.sectionTitle": "How long a medicine holds an animal",
  "drugs.formulary.sectionHint":
    "What the Directorate General of Drug Administration's book says for cattle, counted from the last dose. The days the farm goes by are the vet's to write, from the bottle's label.",
  "drugs.formulary.col.medicine": "Ingredient",
  "drugs.formulary.col.page": "Page",
  "drugs.daysSaved": "Days written",
  "drugs.added": "Product added",
  "drugs.addHint":
    "The name as it is on the label. The vet writes its days after.",
  "drugs.buyHint":
    "As the box and the slip say it. The money for the medicine is recorded from this.",
  "drugs.credit": "Some or all of it on credit",
  "drugs.paidNow": "Paid now ({currencySign})",
  "drugs.stillOwed": "{amount} still owed",
  "drugs.perDose": "{currencySign}{amount} per dose",
  "drugs.noneBought": "Nothing bought for this product yet",
  "drugs.boughtSummary":
    "{count, plural, one {# purchase} other {# purchases}} · {currencySign}{amount} · {doses, plural, one {# dose} other {# doses}}",
  "vet.waiting": "Waiting for an answer",
  "vet.nothingWaiting": "Everything the rounds saw has been answered",
  "vet.mine": "What you concluded",
  "vet.onItsOwn": "Record without an observation",
  "vet.diagnoseHer": "Record a diagnosis",
  "vet.tagNumber": "Animal tag",
  "vet.noAnimalToDiagnose":
    "No animal on the farm is yours to diagnose just now",
  "vet.noneMine": "You have not recorded anything yet",
  "vet.disease": "Disease",
  "vet.diseaseHint":
    "Choose from the list, or write another disease in your own words.",
  "vet.notifiableNamed":
    "{disease} must be reported to DLS: saving this raises the letter to the office at once.",
  "vet.outcome": "How it ended",
  "vet.note": "What you found",
  "vet.record": "Record the diagnosis",
  "vet.recorded": "Diagnosis recorded",
  "vet.answering": "answering {saw}",
  "vet.correct": "Correct",
  "vet.voidWhy": "Written against the wrong animal",
  "vet.voidDiagnosis":
    "Take it away: she has no such disease, and a report not yet taken goes with it",
  "vet.subtitle":
    "What the rounds have seen and nobody has answered, what you concluded, and the courses you ordered.",
  "vet.tab.repeat": "Will not settle",
  "vet.kpi.waitingHint": "Seen on the rounds, not answered",
  "vet.kpi.mine": "Concluded lately",
  "vet.kpi.mineHint": "Your diagnoses of the last two weeks",
  "vet.kpi.owed": "Doses still to give",
  "vet.kpi.owedHint": "From the courses you ordered",
  "vet.kpi.casesHint": "Animals you were called in for",
  "vet.kpi.repeatHint": "Waiting for a decision",
  "vet.answerHint":
    "Your answer to what the round saw. It is your own act, recorded in your name.",
  "vet.onItsOwnHint":
    "You came for one animal and found something on another: name her by her tag.",
  "vet.noRepeatBreeders": "No cow is waiting for a decision",
  "prescribe.noTreatmentSop":
    "The farm has no published treatment procedure yet — the owner publishes one",
  "prescribe.product": "Product",
  "prescribe.dose": "Dose",
  "prescribe.route": "How it goes in",
  "prescribe.times": "At what times",
  "prescribe.days": "For how many days",
  "prescribe.write": "Write the prescription",
  "prescribe.written":
    "{doses, plural, one {# dose} other {# doses}} raised as work",
  "prescribe.progress": "{given} of {of} given",
  "prescribe.given": "given by {name}",
  "prescribe.owed": "not given yet",
  "prescribe.missed": "not given",
  "prescribe.skipped": "skipped: {reason}",
  "prescribe.stopped": "stopped",
  "prescribe.stop": "Stop the course",
  "prescribe.stopReason": "Why it is stopped",
  "prescribe.stoppedDone":
    "Course stopped; the doses still to give are owed no more",
  "prescribe.calledOff": "called off",
  "prescribe.course": "Course of treatment",
  "prescribe.sheetHint":
    "Each dose becomes a piece of work for somebody in the shed, at the times you give.",
  "prescribe.timesHint": "Separate times with commas, like 08:00, 20:00",
  "prescribe.dosesPreview":
    "{doses, plural, one {# dose} other {# doses}} will be raised as work",
  "route.intramuscular": "Intramuscular",
  "route.intravenous": "Intravenous",
  "route.subcutaneous": "Subcutaneous",
  "route.oral": "Oral",
  "route.intramammary": "Intramammary",
  "route.topical": "Topical",
  "nav.vet": "Vet",
  "animals.diagnosis": "The vet's conclusion",
  "animals.healthChain": "Health",
  "animals.diagnosedBy": "{name}, {date}",
  "nav.drugs": "Medicines",
  "nav.today": "Today's work",
  "work.subtitle":
    "The day's work in the pens you work: what is wanted now, what comes later, and what is done. Tap one to start.",
  "work.group.now": "Now",
  "work.group.later": "Later today",
  "work.group.laterHint": "Not due yet. You can start one early.",
  "work.group.done": "Done today ({count})",
  "work.allDone": "All done for today",
  "work.allDoneHint": "{count} done. New work shows here when it falls due.",
  "work.doneAt": "Done {time}",
  "work.doneOnPhone": "Done on this phone, on its way to the farm",
  "work.next": "Next in {place}",
  "work.count": "{count} due",
  "work.lateCount": "{count} late",
  "work.noneHint":
    "New work appears when it becomes due. Check the selected pen; ask your manager if expected work is missing.",
  "work.animalsDone": "Animals done",
  "work.stepDone": "Done",
  "work.correcting": "Correcting an entry",
  "work.blockedWithdrawal": "Blocked: milk withdrawal",
  "work.claimHint":
    "Take this job on this phone. Once it receives the claim, the farm confirms who holds it; another phone may have claimed it while you were offline.",
  "work.tallyDone": "{count} done",
  "work.tallySkipped": "{count} skipped",
  "work.tallyLeft": "{count} left",
  "work.tileDone": "Done",
  "work.tileSkipped": "Skipped",
  "work.tileLeft": "To do",
  "work.nextAnimal": "Next animal: {tag}",
  "work.tileNext": "Next",
  "work.animalsTitle": "Animals in this pen",
  "alerts.showAll": "Show all {count}",
  "alerts.showFewer": "Show fewer",
  "work.open": "Open",
  "work.stateSentBack": "Sent back",
  "work.penFilter": "Which pen's work",
  "work.allPens": "All pens",
  "work.title": "Today's work",
  "work.raise": "Raise work now",
  "work.raiseTitle": "Raise a piece of the Playbook",
  "work.raiseWholeFarm":
    "One piece of work for the whole farm, so there is no pen to choose. It goes on today's list.",
  "work.raiseHint":
    "For work the clock does not raise — a weigh-in, a vaccination campaign, the calving pen, a stock count. It goes on today's list for that pen.",
  "work.raiseSop": "What to do",
  "work.raisePens": "In which pens",
  "work.raiseEveryPen": "Every pen",
  "work.raiseSubmit": "Raise it",
  "work.raisedIn":
    "{count, plural, one {Raised in # pen — it is on today's list} other {Raised in # pens — they are on today's list}}",
  "work.raisedAlready": "Already raised for that pen today",
  "people.pens": "Pens they work",
  "people.pensSave": "Save pens",
  "people.pensSaved": "Pens saved",
  "people.pensNone": "No pens yet — they will see no work until they have some",
  "work.none": "No work listed for this view",
  "work.due": "Due {time}",
  "work.claim": "Start",
  "work.theirsToStart": "Pinned to {name} — theirs to start",
  "work.heldBy": "{name} is doing this — you can read it here, not record it",
  "work.claimed": "You are working on this",
  "work.takenBy": "Someone else is working on this",
  "work.pinnedToSomeone": "Pinned to someone else",
  "work.assignTo": "Who does this",
  "work.anyoneInRole": "Anyone who is {role}",
  "work.assigned": "Updated who does this work",
  "work.progress": "{done} of {total}",
  "work.skip": "Skip",
  "work.skipWhy": "Why skip?",
  "work.noRation":
    "This phone does not have this pen's ration — open it once with signal",
  "work.given": "Given (kg)",
  "work.leftover": "Left from the last feed (kg)",
  "work.shortFed": "{percent}% under the ration",
  "work.back": "Back",
  "work.confirm": "Done",
  "work.outOfRange": "That is outside the usual range. Keep it?",
  "work.keepAnyway": "Yes, keep it",
  "work.lastTime": "Last time {figure} {unit}",
  "work.tapWhenDone": "Tap when done",
  "work.farFromLast": "Last time it was {figure} {unit}. Is this right?",
  "work.finish": "Finish",
  "work.finished": "Finished — waiting for sign-off",
  "work.finishedNoCheck": "Finished",
  "work.notFinished": "Still to do",
  "work.photo": "Photo",
  "work.when": "When",
  "work.note": "Note",
  "work.saved": "Saved",
  "milk.destination": "Where did it go?",
  "milk.bulk": "Bulk tank",
  "milk.calves": "Calves",
  "milk.discard": "Poured away",
  "milk.house": "Farm or house use",
  "milk.withdrawal":
    "Under withdrawal — this milk cannot go to the tank or the house",
  "milk.withdrawalShort": "Withdrawal",
  "milk.forced":
    "Under withdrawal — recorded as poured away, not sent to the tank",
  "milk.difference": "The tank is {liters} L away from the cows",
  "milk.matched": "The tank matches the cows",
  "mismatch.hint":
    "Milkings where the bulk tank and the cows' figures are further apart than the farm allows. Correct the figure on the work and it leaves this list.",
  "mismatch.none": "No recorded discrepancies awaiting review",
  "mismatch.tank": "Bulk tank reading",
  "mismatch.cows": "The cows, added up",
  "mismatch.col.difference": "Difference",
  "mismatch.eachCow": "Each cow",
  "mismatch.openWork": "Open the work",
  "milk.flagged": "The manager will look at this",
  "alerts.title": "Alerts",
  "alerts.bell": "Alerts: {count} waiting",
  "alerts.bellNone": "Alerts: nothing waiting",
  "alerts.none": "Nothing to tell you now",
  "alerts.withdrawalEnding": "{tag} — her milk withdrawal is ending",
  "animals.milkHeldUntil": "Milk held until {date}",
  "animals.meatHeldUntil": "Fit for sale from {date}",
  "animals.withdrawalWas": "The doses alone said {date}",
  "animals.withdrawalShortened": "Shortened by the vet: {reason}",
  "withdrawal.shorten": "Shorten the withdrawal",
  "withdrawal.milkUntil": "Milk held until",
  "withdrawal.meatUntil": "Meat held until",
  "withdrawal.reason": "Why it is being shortened",
  "withdrawal.shortened": "Withdrawal shortened",
  "withdrawal.endNow": "Empty the box to end it now",
  "home.meatWithdrawal": "Held back from sale",
  "home.lowStock": "Feed running low",
  "home.lowStockLine": "{feed}: {onHand} {unit} left, below {threshold}",
  "home.openList": "Open the full list",
  "alerts.dismiss": "Got it",
  "alerts.instanceOverdue": "{sop} in {pen} is late",
  "alerts.instanceEscalated":
    "{sop} in {pen} has been late for {hours, plural, one {# hour} other {# hours}}",
  "alerts.instanceSentBack": "{sop} in {pen} was sent back: {reason}",
  "work.overdue": "Late",
  "work.putOff": "Again — put off before",
  "work.aboutTag": "Tag {tag}",
  "work.restWell": "The other {count} are well",
  "work.restWellTitle": "Write the other {count} down as well?",
  "work.restWellBody":
    "Each animal not yet looked at is written down as “{reason}”. Walk the whole pen first.",
  "work.restWellConfirm": "Yes, all well",
  "work.doseOf": "Dose {number} of {of}",
  "work.putOffSince": "Again — first put off {day}",
  "work.releaseOwesDoses":
    "Still owed: {doses} — he cannot be let out until it is given, or the vet writes why it is not needed",
  "work.overdueTitle": "Late work",
  "work.overdueNone": "Nothing is late",
  "work.lateFor": "Late by {hours, plural, one {# hour} other {# hours}}",
  "work.counted": "Counted",
  "work.countReason": "Why it differs",
  "signOff.tab": "Sign-off",
  "signOff.none": "Nothing to check",
  "signOff.approve": "Approve",
  "signOff.yoursToBeChecked": "Yours — somebody else checks it",
  "signOff.sendBack": "Send back",
  "signOff.reason": "What needs doing again?",
  "signOff.missed": "Close as missed",
  "signOff.closeSelected":
    "{count, plural, one {Close # as missed} other {Close # as missed}}",
  "signOff.selectAll": "Select all {count}",
  "signOff.piledUp":
    "{count, plural, one {# piece of work is} other {# pieces of work are}} from yesterday or before. Record what was done, and close the rest together.",
  "signOff.selectPiled": "Select these",
  "signOff.closedMany":
    "{count, plural, one {# piece of work closed} other {# pieces of work closed}}",
  "signOff.couldNot":
    "{count, plural, one {# could not be closed and is} other {# could not be closed and are}} still on the list",
  "signOff.missedManyHint":
    "They are closed undone, and the same reason is kept with each.",
  "signOff.missedWhy": "Why was it not done?",
  "late.offer":
    "When work was not written in the app on time, write several days of it from the paper at once — feed, milk, doses.",
  "late.writeUp": "Write up late",
  "late.title": "Writing up late",
  "late.hint":
    "Write several days of work from the paper at once. Each piece is written on the day it fell due, so its cost falls on the animals in the pen then, and in the right month.",
  "late.pen": "Pen",
  "late.everyPen": "Every pen",
  "late.from": "First day",
  "late.to": "Last day",
  "late.show": "Show open work",
  "late.closedAlready":
    "In these days, already written: {finished}; closed as missed or called off: {missed}.",
  "late.none": "No open work in these days.",
  "late.pieces": "open: {count}",
  "late.forAll": "Once for every day",
  "late.emptyAnimal": "{step}: why an animal left empty is passed",
  "late.spread": "Share out a total",
  "late.spreadHint":
    "Write how much of a feed went out over the whole time and share it: each session gets its part by that day's ration and the animals standing. Any box can be changed after.",
  "late.total": "Total {name}",
  "late.spreadApply": "Share it out",
  "late.beyondReach": "Work this old is the owner's to write up.",
  "late.written": "Pieces of work written: {count}",
  "late.send": "Send what is written ({count})",
  "refusal.lateNeedsAPhoto":
    "This work needs a photo, so it cannot be written from the paper",
  "refusal.lateNotForThisWork":
    "This work cannot be written up with others; open it and write it on its own",
  "refusal.lateNotDueYet": "This work has not fallen due yet",
  "refusal.lateBeyondReach": "Work this old is the owner's to write up",
  "refusal.lateWorkIncomplete": "Not every box is filled",
  "refusal.lateDaysBackwards": "The last day comes before the first",
  "refusal.lateTooManyDays": "No more than two months at once",
  "refusal.lateEntry":
    "Something on the farm changed meanwhile; open the work and look",
  "refusal.notFound": "The work was not found",
  "direct.milk.write": "Write milking",
  "direct.milk.title": "Write milking directly",
  "direct.milk.hint":
    "Write a pen's morning or evening milking without the Playbook: each cow's liters, and the tank's total. The cows in milk that stood in the pen that day are shown; for a cow left empty, choose why she was passed.",
  "direct.milk.day": "Day",
  "direct.milk.session": "Milking",
  "direct.milk.chooseSession": "Choose the milking",
  "direct.milk.chooseWhy": "Choose a reason",
  "direct.milk.morning": "Morning",
  "direct.milk.evening": "Evening",
  "direct.milk.show": "Show the cows",
  "direct.milk.liters": "Liters",
  "direct.milk.why": "Why passed",
  "direct.milk.tank": "Tank total (liters)",
  "direct.milk.tankHint": "The cows add up to, in liters: {liters}",
  "direct.milk.none": "No cow in milk stood in this pen that day.",
  "direct.milk.playbookOpen":
    "The Playbook's milking is open then — write it there.",
  "direct.milk.milkedAlready": "This milking is written already.",
  "direct.milk.notCome": "This milking has not come yet.",
  "direct.milk.written": "Milking written",
  "refusal.milkedThatSessionAlready":
    "This pen's milking then is written already",
  "refusal.milkingWorkOpen":
    "The Playbook's milking is open then; write it there",
  "refusal.cowNotMilkedThere": "A cow was not in milk in this pen then",
  "refusal.noCowInMilkThen": "No cow in milk stood in this pen then",
  "direct.feed.write": "Write feeding",
  "direct.feed.title": "Write feeding directly",
  "direct.feed.hint":
    "Write what a pen was fed each day without the Playbook — one day or a whole month. Each day starts at its ration's full day; write what was really given. Each day is written on its own date, and its cost falls on the animals that stood in the pen that day.",
  "direct.feed.choosePen": "Choose a pen",
  "direct.feed.show": "Show the days",
  "direct.feed.animals": "Animals: {count}",
  "direct.feed.fedAlready": "This day's feeding is written already.",
  "direct.feed.playbookOpen":
    "The Playbook's feeding is open this day — write it there.",
  "direct.feed.noRation": "The pen had no ration that day.",
  "direct.feed.none": "Nothing to write on these days",
  "direct.feed.send": "Write days: {count}",
  "direct.feed.written": "Days of feeding written: {count}",
  "refusal.fedThatDayAlready": "This pen's feeding that day is written already",
  "refusal.feedingWorkOpen":
    "The Playbook's feeding is open that day; write it there",
  "refusal.directDayNotCome": "That day has not come yet",
  "refusal.directEntry":
    "Something on the farm changed meanwhile; show the days again",
  "direct.count.stockCount": "Write a stock count",
  "direct.count.medicineCount": "Write a medicine count",
  "direct.count.headCount": "Write a head count",
  "direct.count.cashCount": "Write a cash count",
  "direct.count.stockCountHint":
    "Weigh what is really in the store of each feed. Give a reason where it differs from the book.",
  "direct.count.medicineCountHint":
    "Count how many doses of each medicine are really there. Give a reason where it differs from the book.",
  "direct.count.headCountHint":
    "Write how many animals stand in each pen that was counted. A pen left empty is not written.",
  "direct.count.cashCountHint":
    "Count the farm's cash in your own hand. The count is taken as right.",
  "direct.count.day": "Day",
  "direct.count.time": "Time",
  "direct.count.dose": "doses",
  "direct.count.head": "head",
  "direct.count.cash": "Cash in hand",
  "direct.count.note": "Why, if it is over or short",
  "direct.count.notCome": "That time has not come yet.",
  "direct.count.playbookOpen":
    "The Playbook's count is open that day — write it there.",
  "direct.count.penOpen": "Open in the Playbook — write it there",
  "direct.count.nothing": "Nothing to count",
  "direct.count.written": "Count written",
  "direct.count.pensWritten": "Pens counted: {count}",
  "direct.count.pensRefused": "Not written: {pens}",
  "refusal.countTimeNotCome": "That time has not come yet",
  "refusal.countWorkOpen":
    "The Playbook's count is open that day; write it there",
  "refusal.countedThenAlready": "The count at that time is written already",
  "signOff.subtitle":
    "Work waiting for your check, entries that need a decision, and work that has gone late.",
  "signOff.col.work": "Work",
  "signOff.col.where": "Where",
  "signOff.col.due": "Was due",
  "signOff.col.late": "How late",
  "signOff.sendBackHint":
    "It goes back to whoever did it, with what you write here.",
  "signOff.missedHint":
    "The work is closed without being done; your reason stays with it in the record.",
  "signOff.approved": "Approved",
  "signOff.selected": "{count} selected",
  "signOff.approveSelected": "Approve {count}",
  "signOff.approveClean":
    "Approve {count, plural, one {the # clean one} other {the # clean ones}}",
  "signOff.approveCleanHint":
    "Clean: done on time, nothing flagged, nothing skipped but animals passed as well.",
  "signOff.line.passedWell": "{count} well",
  "signOff.line.tankOver":
    "tank {liters} L, {difference} L over what the cows gave",
  "signOff.line.tankUnder":
    "tank {liters} L, {difference} L under what the cows gave",
  "signOff.line.tankEven": "tank {liters} L, as the cows gave",
  "signOff.line.shortFed": "{percent}% short-fed",
  "signOff.line.outOfRange":
    "{count, plural, one {# figure} other {# figures}} out of range",
  "signOff.line.flagged": "Flagged",
  "common.clearSelection": "Clear",
  "signOff.approvedMany":
    "{count, plural, one {# approved} other {# approved}}",
  "signOff.select": "Select {work}",
  "signOff.sentBack": "Sent back",
  "signOff.closedMissed": "Closed as missed",
  "correct.why": "Why is it being changed?",
  "correct.whyMissing": "Say why it is being changed.",
  "correct.nothingChanged": "Nothing has been changed that can be saved yet.",
  "correct.save": "Save correction",
  "correct.open": "Correct",
  "correct.saved": "Corrected — the original stays in the trail",
  "correct.hint":
    "Change what is wrong. The original stays readable in the audit trail beside this correction.",
  "correct.sale": "Correct this sale",
  "correct.dispatch": "Correct this dispatch",
  "correct.purchase": "Correct this purchase",
  "correct.soldAt": "When she left",
  "correct.registration": "Void this registration",
  "correct.whatSheIs": "Put what she is right",
  "correct.whatSheIsHint":
    "Her sex, breed, birth date or dam, as she really is. Her sex stays as it is once her breeding or a calf of hers rests on it.",
  "correct.damTag": "Her dam's tag (empty if not known)",
  "correct.void": "Written against the wrong animal",
  "correct.voidSale": "Void this sale: she comes back as she was",
  "correct.voidPaymentWhy":
    "Written twice, against the wrong buyer, or for the wrong kind",
  "correct.voidPayment":
    "Void this payment: what he owes is read again without it",
  "correct.voidDeath": "Void this death: she comes back as she was",
  "correct.keep": "Keep it",
  "correct.arrival": "Correct this arrival",
  "correct.intake": "Correct what she cost",
  "correct.receivablePayment": "Correct this payment",
  "correct.writeOff": "Correct this write-off",
  "correct.abortion": "Correct this abortion",
  "correct.buyingTrip": "Correct this outing",
  "correct.sellingTrip": "Correct this selling day",
  "correct.calving": "Correct the expected calving",
  "correct.side": "Move to the other side",
  "correct.sideHint":
    "A bull calf to fattening, or an animal wrongly put on a side. She keeps her tag number.",
  "correct.toSide": "To which side",
  "correct.toPen": "Into which pen",
  "correct.buyer": "Buyer's name",
  "animals.manageHint":
    "Her photo, where she stands, her State and her tag — each change in the audit trail.",
  "pregnancy.expectedOn": "Expected to calve on",
  /** Whose animal she is, put right inside the Correction Window — a slip at the livestock market, where she was
   *  written to the wrong purse. The Farm owning her is an answer, not the absence of one. */
  "correct.whoseSheIs": "Whose she is",
  "correct.theFarmsOwn": "The farm's own",
  "correct.windowForTheFarm":
    "She was on {venture}'s target window; as the farm's own, say when the farm sells her.",
  "correct.seller": "Seller's name",
  "correct.windowOwn":
    "A {role} may put their own entry right for {span} after making it",
  "correct.windowAny":
    "A {role} may put an entry right for {span} after it was made",
  "correct.spanHours": "{hours, plural, one {# hour} other {# hours}}",
  "correct.spanDays": "{days, plural, one {# day} other {# days}}",
  "correct.notTheirs": "That is not yours to correct",
  "refusal.changedSince":
    "Someone corrected this since you opened it. Open it again to see what it says now.",
  "refusal.nothingToCorrect":
    "Nothing was changed, so there is nothing to correct",
  "review.title": "Needs review",
  "review.none": "Nothing waiting",
  "review.resolve": "Close this",
  "review.weightIsRight": "The weight on the scale is right",
  "review.resolution": "What did you decide?",
  "review.resolveHint":
    "Write what you decided; it is kept with the record, and nothing is removed.",
  "review.resolved": "Closed",
  "review.col.what": "What happened",
  "review.col.raised": "Raised",
  "review.col.why": "Reason given",
  "review.corrected_after_sign_off":
    "An entry was corrected after it was signed off",
  "review.irreversible_effect":
    "A correction changed something that cannot be undone",
  "alerts.needsReview": "{what}: needs a look",
  "alerts.needsReviewWork": "{sop} in {pen}",
  "review.late_entry":
    "An entry arrived after the world it described had changed",
  "review.sync_gap": "A phone's entries are missing between two that arrived",
  "review.clock_skew": "A phone's clock is far out from the farm's",
  "review.held.step_completion": "A step",
  "review.held.completion_photo": "A step's photo",
  "review.held.instance_claim": "Taking the work",
  "review.held.instance_complete": "Finishing the work",
  "review.held.animal_move": "A move",
  "review.held.observation": "A sighting",
  "review.held.step_correction": "A step put right",
  "review.held.animal_photo": "An animal's photo",
  "review.held.direct_feeding": "A pen's day of feeding",
  "review.held.direct_milking": "A pen's milking",
  "review.heldBy": "by {name}",
  "review.takeIn": "Take it in",
  "review.takeInHint":
    "It is written as it was entered, under the person who did it and at the time they did it. Say why you are sure it was done.",
  "review.takeInLabel": "How do you know it was done?",
  "review.takenIn": "Taken into the records",
  "review.oldestOf":
    "The oldest {shown} of {waiting} waiting. Close these, and the next come up.",
  "common.notKept": "No signal, and this is not kept on this phone",
  "common.notKeptHint":
    "Opened once with signal, it can be read later without.",
  "outbox.stillHere":
    "It is kept on this phone and not lost. It is sent by itself when there is signal.",
  "outbox.noSignal": "No signal",
  "outbox.noSignalHeld": "No signal, {count} kept",
  "outbox.writeOn": "Sent later",
  "outbox.allSent": "Nothing waiting to send",
  "outbox.herdFresh": "Herd refreshed {ago}",
  "nav.group.today": "Today",
  "nav.group.herd": "Herd",
  "nav.group.health": "Health",
  "nav.group.milkFeed": "Milk and feed",
  "nav.group.money": "Money and investment",
  "nav.group.compliance": "Compliance",
  "nav.group.admin": "Administration",
  "nav.more": "More",
  "nav.menu": "Menu",
  "theme.label": "Appearance",
  "theme.light": "Light",
  "theme.dark": "Dark",
  "theme.system": "Match this device",
  "shell.farm": "Farm",
  "shell.skip": "Skip to content",
  "outbox.pending": "{count} waiting to send",
  "outbox.pendingSince": "{count} waiting since {at}",
  "outbox.waitsForYou":
    "{count} still waiting to send. They go when you sign in on this device again",
  "outbox.synced": "Last sent {ago}",
  "outbox.never": "Not sent yet",
  "outbox.signedOut": "Sign in again to send what is waiting",
  "outbox.rejected": "{count} the farm sent back",
  "outbox.retry": "Try again",
  "outbox.pinAgain": "PIN needed",
  "outbox.enterPin": "Enter PIN",
  "outbox.signIn": "Sign in",
  "outbox.heldTitle": "Sent back",
  "outbox.heldNone": "Nothing sent back",
  "outbox.heldHint":
    "What the farm could not take from this phone. Check its saved values, correct them, and resend. Remove an entry from the phone's list after dealing with it another way.",
  "outbox.reviewedTitle": "Awaiting review",
  "outbox.reviewedNone": "Nothing waiting",
  "outbox.reviewedHint":
    "The farm accepted these; a manager's review is still pending. Removing them from this phone's list leaves the farm's review in place.",
  "outbox.discard": "Remove from this phone's list",
  "outbox.discardTitle": "Remove this rejected entry from the phone?",
  "outbox.discardHint":
    "Only remove it after dealing with it another way. It will no longer be available here to edit and resend. This does not complete the work or change the farm's records.",
  "outbox.keepEntry": "Keep the entry",
  "outbox.discardFailed":
    "The entry could not be removed. Check the phone's storage and try again.",
  "outbox.awaitingReview": "{count} awaiting review",
  "outbox.rejectedShort": "Returned: {count}",
  "outbox.reviewedShort": "Review: {count}",
  "outbox.heldCounts": "Returned: {rejected} · Review: {reviewed}",
  "outbox.recover": "Correct and resend",
  "outbox.resend": "Save and resend",
  "outbox.recoveryHint":
    "Check the saved values. The original recording time, {when}, and author will stay with this entry. With no signal, it will wait safely on this phone.",
  "outbox.recoveryAlready":
    "This entry was already resubmitted. The previously saved version stays in use.",
  "outbox.recoveryQueued":
    "Saved on this phone; it will send when there is signal",
  "outbox.recoveryAuthor":
    "The person who recorded this must sign in to correct and resend it.",
  "outbox.recoveryGone":
    "This entry has already been dealt with. Close this form and check the list.",
  "outbox.recoverySending":
    "A related entry is being sent. Wait for syncing to finish, then try again.",
  "outbox.recoveryPhotos":
    "An original photo is missing. Add it again before resending this entry.",
  "outbox.recoveryOldPen": "Previous pen unavailable — choose a pen",
  "outbox.recoveryCurrent": "Current farm record",
  "outbox.recoveryCorrection":
    "Your proposed correction is shown below. Check it against the current work before saving; the farm will check whether you can still correct it.",
  "outbox.recoveryContext":
    "The original work or one of its items is unavailable. Keep this entry and ask the manager to check it.",
  "outbox.recoveryClaim": "Resend your request to start this work?",
  "outbox.recoveryFinish": "Resend your request to finish this work?",
  "outbox.entered": "What was entered",
  "outbox.ticked": "Ticked",
  "outbox.notTicked": "Not ticked",
  "outbox.late":
    "The farm had moved on before this arrived, so the manager will look at it",
  "outbox.wrong": "The farm could not take this as it was written",
  "outbox.notYours": "This was not yours to record",
  "settings.subtitle":
    "What you set for yourself: whether this device tells you things, and the number the farm may text.",
  "backups.subtitle":
    "Whether the farm's records are being copied off this machine, and whether its own clock is running.",
  "schedule.lastRan": "The farm's schedule last ran at {when}",
  "schedule.notYet": "The farm's schedule has not run since the server started",
  "schedule.failing":
    "The server failed to answer {count, plural, one {# call} other {# calls}} in the last hour",
  "schedule.failingWhat":
    "The phones keep what they record until it answers again. The reason is in the server's log: journalctl -u openfarm.",
  "schedule.what":
    "Every five minutes the server raises the day's work, tells people about late work and ending withdrawals, and carries the digest.",
  "backups.never": "No copy has ever worked",
  "backups.stale":
    "No copy for {nights, plural, one {# night} other {# nights}}",
  "backups.ok": "Worked",
  "backups.failed": "Failed",
  "backups.running": "Being taken",
  "backups.kind.nightly": "Nightly",
  "backups.kind.monthly": "Monthly",
  "backups.kind.manual": "By hand",
  "backups.why.dump": "The database could not be copied or encrypted",
  "backups.why.upload": "The copy could not be sent off the machine",
  "backups.why.tooSmall": "The copy came out too small to be the farm",
  "backups.why.notPruned": "Taken, but old copies were not deleted",
  "backups.none": "Nothing recorded yet",
  "backups.col.kind": "Kind",
  "backups.col.result": "Result",
  "backups.kpi.lastGood": "Last good copy",
  "backups.kpi.never": "Never",
  "backups.kpi.schedule": "The farm's schedule",
  "backups.kpi.running": "Running",
  "backups.kpi.stopped": "Needs a look",
  "backups.kpi.failed": "Failed copies",
  "backups.kpi.failedHint":
    "{count, plural, one {Of the last try} other {Of the last # tries}}",
  "backups.history": "Every copy tried",
  "backups.historyWhy": "Newest first, failures included.",
  "backups.drill.title": "Restore drill",
  "backups.drill.why":
    "Once a quarter a copy is restored on a scratch server and checked in the app, as the runbook says. Written down whether or not it went well.",
  "backups.drill.dueOn": "The next drill is due on {day}.",
  "backups.drill.overdue": "The drill was due on {day}",
  "backups.drill.overdueWhat":
    "Restore last night's copy, check it, and write the drill down here.",
  "backups.drill.noCopy":
    "No copy has worked yet, so there is nothing to restore.",
  "backups.drill.doneBy": "{day}, done by {name}",
  "backups.drill.writtenBy": "Written down by {name}",
  "backups.drill.who": "Done by",
  "backups.drill.whoMe": "Me",
  "backups.drill.puttingRight": "Is this putting one right?",
  "backups.drill.puttingRightHint":
    "A drill written down wrong is put right by this one in its place.",
  "backups.drill.anotherDrill": "No, a drill of its own",
  "backups.drill.theDrillOf": "It puts right the drill of {day}",
  "backups.drill.refused.alreadyPutRight":
    "That drill has already been put right",
  "refusal.drillDoneByWhoRunsTheFarm":
    "A drill is done by whoever was the owner or a manager that day",
  "backups.drill.copyWas": "Copy restored: {copy}",
  "backups.drill.wentWell": "Went well",
  "backups.drill.wentBadly": "Did not go well",
  "backups.drill.none": "No drill written down yet",
  "backups.drill.record": "Write down a drill",
  "backups.drill.recordWhy":
    "The day it was done, how it went, the copy restored and what was checked.",
  "backups.drill.doneOn": "Done on",
  "backups.drill.how": "How it went",
  "backups.drill.backupUsed": "Copy restored",
  "backups.drill.backupUsedHint": "Its day, or its file's name",
  "backups.drill.note": "Note",
  "backups.drill.noteHint":
    "What was checked, and, if it did not go well, what was missing",
  "backups.drill.save": "Write it down",
  "backups.drill.saved": "The drill is written down",
  "backups.drill.refused.notDoneYet": "A drill is written down once it is done",
  "backups.drill.refused.whatWentWrong":
    "A drill that did not go well says what went wrong",
  "common.print": "Print",
  "common.notFound": "Not found",
  "sop.effect.weigh_in": "Weigh-in",
  "weighIn.title": "Weigh-ins",
  "weighIn.flagged": "Queried",
  "review.implausible_weight": "A weight that changed more than it could",
  "weighIn.by": "Weighed by {name}",
  "weighIn.col.weight": "Weight",
  "weighIn.col.by": "Weighed by",
  "weighIn.record": "Add a weigh-in",
  "weighIn.recordHint":
    "A reading from the farm's paper, with the day it was taken: for an animal weighed before she was in the app. The scale round still records its own.",
  "weighIn.weighedAt": "When she was weighed",
  "weighIn.weightKg": "Weight (kg)",
  "weighIn.correct": "Correct this weigh-in",
  "weighIn.voidWhy": "Typed against the wrong animal, or never taken",
  "weighIn.voidIt": "Take it off her record",
  "weighIn.recorded": "Weigh-in added",
  "weighIn.recordedFlagged":
    "Weigh-in added and queried: it changed more than she could have",
  "refusal.weighedInTheFuture":
    "An animal cannot have been weighed on a day that has not come yet",
  "refusal.movedAfterSheLeft": "She had left the farm by that day",
  "refusal.askedInTheFuture": "They cannot have asked on a day still to come",
  "refusal.erasedAsAnInvestor":
    "They became an investor. Erase their data from their own page",
  "refusal.applicationStillWaiting":
    "Their application is waiting for your answer. Decline it first",
  "refusal.weighedBeforeBorn":
    "An animal cannot have been weighed before she was born",
  "refusal.weighedBeforeArrival":
    "An animal cannot have been weighed here before she arrived",
  "refusal.managerOnly": "This is the manager's to record",
  "refusal.noSuchBull": "There is no bull with that tag on this farm",
  "refusal.serviceNeedsTechnician": "Write who served her for an AI service",
  "refusal.serviceOfAMale": "Only a cow is served",
  "service.title": "Services",
  "service.ai": "AI",
  "service.natural": "Natural",
  "service.sire": "Sire",
  "service.servedBy": "Served by {name}",
  "service.afterHeat": "After the heat of {when}",
  "service.col.method": "Method",
  "service.col.servedBy": "Served by",
  "sop.effect.service": "Service",
  "sop.effect.pregnancy_check": "Pregnancy check",
  "sop.effect.dry_off": "Dries the cow off",
  "sop.effect.release":
    "Lets the animal out of quarantine, to the pen that suits his weight",
  "sop.effect.wean":
    "Weans the calf: a heifer stays on the dairy side, a bull calf goes to the fattening pen chosen",
  "sop.effect.stays": "Stays as a heifer",
  "sop.effect.calving": "Calving",
  "sop.effect.stock_count": "Counts the store",
  "sop.effect.medicine_count": "Counts the medicine",
  "sop.effect.head_count": "Counts the pen against the register",
  "sop.effect.cash_count": "Counts the cash in hand",
  "sop.effect.lot_number": "The vial's lot Number, once for the campaign",
  "abortion.title": "Abortions",
  "abortion.stage": "{months, plural, one {# month} other {# months}} along",
  "abortion.when": "When",
  "abortion.stageMonths": "How many months along",
  "abortion.note": "Vet's note",
  "abortion.voidIt":
    "Take it away: it was not hers. Her pregnancy is found again with a check",
  "abortion.record": "Record an abortion",
  "abortion.recorded": "Abortion recorded",
  "refusal.abortionOfACowNotCarrying":
    "She is not carrying, so there is no pregnancy to lose",
  "repeatBreeder.title": "Cows that will not settle",
  "repeatBreeder.failedAttempts":
    "{count, plural, one {# heat} other {# heats}} served that did not take",
  "repeatBreeder.lastAnswer": "Last decided: {decision} — {note}",
  "repeatBreeder.decision": "Decision",
  "repeatBreeder.why": "Why",
  "repeatBreeder.answer": "Record the decision",
  "repeatBreeder.why.checked_negative": "the vet found her empty",
  "repeatBreeder.why.back_in_heat": "back in heat",
  "repeatBreeder.answered": "Decision recorded",
  "refusal.notARepeatBreeder": "She is not waiting for a decision",
  "refusal.abortedInTheFuture": "An abortion cannot be later than now",
  "refusal.abortedBeforeSheWasServed":
    "An abortion cannot be earlier than the service it ends",
  "repeatBreeder.serve_again": "Serve her again",
  "repeatBreeder.treat": "Treat her first",
  "repeatBreeder.cull": "Cull her",
  "calving.title": "Calvings",
  "calving.dam": "Mother",
  "calving.lactation": "Lactation {number}",
  "milk.herLactationHint":
    "What she has given in it, over the {days, plural, one {# day} other {# days}} she was milked here.",
  "milk.inAll": "In all",
  "milk.perDay": "A day, on average",
  "milk.lately": "A day, this last week",
  "milk.bestDay": "Her best day",
  "calving.stillborn": "stillborn",
  "calving.ease.unassisted": "Unassisted",
  "calving.ease.assisted": "Assisted",
  "calving.ease.vet": "With the vet",
  "calving.col.ease": "How it went",
  "calving.col.lactation": "Lactation",
  "refusal.staffOrManagerOnly":
    "A calving is recorded by barn staff or the manager",
  "refusal.calvingOfACowNotInCalf": "She is not a cow who calves",
  "refusal.calvingOfAMale": "A bull does not calve",
  "refusal.calvedInTheFuture": "A calving cannot be later than now",
  "sop.trigger.registrationRenewal": "the registration coming up for renewal",
  "sop.trigger.licenseRenewal": "a license coming up for renewal",
  "sop.trigger.beforeCalving": "Before a cow's expected calving",
  "sop.trigger.farmTimed": "The farm's days, set once for every cow",
  "sop.trigger.everyMonths": "A campaign coming round",
  "sop.trigger.months": "Months between",
  "sop.trigger.monthsSaid":
    "{months, plural, one {Every month} other {Every # months}}, from each animal's last dose",
  "calvingLead.dry_off": "Dry-off lead",
  "calvingLead.calving_prep": "Calving-prep lead",
  "refusal.expectedCalvingNeeded":
    "A Pregnant Heifer needs the day she is expected to calve",
  "refusal.expectedCalvingPassed": "That day has already gone",
  "refusal.expectedCalvingTooFar":
    "No cow calves further off than a whole gestation",
  "refusal.expectedCalvingWithoutPregnancy":
    "Only a cow in calf is expected to calve",
  "refusal.calvingIsDerived":
    "This day comes from her service; correct the service or the check",
  "refusal.dryOffOfACowNotInMilk": "Only a cow in milk is dried off",
  "refusal.noCalvingExpected": "She is not expected to calve",
  "event.service":
    "A cow is served (the check falls due the farm's days later)",
  "refusal.vetOnly": "This is the vet's to record",
  "refusal.checkWithoutAService":
    "A pregnancy check is recorded on the work her latest service raised",
  "refusal.differenceNeedsReason": "Say why a count differs from the store",
  "refusal.countIncomplete": "Count every feed in the store",
  "pregnancy.title": "Pregnancy checks",
  "pregnancy.positive": "Carrying",
  "pregnancy.negative": "Not carrying",
  "pregnancy.ofService": "Of the service on {when}",
  "pregnancy.col.result": "Result",
  "pregnancy.col.servedOn": "Served on",
  "pregnancy.expectedCalving": "Expected calving: {when}",
  "pregnancy.failedAttempts": "Heats served that did not take: {count}",
  "heat.work": "AI work",
  "heat.title": "Heats",
  "heat.seen": "Seen in heat",
  "nav.intake": "Intake",
  "intake.title": "How it arrived",
  "intake.seller": "Seller",
  "intake.price": "Purchase price",
  "intake.market_toll": "Market toll",
  "intake.trip": "Came home on",
  "intake.groupTrip": "The outing",
  "intake.groupTripHint":
    "What the day cost beyond the animals themselves. Write it up once; every animal that came home on the lorry carries an equal share.",
  "intake.tripLivestockMarket": "Where it went",
  "intake.tripBroker": "Broker",
  "intake.tripTransport": "Lorry home",
  "intake.tripKeep": "Food and lodging",
  "intake.recordTrip": "Record the outing",
  "intake.tripRecorded":
    "The outing is written up, and this arrival came home on it",
  "intake.pastTrips": "Buying outings lately",
  "intake.cameHome": "{count} came home",
  "intake.broughtNothing": "Brought nothing home",
  "intake.newTrip": "New outing",
  "intake.noTrip": "No outing — bought at the farm gate",
  "intake.owner": "Whose animal she is",
  "intake.ownerHint":
    "The venture whose money bought her. Only a venture that is buying may take one in.",
  "intake.ownerOnFloats":
    "Whose money bought her on this outing: the farm's, or a venture whose float went on it. A venture's bull is bought only with its own float.",
  "intake.ownerFromFarmFloat":
    "This outing went to the livestock market on the farm's own money, so she is the farm's.",
  "intake.ownerUnfundedTrip":
    "No venture's float went on this outing, so she is the farm's. To buy her for a venture, first draw that venture's float for this outing from its page, or choose no outing and pay from the venture's account by bank.",
  "intake.farmFloat": "on the farm's money",
  "intake.paidFromTheAccount": "Paid from the venture account by bank",
  "intake.reference": "Check or transfer number",
  "intake.paidOn": "Day the bank moved it",
  "intake.ventureAtTheGate":
    "A venture's bull bought with no outing is the owner's to take in: it is paid from the venture account by bank.",
  "intake.theFarms": "The farm's own",
  "intake.weight": "Weight on arrival",
  "intake.age": "Estimated age",
  "intake.targetWeight": "Target weight",
  "intake.targetWindow": "Target window",
  "intake.money": "{amount} {currencySum}",
  "intake.kg": "{kg} kg",
  "intake.months": "{months, plural, one {# month} other {# months}}",
  "intake.pen": "Pen",
  "intake.penHint": "It starts in quarantine, in a quarantine pen.",
  "intake.arrivedAt": "When she came",
  "intake.arrivedAtHint": "Leave empty if she came off the lorry just now",
  "intake.noQuarantinePen":
    "The farm has no quarantine pen marked yet — a bought animal comes in only through one. Mark a pen as a quarantine pen first.",
  "intake.markAQuarantinePen": "Go to sheds and pens",
  "intake.floatLeft": "Left of {venture}'s float on this outing: {left}",
  "intake.floatTooShort":
    "{venture}'s float on this outing has only {left} left: she will be refused until more is sent from the venture's page.",
  "intake.manyTargetFarms": "Farm's target",
  "intake.manyTargetNote":
    "Each animal's target weight is on her own row. Left blank, she is fed towards what the farm's rations suggest for her weight, shown in the empty box.",
  "intake.manyRowHeading": "Row",
  "intake.manyTitle": "The animals off this lorry",
  "intake.manyHint":
    "A row for each animal: her sex, price, toll, weight, age, breed and target weight. What the lorry shares is asked once, above.",
  "intake.manyRow": "Row {number}",
  "intake.manyRemove": "Take row {number} away",
  "intake.manyAdd": "Another animal",
  "intake.manyTotal": "Animals: {count} · all together {money}, tolls included",
  "intake.manyMode": "Several off one lorry",
  "intake.oneMode": "One at a time",
  "intake.manyTakeIn": "Take them all in",
  "intake.manyTaken": "Taken in: {tags}",
  "intake.manyRowRefused": "Row {row}: {why}",
  "intake.manyNoAccount":
    "A venture's animals bought with no outing are each paid by their own transfer: take them in one at a time.",
  "intake.knownSeller":
    "A seller the farm buys from: last sold to it on {date}. Animals bought from him: {count}",
  "intake.sellerName": "Seller's name",
  "intake.moreAboutSeller": "Seller's place and mobile",
  "intake.changeWindow": "Sell on other days than the next Eid",
  "intake.sellerPlace": "Seller's market or place",
  "intake.sellerPhone": "Seller's phone",
  "intake.windowStart": "Target window from",
  "intake.windowEnd": "Target window to",
  "intake.windowNote":
    "Left blank, the next Eid-ul-Adha is used; change it once the date is announced.",
  "intake.ventureWindow": "{from} – {to} — {venture}'s target window",
  "intake.ventureWindowNote":
    "A venture's animal is sold in the venture's target window; it moves only by an amendment its investors sign.",
  "intake.targetWeightNote":
    "Left blank, the farm's own target weight is used: no ration says what an animal this weight should gain.",
  "intake.suggested":
    "Your rations say {low}–{high} kg when the target window opens.",
  "intake.suggestedUsed": "Left blank, {kg} kg is used.",
  "intake.useSuggested": "Use {kg} kg",
  "intake.suggestedTarget": "{kg} kg — from your rations",
  "intake.photoLater":
    "The photo did not go up — take it again from the animal's page.",
  "intake.record": "Take it in",
  "intake.recordAndNext": "Take it in, then the next off this lorry",
  "intake.offThisLorry": "Taken in off this lorry so far",
  "intake.recordAndNextShort": "Take in, then next",
  "intake.doneWithTheLorry": "Done with this lorry",
  "intake.noPhoto": "No photo yet",
  "intake.subtitle":
    "A bought animal comes in: where it goes, who sold it, what it cost, and what it should weigh when it leaves.",
  "intake.groupAnimal": "The animal",
  "intake.groupSeller": "The seller",
  "intake.groupPrice": "Price, weight and age",
  "intake.groupTarget": "Target",
  "intake.recorded": "{tag} is on the farm",
  "intake.groupAnimalHint": "Which pen it goes into first, and what it is.",
  "intake.groupSellerHint":
    "A name is enough; the rest is what anyone remembers.",
  "intake.groupPriceHint":
    "What was paid, what the scale read off the lorry, and the age the seller gave.",
  "intake.groupTargetHint":
    "What it is being fed towards, and when the farm means to sell it.",
  "intake.lastBuys":
    "the farm's {animals, plural, one {# buy} other {# buys}} near this weight in the last {days, plural, one {# day} other {# days}} averaged {currencySign}{amount} per kg",
  "intake.lastBuysOver": "this one is {percent}% dearer",
  "intake.lastBuysUnder": "this one is {percent}% cheaper",
  "intake.lastBuysSame": "this one is about the same",
  "intake.perKg": "{currencySign}{amount} per kg",
  "intake.summary": "What will be recorded",
  "intake.summaryHint":
    "Check it against the seller's slip before taking it in.",
  "intake.farmsOwn": "The farm's own target weight",
  "intake.farmsTarget": "{kg} kg — the farm's own",
  "intake.nextEid": "{from} – {to} — the next Eid-ul-Adha",
  "eid.title": "Next Eid-ul-Adha",
  "eid.allDates": "All Eid-ul-Adha dates",
  "eid.basis.announced": "Announced",
  "eid.basis.expected": "Expected",
  "eid.basis.estimated": "Estimated",
  "eid.basisHint.announced": "The day the moon sighting committee announced.",
  "eid.basisHint.expected":
    "The day the farm's list expects. Write the day in once the moon sighting committee announces it.",
  "eid.basisHint.estimated":
    "Past the end of the farm's list, so this is the calendar's guess. Write the day in once it is announced.",
  "eid.daysToGo": "{days, plural, one {# day} other {# days}} to go",
  "eid.qurbaniOn": "Qurbani is on",
  "eid.announce": "Write in the announced day",
  "eid.announceHint":
    "The day the moon sighting committee announced for Eid. Animals taken in from now on are fed towards it.",
  "eid.announceDay": "Eid day",
  "eid.announced": "Eid day written in",
  "eid.behind":
    "{count, plural, one {# of the farm's animals is} other {# of the farm's animals are}} still aimed at an earlier day for this Eid",
  "eid.bringAlong": "Move them to the Eid's days",
  "eid.broughtAlong":
    "{count, plural, one {# animal} other {# animals}} moved to the Eid's days",
  "eid.inVentures":
    "{count, plural, one {# animal in a venture keeps its window} other {# animals in ventures keep their window}}: a venture's window moves only by an amendment its investors sign.",
  "eid.listSubtitle":
    "Every Eid the fattening side sells into: the day the farm is on for each, how it knows it, and the animals aimed at it. Write in the committee's day once it is announced.",
  "eid.of": "Eid-ul-Adha {year}",
  "eid.col.eid": "Eid",
  "eid.col.days": "The farm's days",
  "eid.col.expected": "Expected day",
  "eid.col.when": "When",
  "eid.next": "Next",
  "eid.over": "Over",
  "eid.correct": "Correct the day",
  "eid.withdraw": "Take the announcement back",
  "eid.withdrawTitle": "Take back the day announced for {eid}?",
  "eid.withdrawWhy":
    "The Eid goes back to the day expected, as if nobody had announced it. Animals already moved to the announced day stay there until you move them.",
  "eid.withdrawn": "Announcement taken back",
  "eid.aimedInVentures": "{count} in ventures",
  "eid.none": "No Eid to list",
  "refusal.notAnEid":
    "That day is no Eid-ul-Adha the farm expects. Check the year.",
  "refusal.eidNotAnnounced":
    "Nobody has written in the announced day for that Eid yet",
  "refusal.noEidAhead":
    "The farm has no Eid date that far ahead. Type the days to sell in.",
  "intake.stillNeeded": "Still to fill in",
  "intake.windowHalf":
    "Give both days of the target window, the first before the last — or leave both blank.",
  "intake.recent": "Recently taken in",
  "intake.recentHint":
    "The newest on the fattening side — check the animal in front of you has not already been written up.",
  "intake.recentEmpty": "Nothing taken in yet",
  "nav.fattening": "Fattening",
  "nav.fatteningGuide": "Fattening guide",
  "gain.guide.subtitle":
    "From setting up to the sale: where each piece of work is written, and what the app's answers mean.",
  "gain.guide.link": "How to use it",
  "gain.title": "Gain and projection",
  "gain.daysOnFeed": "Days on feed",
  "bodyCondition.title": "Body condition",
  "bodyCondition.short": "Condition {score}",
  "bodyCondition.up": "Up from {score}",
  "bodyCondition.down": "Down from {score}",
  "bodyCondition.same": "As before",
  "bodyCondition.hint":
    "Judged by eye at her weigh-ins, as she goes dry and when she calves, where somebody could judge it.",
  "gain.now": "Weighs now",
  "gain.sinceIntake": "Since intake",
  "gain.recent": "Lately",
  "gain.col.gain": "Gain",
  "gain.perDay": "{kg} kg/day",
  "gain.projected": "{kg} kg at Eid",
  "gain.onTrack": "Makes the target",
  "gain.behind": "Short of the target",
  "gain.needsTwo": "No two weights far enough apart yet — no rate",
  "gain.noneYet": "Not weighed yet",
  "gain.slowing": "Slower than before",
  "gain.empty": "Nothing on the fattening side yet",
  "gain.subtitle":
    "Who will make their target weight, and who will not — worked out from intake and weigh-ins, never typed.",
  "gain.emptyHint":
    "Animals appear here once they are taken in, or weaned onto the fattening side.",
  "gain.onSide": "On the fattening side",
  "gain.noRate": "No rate yet",
  "gain.all": "All",
  "gain.noneInFilter": "No animal in this group",
  "gain.col.standing": "Against the target",
  "gain.kpi.onSideHint": "In quarantine, fattening or ready for sale",
  "gain.kpi.behindHint": "At the rate they are gaining now",
  "gain.kpi.onTrackHint": "By the time their target window opens",
  "gain.kpi.noRateHint": "Weighed once, or not yet",
  "gain.filterPen": "Filter by pen",
  "gain.allPens": "All pens",
  "nav.ready": "Ready for sale",
  "ready.none": "Nothing is being suggested for sale",
  "ready.because.weight": "Reached its target weight",
  "ready.because.window": "Its target window has opened",
  "ready.confirm": "Yes, ready",
  "ready.confirmed": "{tag} is ready for sale",
  "ready.tick": "Choose {tag}",
  "ready.chosen": "{count, plural, one {# animal} other {# animals}} chosen",
  "ready.confirmMany":
    "Yes, {count, plural, one {# animal} other {# animals}} ready",
  "ready.confirmedMany":
    "{count, plural, one {# animal} other {# animals}} ready for sale",
  "ready.refusedMany":
    "{count, plural, one {# animal} other {# animals}} could not be made ready",
  "several.tooMany": "At most {max} at once: untick some",
  "ready.setAside": "Keep it longer",
  "ready.setAsideWhy": "Why it is staying",
  "ready.setAsideDone": "{tag} is staying for now",
  "ready.underWithdrawal": "Cannot be sold before {when}",
  "ready.col.why": "Why",
  "ready.subtitle":
    "The farm suggests, you decide: confirm an animal ready for sale, or keep it longer and say why.",
  "ready.noneHint":
    "An animal is suggested once it reaches its target weight or its target window opens.",
  "ready.windowClosed": "Its target window has passed",
  "ready.filter.weight": "Target weight",
  "ready.filter.window": "Target window",
  "ready.setAsideTitle": "Keep {tag} longer",
  "ready.setAsideHint":
    "Say why it is staying. The farm stops suggesting it until something new holds.",
  "ready.kpi.suggested": "Suggested",
  "ready.kpi.suggestedHint": "Waiting for your answer",
  "ready.kpi.confirmed": "Confirmed ready",
  "ready.kpi.confirmedHint": "{count} can be sold today",
  "ready.kpi.held": "Held by withdrawal",
  "ready.kpi.heldHint": "Cannot be confirmed or sold yet",
  "nav.sale": "Sales",
  "nav.trips": "Trips",
  "trips.subtitle":
    "Every outing to a livestock market, buying or selling, and what the day cost beyond the animals. A buying trip that brought nothing home is still written up: its cost is counted in that month's overheads.",
  "trips.buying": "Buying trips",
  "trips.selling": "Selling trips",
  "trips.sellingLink": "Selling trips →",
  "trips.buyingLink": "Buying trips →",
  "trips.newBuying": "New buying trip",
  "trips.noneBuying": "No buying trips yet",
  "trips.recorded": "The outing is written up",
  "nav.culling": "Culling",
  "nav.fertility": "Fertility",
  "fertility.subtitle":
    "How quickly the cows get back in calf over the last year, against what DLS asks of a dairy.",
  "fertility.calvingInterval": "Calving interval",
  "fertility.daysOpen": "Days open",
  "fertility.toFirstService": "Calving to first service",
  "fertility.conceptionRate": "Attempts that took",
  "fertility.ageAtFirstCalving": "Age at first calving",
  "fertility.days": "{days, plural, one {# day} other {# days}}",
  "fertility.months": "{months, plural, one {# month} other {# months}}",
  "fertility.target":
    "DLS: {low}–{high, plural, one {# day} other {# days}} · from {count}",
  "fertility.ofAttempts":
    "Of {count, plural, one {# Attempt} other {# Attempts}} whose outcome is known",
  "fertility.fromFirstCalvings":
    "From {count, plural, one {# first calving} other {# first calvings}}",
  "dryOff.title": "Dry-offs and dry periods",
  "dryOff.hint":
    "How long the cows stood dry before calving again, and how long they milked before it, over the last year. Only dry-offs recorded here count.",
  "dryOff.dryPeriod": "Dry period",
  "dryOff.lactationLength": "Milked before dry-off",
  "dryOff.target":
    "Aim {low}–{high, plural, one {# day} other {# days}} · from {count}",
  "dryOff.outside":
    "Dry periods outside {low}–{high, plural, one {# day} other {# days}}",
  "dryOff.outsideLine":
    "{days, plural, one {# day} other {# days}} dry after lactation {number}",
  "milk.herLactations": "Her lactations",
  "milk.herLactationsHint":
    "How long she milked in each, and how long she stood dry before the next calving.",
  "milk.calvedOn": "Calved {date}",
  "milk.driedOn": "Dried off {date}",
  "milk.inMilkNow": "In milk now",
  "milk.dryOffUnknown": "Dry-off not recorded",
  "milk.daysInMilkOf": "{days, plural, one {# day} other {# days}} in milk",
  "milk.daysDry": "{days, plural, one {# day} other {# days}} dry",
  "milk.daysDrySoFar":
    "dry for {days, plural, one {# day} other {# days}} so far",
  "heifers.title": "Heifers growing",
  "heifers.hint":
    "Each heifer not yet in calf, against the 250 kg DLS has her first served at — by 18 months for a cross, 30 for a deshi heifer — at the gain she has kept up. Those who will fall short first.",
  "heifers.col.age": "Age",
  "heifers.col.weight": "Last weighed",
  "heifers.col.gain": "Gain",
  "heifers.col.atService": "At service age",
  "heifers.behind": "Falling short",
  "heifers.reached": "Heavy enough",
  "heifers.onTrack": "On track",
  "heifers.notWeighed": "Not weighed yet",
  "heifers.atAge": "{kg} at {months}",
  "fertility.byMonth": "Month by month",
  "fertility.cows": "Each cow since she calved",
  "fertility.cowsHint":
    "Cows in milk or dry, the longest open first. Past 85 days open is past what DLS asks.",
  "fertility.attemptsCount":
    "{count, plural, one {# Attempt} other {# Attempts}} since",
  "fertility.col.month": "Month",
  "fertility.col.calved": "Calved",
  "fertility.col.attempts": "Attempts",
  "fertility.col.lastInterval": "Last interval",
  "nav.months": "Monthly report",
  "months.subtitle":
    "How the farm has done each month, over the last 12 months or a financial year you pick: its money, the milk against what the dairy cows cost, the fattening animals sold, and each venture against its plan.",
  "months.net": "In less out over the year",
  "months.yearAfterOverheads": "The farm after overheads, over the year",
  "months.whichYear": "Which months",
  "months.lastTwelve": "Last 12 months",
  "months.financialYear": "Financial year {year}",
  "months.financialYearSoFar": "Financial year {year}, so far",
  "months.yearNotBegun":
    "That financial year has not begun yet. Pick another one above.",
  "months.milkSold": "Milk sold over the year",
  "months.milkSoldHint": "{liters} L · a liter fetched {fetched}",
  "months.priceToFollowHint": "{liters} L price to follow, in no money here",
  "months.dairyCost": "What the dairy cows cost",
  "months.dairyCostHint": "{perLiter} a liter sent to bulk",
  "months.margins": "Margins on fattening sold",
  "months.marginsHint":
    "{count, plural, one {# animal sold} other {# animals sold}}",
  "months.nothingYet": "Nothing yet",
  "months.chartTitle": "In less out each month",
  "months.chartHint":
    "The farm's own money in less money out; a venture's money is its own.",
  "months.chartHintSoFar":
    "The farm's own money in less money out; a venture's money is its own. This month is so far.",
  "months.chartSaid": "{month}: cash in less out {net}",
  "months.tableTitle": "Each month",
  "months.tableHint":
    "Money is what moved in and out of the farm's purse. What a side cost is what its animals were fed, dosed and visited for in the month, whenever it was bought. The farm's own animals only: a venture's are on its own line below.",
  "months.col.month": "Month",
  "months.col.venture": "Venture",
  "months.col.planned": "Planned",
  "months.col.now": "Now: made or projected",
  "months.col.milk": "Milk sold",
  "months.col.dairyCost": "Dairy cows cost",
  "months.col.liter": "A liter fetched · cost",
  "months.col.perCow": "Per cow, a day",
  "months.col.sold": "Fattening sold · Margin",
  "months.col.fatteningCost": "Fattening cost",
  "months.col.overheads": "Overheads · a head a day",
  "months.cardOverheads": "Overheads {amount}, {perHead} a head a day",
  "months.cardCash": "In less out {net}: in {in} · out {out}",
  "months.yearOverheads":
    "Overheads over the year: {amount}, {perHead} a head a day over every animal here, the ventures' among them. Wages, rent and electricity: no side, season or venture above carries it.",
  "months.soFar": "so far",
  "months.one.title": "Monthly report — {month}",
  "months.one.subtitle":
    "How the farm did in one month, beside the month before: the farm's own money, the milk, fattening and overheads.",
  "months.one.whichMonth": "Which month",
  "months.one.line": "Figure",
  "months.one.money": "The farm's money",
  "months.one.moneyHint":
    "The cash is all the farm's own money that moved; the categories and sides are its income and expense, the month alone, and money outside the results is listed apart.",
  "months.one.byCategory": "Category",
  "months.one.bySide": "Side",
  "months.one.outsideTheResults": "Outside the results",
  "months.one.wholeFarm": "Whole farm",
  "months.one.noMoney": "No income or expense this month.",
  "months.one.dairy": "Dairy",
  "months.one.dairyHint":
    "Milk sold, what a liter fetched, and what the farm's own cows cost.",
  "months.one.litersSold": "Liters sold",
  "months.one.litersPriceToFollow": "Liters, price to follow",
  "months.one.pricedAfter": "Priced after the month ended",
  "months.one.fetchedPerLiter": "Fetched a liter",
  "months.one.litersToBulk": "Milk to bulk",
  "months.one.costPerLiter": "Cost a liter",
  "months.one.fattening": "Fattening",
  "months.one.fatteningHint":
    "What the farm's own fattening animals cost, and the whole-life margins of those sold this month.",
  "months.one.sold": "Animals sold",
  "months.one.margins": "Their margins",
  "months.one.overheads": "Overheads",
  "months.one.overheadsHint":
    "What running the place cost, charged to no side; and what that came to a head a day.",
  "months.one.overheadsAmount": "In the month",
  "months.one.perHeadPerDay": "A head a day",
  "months.one.crops": "Crops",
  "months.one.cropsHint":
    "What is written as a crop's on the Crops page: what it gave this month and what was spent on it. That spending is in no overhead, because what the animals ate of it is in their side's charges already. A bill on credit counts the day it is paid.",
  "months.one.cropsCut": "Cut, at the farm's own fodder price",
  "months.one.cropsSoldOver": "Sold for over or under that",
  "months.one.cropsTakings": "Sold straight off the field",
  "months.one.cropsCost": "Spent on them",
  "months.one.cropsResult": "What the crops came to",
  "months.one.cropsInResults":
    "The crops brought in only what was sold outside; what the farm's animals eat is in what was cut.",
  "months.yearCrops":
    "Over the year the crops gave {gave} and cost {cost}, which came to {result}. It is in the farm's result above, and in no overhead.",
  "months.cardCrops": "Crops gave {gave}, cost {cost}",
  "costs.crops": "Crops",
  "costs.cropsHint":
    "What was spent on the crops and what they gave. In no side's costs and no overhead.",
  "months.one.results": "What each side came to",
  "months.one.resultsHint":
    "What each side brought in, less what its animals were charged, then less its share of the overheads by the days the farm's own animals stood on it. Not the farm's profit, which its accountant's full books say.",
  "months.one.broughtIn": "Brought in",
  "months.one.beforeOverheads": "Before overheads",
  "months.one.margin": "Margin",
  "months.one.overheadsShare": "Share of overheads",
  "months.one.afterOverheads": "After overheads",
  "months.one.venturesDays": "The ventures' animals' days",
  "months.one.receivables": "Owed by buyers at the month's end, by age",
  "months.one.receivablesHint":
    "What buyers still owed on the month's last day, by the days since each sale or milk dispatch left, and what of it was past the day promised.",
  "months.one.age.0-7": "0–7 days",
  "months.one.age.8-15": "8–15 days",
  "months.one.age.16-30": "16–30 days",
  "months.one.age.31-60": "31–60 days",
  "months.one.age.over-60": "Over 60 days",
  "months.one.owedInAll": "Owed in all",
  "months.one.ofItOverdue": "Of it overdue",
  "months.one.owedToSuppliersByAge":
    "Owed to suppliers at the month's end, by age",
  "months.one.owedToSuppliersHint":
    "What the farm still owed its suppliers on the month's last day on their bills, by the days since each bill's date, and what of it was past its due day.",
  "months.one.owedToSuppliersInAll": "Owed to suppliers in all",
  "months.one.pastItsDueDay": "Of it past its due day",
  "months.one.store": "The store at the month's end",
  "months.one.storeHint":
    "What the store held on the month's last day: the feed at its average price, the medicine at what a dose cost — the prices the animals are charged at.",
  "months.one.feed": "Feed",
  "months.one.medicine": "Medicine",
  "months.one.storeInAll": "The store in all",
  "months.one.storeUnpriced":
    "{amount, plural, one {# feed or medicine was in the store at the month's end with no price, and is not in its worth} other {# feeds or medicines were in the store at the month's end with no price, and are not in its worth}}",
  "months.one.cashFlow": "Cash flow",
  "months.one.cashFlowHint":
    "The farm's own money, from where the month began to where it ended. What moved without passing a hand or an account the farm names — a cash count's difference, money booked to nobody's hand, an account read for the first time — is said, so the lines add up.",
  "months.one.began": "Where the month began",
  "months.one.movedBesides": "Moved without a hand or an account",
  "months.one.ended": "Where the month ended",
  "months.one.cash": "The farm's own money at the month's end",
  "months.one.cashHint":
    "Every note in the hands, less a venture's sale cash not yet deposited and its buying floats, which are the ventures' and never the farm's to spend; and each farm account's balance worked out from its statements.",
  "months.one.inHands": "Notes in the hands",
  "months.one.venturesInHands": "Of it the ventures'",
  "months.one.farmsInHands": "The farm's own in the hands",
  "months.one.inAccounts": "In the farm's accounts",
  "months.one.farmsOwn": "The farm's own in all",
  "months.one.accountsNotRead":
    "{amount, plural, one {# farm account was not yet read once against its statement, and counts nothing} other {# farm accounts were not yet read once against their statements, and count nothing}}",
  "months.one.capital": "Capital employed at the month's end, at cost",
  "months.one.capitalHint":
    "The farm's own money tied up on the month's last day, cash apart: each fattening animal at her price and every charge to her; each dairy animal at her entry price and her keep until she first calved; the farm's capital in ventures still running; the store; what buyers owe. What they would fetch today is on Returns.",
  "months.one.dairyHerd": "The dairy herd",
  "months.one.fatteningAnimals": "Fattening animals",
  "months.one.inVentures": "In ventures",
  "months.one.theStore": "The store",
  "months.one.owedByBuyers": "Owed by buyers",
  "months.one.owedToSuppliers": "Owed to suppliers",
  "months.one.withSuppliers": "Held by suppliers",
  "months.one.owedToSuppliersTakenOff": "Owed to suppliers, taken off",
  "months.one.capitalInAll": "Capital in all",
  "months.one.unpricedAnimals":
    "{amount, plural, one {# animal was never priced, and counts in the capital at its charges alone} other {# animals were never priced, and count in the capital at their charges alone}}",
  "months.one.monthsReturn": "What the capital made this month",
  "months.one.monthsReturnHint":
    "Each side's result after overheads over the mean of its capital where the month began and ended. A ventures' return comes at its settlement, never in a month; an animal bought and sold inside the month leaves no capital at either end.",
  "months.one.farmVenturesApart": "Whole farm, ventures apart",
  "months.one.per100": "{amount} taka on every 100",
  "months.one.glance": "The month at a glance",
  "months.one.glanceHint":
    "What came in and what it came to after the overheads, then where the farm stood at the month's end — each beside the month before, and the change.",
  "months.one.change": "Change",
  "months.one.points": "{amount, plural, one {# point} other {# points}}",
  "months.one.marginAfter": "Margin after overheads",
  "months.one.dairyAfter": "Dairy, after overheads",
  "months.one.fatteningAfter": "Fattening, after overheads",
  "months.one.farmsOwnMoney": "The farm's own money",
  "months.one.venturesTitle": "Ventures",
  "months.closing.title": "Closing the month",
  "months.closing.hint":
    "Once you close a month, only you can enter, put right, move or take off its money, and the paper of the month you do it in lists what you changed.",
  "months.closing.closedOn": "Closed on {day}",
  "months.closing.close": "Close this month",
  "months.closing.closed": "Month closed",
  "months.closing.reopen": "Reopen",
  "months.closing.reopenTitle": "Reopen this month",
  "months.closing.reopenHint":
    "Say why it is opened again: the reason is kept on the month and on the trail.",
  "months.closing.reason": "Why",
  "months.closing.reopened": "Month reopened",
  "months.closing.reopenedOn": "Reopened on {day}: {reason}",
  "months.closing.notEnded": "A month is closed once it has ended.",
  "months.closing.waiting":
    "{count, plural, one {# entry of this month still waits} other {# entries of this month still wait}} for your word: approve them before closing.",
  "months.closing.changedTitle": "Changed after closing",
  "months.closing.changedHint":
    "Made this month to the money of months already closed: those months' papers, as handed over, no longer hold.",
  "months.closing.entered": "Entered",
  "months.closing.corrected": "Put right",
  "months.closing.moved": "Moved",
  "months.closing.voided": "Taken off",
  "months.closing.col.day": "Day",
  "months.closing.col.month": "Month changed",
  "months.closing.col.what": "What",
  "months.closing.from.handover": "Cash handover",
  "months.closing.from.receivableWriteOff": "Receivable written off",
  "months.closing.from.cashCount": "Cash count",
  "months.closing.from.bankCheck": "Bank check",
  "months.closing.from.supplierInvoice": "Supplier's bill",
  "months.closing.from.supplierHeld": "Held by a supplier",
  "money.from.supplierAdvance": "Advance to a supplier",
  "money.from.feedSale": "Fodder and feed sold",
  "money.from.feedCarriage": "Feed carriage",
  "money.from.productSale": "Farm product sold",
  "money.from.earnestTaken": "Earnest money taken",
  "money.from.earnestUsed": "Earnest money towards the price",
  "money.from.earnestReturned": "Earnest money given back",
  "money.from.supplierRefund": "Paid back by a supplier",
  "months.closing.from.statedReceivable": "Buyer's receivable",
  "months.closing.from.buyerStatement": "Buyer statement",
  "months.closing.col.record": "Record",
  "months.closing.col.before": "Before",
  "months.closing.col.after": "After",
  "months.closing.col.by": "By",
  "owner.monthToClose": "{month} is ready to close",
  "owner.monthToCloseWaiting":
    "{count, plural, one {# entry still waits} other {# entries still wait}} for your word first",
  "months.one.ventures":
    "Each venture keeps its own accounts, so none are above; each has its own page.",
  "months.one.noVentures": "No venture ran this month.",
  "months.one.soFarTo": "so far, to {day}",
  "months.one.notBegun": "This month has not begun.",
  "months.one.noSuchMonth": "There is no such month.",
  "months.pair": "{first} · {second}",
  "months.cardMilk": "Milk sold {sold} · the dairy cows cost {cost}",
  "months.cardLiter": "A liter fetched {fetched} and cost {cost}",
  "months.cardSold":
    "{count, plural, one {# fattening animal sold} other {# fattening animals sold}}, Margin {margin} · the fattening animals cost {cost}",
  "months.cardNoneSold":
    "No fattening sold · the fattening animals cost {cost}",
  "months.awaiting":
    "Money still waiting for your approval is counted, as the accountant's summary counts it.",
  "months.venturesTitle": "Ventures against their plan",
  "months.venturesHint":
    "What each plan said it would make, beside what it is projected to make now, or what it made once it settled.",
  "months.planned": "Planned {range}",
  "months.projectedNow": "Projected now {range}",
  "months.made": "Made {profit}",
  "months.noPlan": "No plan yet",
  "months.nothingProjected": "Nothing projected",
  "months.noVentures": "No ventures yet",
  "months.returnsLink": "What each season and venture returned",
  "months.col.afterOverheads": "After overheads",
  "months.returnsTitle": "Return on cost, as it stands today",
  "months.returnsHint":
    "A season's, a venture's and the herd's whole run, never a month's: what every hundred taka they cost has made, or is making at today's prices. Read in full on Returns.",
  "nav.returns": "Returns",
  "window.title": "The season she joins",
  "window.nextEid": "The next Eid-ul-Adha",
  "window.nextEidHint": "The farm puts in its days, announced or expected.",
  "window.other": "Another window",
  "window.from": "From",
  "window.to": "To",
  "refusal.seasonNotFinished":
    "This season is still going; it opens out once the last animal has gone",
  "refusal.noSuchSeason": "There is no such season",
  "refusal.bredHereNeedsNoPrice":
    "One bred here is counted from her birth, at nothing; she needs no price",
  "refusal.headPriceBackwards":
    "A head price needs a low above nothing and no higher than its high",
  "reserve.tab": "Reservations",
  "reserve.take": "Take a reservation",
  "reserve.sheetHint":
    "Which animals are kept for whom, for how much, and what he paid ahead.",
  "reserve.editOf": "Change the reservation: {name}",
  "reserve.saveIt": "Save",
  "reserve.saved": "Reservation saved",
  "reserve.animals": "Which animals",
  "reserve.takeOff": "Take {tag} off",
  "reserve.lastWeight": "last weighed {kg}",
  "reserve.howPriced": "How priced",
  "reserve.byHead": "For the animal",
  "reserve.byKg": "By live weight, a kilo",
  "reserve.price": "Price ({currencySign})",
  "reserve.perKg": "A kilo ({currencySign})",
  "reserve.atPerKg": "{amount} a kilo",
  "reserve.comesTo": "{amount} at her last weight; she goes at the day's",
  "reserve.aboutAt": "{amount} at {kg}",
  "reserve.total": "{amount} in all",
  "reserve.when": "When",
  "reserve.reservedOn": "Reserved on",
  "reserve.reservedOnDay": "reserved {day}",
  "reserve.handOverOn": "To be handed over on",
  "reserve.handOverHint": "Leave empty if not settled",
  "reserve.handOverDay": "Hand over {day}",
  "reserve.earnest": "Earnest money",
  "reserve.earnestAmount": "Earnest money ({currencySign})",
  "reserve.earnestHint":
    "Leave empty if none. It comes off the price the day they go.",
  "reserve.earnestLines": "Earnest money, line by line",
  "reserve.held": "Earnest money held",
  "reserve.heldNow": "{amount} held",
  "reserve.agreed": "Agreed",
  "reserve.agreedSoFar": "Agreed (but for any never weighed)",
  "reserve.about": "about {amount}",
  "reserve.restToPay": "To pay on the day",
  "reserve.hint": "The soonest to be handed over first.",
  "reserve.none": "No reservations",
  "reserve.noneHint":
    "Write one when animals are kept for a buyer ahead of Qurbani: which, for how much, and what he paid ahead.",
  "reserve.finished":
    "{count, plural, one {# finished reservation} other {# finished reservations}}",
  "reserve.handOver": "Hand over",
  "reserve.handOverTo": "Hand over to {name}",
  "reserve.handOverSheetHint":
    "Write the day's weight and price. The earnest money comes off it, and one receipt has them all.",
  "reserve.together": "Sell several together",
  "reserve.togetherHint":
    "One buyer taking several: a weight and a price each, and the rest said once.",
  "reserve.soldTogether":
    "{count, plural, one {# animal sold} other {# animals sold}}",
  "reserve.notReady":
    "{tag} was never confirmed ready, so her pre-sale check was not raised",
  "reserve.notReadyShort": "Not ready yet",
  "reserve.heldUntil": "Held by a dose until {day}",
  "reserve.handedOver": "Handed over {day}",
  "reserve.letGo.changed": "Changed for another",
  "reserve.letGo.off": "Called off",
  "reserve.money": "Money",
  "reserve.earnestUsed": "Take from the earnest money ({currencySign})",
  "reserve.earnestLeft": "Still held after this: {amount}",
  "reserve.toPay": "To pay now: {amount}",
  "reserve.passOn":
    "The venture's animal is paid for by bank, but the farm holds the earnest money. How did you send that to the venture's account?",
  "reserve.promisedTo": "Reserved for {name}",
  "reserve.slip": "Slip",
  "reserve.takeMore": "More earnest money",
  "reserve.takeMoreHint": "The buyer pays more ahead.",
  "reserve.giveBack": "Give earnest money back",
  "reserve.giveBackHint": "What the buyer was given back.",
  "reserve.givenBack": "Given back ({currencySign})",
  "reserve.movedOn": "On which day",
  "reserve.callOff": "Call it off",
  "reserve.callOffHint":
    "The animals may be sold to others again. Write what you gave back now; left empty, it is still his.",
  "reserve.why": "Why",
  "reserve.edit": "Change",
  "reserve.anotherAnimal": "Give another animal",
  "reserve.toGiveBack": "Earnest money to give back",
  "reserve.takeBackHint":
    "Take back a sum written wrong and write it again. It leaves the money book too.",
  "reserve.oneHeldByADose":
    "{tagNumber} is still inside her meat withdrawal, so none of them was sold",
  "sale.title": "Sell an animal",
  "papers.passport": "Passport",
  "papers.withdrawalSummary": "Withdrawal summary",
  "sale.animal": "Which animal",
  "sale.today": "Sold today",
  "sale.onDay": "Sold on {day}",
  "sale.receipt": "Receipt",
  "sale.transportCard": "Transport card",
  "sale.noneToday": "Nothing sold today",
  "sale.noneOnDay": "Nothing sold on {day}",
  "sale.missing.animal": "Choose the animal.",
  "sale.missing.buyer": "Write the buyer's name.",
  "sale.missing.price": "Write what she sold for.",
  "sale.missing.weight": "Write what she weighed on the day.",
  "sale.earnestBeside": "Besides the {currencySign}{amount} of earnest money",
  "sale.missing.paidNow": "Write what the buyer paid now — 0 if nothing.",
  "sale.missing.destination": "Write where she is going.",
  "sale.missing.vehicle": "Write the vehicle's number.",
  "sale.missing.driver": "Write the driver's name.",
  "sale.missingRegistration":
    "The farm's registration number is not recorded, so no transport card can be given. Write it on the farm identity page.",
  "sale.otherAnimal": "An animal not on the list",
  "sale.notReadyYet":
    "{tag} has not been confirmed ready for sale, so the pre-sale check — the vet's health certificate and the movement permit — has not been raised",
  "sale.confirmFirst": "Confirm ready first",
  "sale.noneToSell":
    "No animal can be sold today: none is here and out of her meat withdrawal",
  "sale.fromList": "Choose from the list",
  "sale.buyerName": "Buyer's name",
  "sale.buyerAddress": "Buyer's address",
  "sale.buyerPhone": "Buyer's phone",
  "sale.brokerPaid": "Broker's fee",
  "sale.broker": "Broker's fee ({currencySign})",
  "sale.brokerHint":
    "What the broker at the livestock market took for this sale, if one was used. The farm pays it; it is this animal's cost.",
  "sale.laborPaid": "Hired hands",
  "sale.labor": "Hired hands ({currencySign})",
  "sale.laborHint":
    "What the hands hired to catch and load her were paid, if any were. The farm pays it; it is this animal's cost.",
  "sale.price": "Sale price",
  "sale.weight": "Weight on the day",
  "sale.destination": "Where she is going",
  "sale.vehicle": "Vehicle",
  "sale.driver": "Driver",
  "sale.note": "Note",
  "sale.noteWhy": "Why she is going — a culled animal's reason belongs here",
  "sale.record": "Record the sale",
  "sale.subtitle":
    "Pick a Ready animal, name the buyer, and hand over the receipt and the transport card.",
  "sale.groupAnimal": "The animal",
  "sale.groupBuyer": "The buyer",
  "sale.groupPrice": "Price and weight",
  "sale.groupTransport": "The lorry",
  "sale.todayHint":
    "Print a receipt once the buyer has finished — it covers everything he took today.",
  "sale.dayHint":
    "A receipt covers everything the buyer took that day; ask for it again here.",
  "sale.done": "{tag} is sold",
  "sale.again": "Use the last buyer and lorry again",
  "sale.noneReady": "Nothing is ready for sale",
  "sale.soldOn": "Sold on",
  "sale.soldAt": "When she left",
  "sale.soldAtHint": "Leave empty if she left just now",
  "sale.howSheLeft": "How she left the farm",
  "sale.soldTo": "Buyer",
  "sale.sheetDescription":
    "Who took her, for how much, and the lorry she went on. The price goes to the money book.",
  "sale.lastWeighedOn": "Last weighed {kg} kg on {day}",
  "sale.shrinkLost": "{kg} kg lighter today ({percent}%)",
  "sale.shrinkGained":
    "{kg} kg heavier than her last weighing: check the scale",
  "sale.shrinkStale":
    "(that weighing was {days, plural, one {# day} other {# days}} before)",
  /** Receivable at the gate: a buyer who paid part of it, or none, now. */
  "losses.calves": "Calves",
  "losses.grown": "Grown animals",
  "losses.herd": "Dairy herd",
  "losses.early": "Soon after buying",
  "losses.title": "Losses this year",
  "calves.title": "Calves in the last 12 months",
  "calves.hint":
    "DLS counts more than one in ten lost before weaning as too many.",
  "calves.bornAlive": "Born alive",
  "calves.stillborn": "Born dead",
  "calves.lost": "Lost before weaning",
  "calves.lostShare":
    "{share}% of the {count, plural, one {# calf} other {# calves}} old enough to wean were lost before weaning",
  "calves.causes": "What they died of: {causes}",
  "calf.firstDay": "Her first day",
  "calf.firstDayHint":
    "What was done for her in the hours after she was born: colostrum, navel, weight.",
  "calf.done": "Done",
  "receivable.someOwed": "Some of it is still owed (on credit)",
  "receivable.paidNow": "Paid now ({currencySign})",
  "receivable.stillOwes": "Still owes {currencySign}{amount}",
  "receivable.promisedBy": "Promised to pay by",
  "receivable.promisedByOptional": "Promised to pay by, if he named a day",
  "receivable.owedBy": "{currencySign}{amount} still owed, promised by {day}",
  "receivable.owed": "{currencySign}{amount} still owed",
  "receivable.tab": "Receivables",
  "receivable.nobody": "Nobody owes the farm anything",
  "receivable.nobodyHint":
    "A sale or milk left partly paid shows here until the buyer pays.",
  "opening.buyers.open": "Add earlier receivables",
  "opening.buyers.hint":
    "Buyers who owed the farm {currencySum} before it used the app. No {currencySum} moves now: it is counted the day a buyer pays.",
  "opening.buyers.for": "Details (optional)",
  "opening.buyers.another": "Another buyer",
  "bills.open": "Write a bill owed",
  "bills.hint":
    "Whoever the farm owes: the medicine shop, the mason, a vet, or a debt from before the app. No {currencySum} moves now; paying it books the cost under what it was for.",
  "bills.name": "Who is owed",
  "bills.for": "What for",
  "bills.due": "Due by (if set)",
  "bills.dueHint": "Left blank, their credit days, or else 30 days.",
  "bills.number": "Bill number (if any)",
  "bills.another": "Another bill",
  "bills.saved": "The bills are written down",
  "bills.correct": "Correct this bill",
  "bills.amount": "Bill amount ({currencySign})",
  "opening.amount": "How much is owed ({currencySign})",
  "opening.phone": "Phone (if any)",
  "opening.owedOn": "Owed since",
  "opening.total": "Total {amount}",
  "opening.remove": "Remove this row",
  "opening.save": "Save",
  "opening.saved": "The earlier balances are written down",
  "opening.before": "Owed before the app",
  "opening.correct": "Correct the earlier balance",
  "opening.voidWhy": "If it was written by mistake",
  "opening.void": "Take it off the list",
  "held.title": "Held by the supplier",
  "held.hint":
    "Money given ahead, the price of goods sent back, and sums let off. It comes off a later bill, or back as money.",
  "held.none": "They hold nothing of the farm's.",
  "held.holds": "Holds {amount}",
  "held.advance": "Give an advance",
  "held.advanceHint":
    "Money given before the goods or the work. It is a cost under what it is for now; when the bill comes, take it off the bill and nothing is counted twice.",
  "held.advanceSaved": "The advance is written down",
  "held.toWhom": "Given to",
  "held.amount": "How much ({currencySign})",
  "held.day": "On what day",
  "held.note": "Note (optional)",
  "held.becomes": "What becomes of the money",
  "held.becomes.kept": "They keep it for a later bill",
  "held.becomes.bill": "It comes off a bill still owing",
  "held.becomes.money": "They paid it back",
  "held.whichBill": "Which bill",
  "held.sendBack": "Send back",
  "held.sendBackHint":
    "It leaves the store. The price is its part of what it cost; change it if another was agreed.",
  "held.sentBackSaved": "The goods sent back are written down",
  "held.howMuch": "How much went back ({unit})",
  "held.doses": "doses",
  "held.letOff": "Write a sum let off",
  "held.letOffHint":
    "What the supplier let off: short weight, or a price brought down.",
  "held.letOffSaved": "The sum let off is written down",
  "held.why": "Why they let it off",
  "held.takeOff": "Take off what they hold",
  "held.takenOffSaved": "Taken off what they hold",
  "held.paidBack": "They paid it back",
  "held.paidBackSaved": "What they paid back is written down",
  "held.kind.advance": "Advance",
  "held.kind.returned": "Goods sent back",
  "held.kind.allowance": "Let off",
  "held.offBill": "Taken off bill {number}",
  "held.backToFarm": "Paid back to the farm",
  "held.fromWhatHeHeld": "from what they held",
  "held.takeBack": "Take back",
  "held.takeBackHint":
    "If it was written wrong, take it back and write it again. Its money or goods go back where they were.",
  "receivable.owingTotal": "Owed to the farm",
  "receivable.owingTotalHint":
    "{count, plural, one {# buyer} other {# buyers}}",
  "receivable.since": "since {day}",
  "receivable.col.since": "Owed since",
  "receivable.col.writtenOff": "Written off",
  "receivable.col.owing": "Still owed",
  "receivable.promised": "promised by {day}",
  "receivable.paidAhead": "{currencySign}{amount} paid ahead",
  "receivable.kind.cattle": "Cattle",
  "receivable.kind.milk": "Milk",
  "receivable.kind.other": "Other sales",
  "receivable.itemOwes":
    "{currencySign}{owing} of {currencySign}{receivable} still owed",
  "receivable.itemPaidOff": "Paid off",
  "receivable.liters":
    "{liters, plural, one {# liter} other {# liters}} of milk",
  "receivable.paymentLine": "{currencySign}{amount} paid on {day}",
  "receivable.writeOffLine": "{currencySign}{amount} written off on {day}",
  "receivable.record": "Record a payment",
  "receivable.paymentTitle": "Money received towards a receivable",
  "receivable.correctPhone": "Put his phone right",
  "receivable.paymentDescription":
    "What he paid, for what, and when. It clears his oldest receivable first.",
  "receivable.buyer": "Buyer",
  "receivable.kind": "For",
  "receivable.amount": "Amount ({currencySign})",
  "receivable.paidOn": "Paid on",
  "receivable.note": "Note",
  "receivable.noteHint": "Needed if he paid more than he owes",
  "receivable.recorded": "Payment recorded",
  "receivable.buyerOwes":
    "{name} still owes {currencySign}{amount}, since {day}",
  "receivable.buyerOverdue":
    "{name} owes {currencySign}{amount} and is overdue since {day} — think before selling on credit",
  "home.receivableOverdue": "Overdue receivables",
  "receivable.writeOff": "Write off",
  "receivable.writeOffTitle": "Write this receivable off",
  "receivable.writeOffDescription":
    "Only when it will not be paid. What the animal or the milk fetched drops by it, and the buyer carries the mark. If he pays after all, it is put back.",
  "receivable.writeOffWhy": "Why it will not be paid",
  "receivable.writtenOff": "{currencySign}{amount} written off",
  "receivable.writtenOffDone": "Written off",
  "receivable.buyerWrittenOff":
    "{currencySign}{amount} of {name}'s written off on {day}",
  "home.receivableOverdueSince": "{currencySign}{amount} overdue since {day}",
  "home.receivableSoldAgain": "Sold on credit again while overdue",
  "money.from.receivablePayment": "Receivable paid",
  "sale.tab.ready": "Ready to go",
  "sale.sellThis": "Sell",
  "sale.noneReadyHint":
    "Confirm an animal ready for sale first — or name a culled cow by her tag from the sale button.",
  "sale.col.time": "Time",
  "sale.col.lastWeighed": "Last weighed",
  "sale.rowActions": "{tag} — papers",
  "sale.kpi.sold": "Sold today",
  "sale.kpi.soldHint": "To {count, plural, one {# buyer} other {# buyers}}",
  "sale.kpi.takings": "Taken today",
  "sale.kpi.takingsHint": "What today's buyers paid",
  "sale.kpi.perKg": "Per kg today",
  "sale.kpi.perKgHint": "On the weights on the day",
  "sale.kpi.ready": "Ready to go",
  "sale.kpi.readyHint": "Confirmed, and clear of withdrawal",
  "nav.identity": "Farm settings",
  "settings.group.farm": "The farm",
  "settings.group.money": "Money",
  "settings.group.investors": "Investors",
  "settings.group.people": "People",
  "settings.group.lists": "Lists",
  "settings.group.keeping": "Keeping it running",
  "settings.allParts": "All settings",
  "settings.section.farm": "Farm details",
  "settings.section.rules": "Rules and alerts",
  "settings.section.money": "Money",
  "settings.section.portal": "Investor portal",
  "settings.section.eid": "Eid-ul-Adha dates",
  "settings.section.years": "Financial year",
  "months.noSuchYear":
    "No financial year begins in that month. Pick one above.",
  "settings.rulesWhy":
    "How the farm behaves: when its digest goes and its quiet hours, how far a reading may drift, how long late work waits before somebody is told, and when a cow is put on the cull list. Every change is kept in the audit log.",
  "settings.moneyWhy":
    "The accounts the farm takes and pays through, the categories every entry is written under, and the market price its own animals are priced at.",
  "identity.why":
    "Every paper that leaves the farm — the transport card, the letter to the office — prints what is written here.",
  "setupLeft.title": "Setting the farm up",
  "setupLeft.hint": "Each goes from this list once it is done.",
  "setupLeft.step.identity": "Write the farm's address and phone",
  "setupLeft.step.registration": "Enter the DLS registration",
  "setupLeft.step.sheds": "Add the sheds and pens",
  "setupLeft.step.people": "Give a barn worker their pens and PIN",
  "setupLeft.step.shedPhone": "Set up a shed phone with its code",
  "setupLeft.step.register": "Put the herd in and confirm the count",
  "setupLeft.step.playbook":
    "Publish the procedures the farm follows, or start writing feeding and milking directly",
  "setupLeft.step.manager": "Invite the farm's manager",
  "setupLeft.step.vet": "Invite the farm's vet",
  "setupLeft.step.vetDays": "The vet writes each medicine's withdrawal days",
  "setupLeft.step.backup": "Get the nightly copy of the farm's records working",
  "setupLeft.whose.owner": "The owner's to do",
  "setupLeft.whose.vet": "The vet's to do",
  "setupLeft.all": "Everything left before going live",
  "settings.section.goingLive": "Going live",
  "goingLive.subtitle":
    "What the go-live checklist asks, as far as the farm's own records can say. Each line is done when its records say so.",
  "goingLive.progress": "{done} of {of} done",
  "goingLive.checklist": "The checklist",
  "goingLive.checklistHint":
    "Read from the farm's records, in the order the checklist takes them. Open a line to do it.",
  "goingLive.done": "Done",
  "goingLive.left": "Left to do",
  "goingLive.row.identity": "Farm details and DLS registration",
  "goingLive.row.certificate": "A photo of the DLS certificate",
  "goingLive.row.backup": "The nightly copy of the farm's records",
  "goingLive.row.manager": "The farm's manager",
  "goingLive.row.vet": "The farm's vet",
  "goingLive.row.medicines": "The vet's withdrawal days on every medicine",
  "goingLive.row.staff": "Every barn worker with pens and a PIN",
  "goingLive.row.phones": "Shed phones set up",
  "goingLive.row.monthlyCosts": "Costs paid every month, marked",
  "goingLive.row.register": "The herd put in with the opening register",
  "goingLive.row.photos": "Every animal photographed",
  "goingLive.row.count": "The herd counted in the sheds, matching the register",
  "goingLive.row.procedures": "The procedures the farm follows, published",
  "goingLive.row.doses": "The dose procedures, once the vet's days are in",
  "goingLive.row.training": "Every worker trained on a procedure",
  "goingLive.row.paper": "Thirty days without a paper register",
  "goingLive.meta.identity": "Address, phone and registration number written",
  "goingLive.meta.identityMissing":
    "The address, phone or registration number is missing",
  "goingLive.meta.certificate": "Kept",
  "goingLive.meta.certificateMissing": "Not taken yet",
  "goingLive.meta.backup": "Last good copy {date}",
  "goingLive.meta.backupNone": "No good copy in the last day and a half",
  "goingLive.meta.role": "Invited",
  "goingLive.meta.roleMissing": "Nobody invited yet",
  "goingLive.meta.medicines":
    "{withDays} of {total, plural, one {# medicine has its days} other {# medicines have their days}}",
  "goingLive.meta.staff": "{ready} of {total} can work",
  "goingLive.meta.phones": "{setUp} set up, {waiting} waiting for their code",
  "goingLive.meta.monthlyCosts":
    "{count, plural, one {# kind of cost marked} other {# kinds of cost marked}}",
  "goingLive.meta.register":
    "{count, plural, one {# animal on the register} other {# animals on the register}}",
  "goingLive.meta.photos": "{photographed} of {onRegister} photographed",
  "goingLive.meta.count":
    "{counted} counted on {date}; the register held {onRegister}",
  "goingLive.meta.countNone": "Not counted yet",
  "goingLive.meta.procedures":
    "{adopted} of {total} standard procedures, and {own} of the farm's own",
  "goingLive.meta.doses": "{adopted} of {total} adopted",
  "goingLive.meta.training": "{people} of {of} trained",
  "goingLive.meta.paper": "Day {day} of {of}, since {date}",
  "goingLive.meta.paperNone": "The paper register is still in use",
  "goingLive.count.title": "The opening count",
  "goingLive.count.hint":
    "On the day of the tagging walk, count every animal standing in the sheds and write the number here. The opening register is in when the two agree.",
  "goingLive.count.counted": "Animals counted",
  "goingLive.count.day": "Counted on",
  "goingLive.count.save": "Write down the count",
  "goingLive.count.saved": "The count is written down",
  "goingLive.count.agrees": "The count agrees with the register",
  "goingLive.count.differs":
    "{counted} counted, and the register held {onRegister}. Find what differs, put the register right, and count again.",
  "goingLive.count.ownerOnly": "The owner writes down the count.",
  "goingLive.paper.title": "Without paper",
  "goingLive.paper.hint":
    "The first day the farm kept no paper register. Thirty days in a row without it finishes going live. If the paper comes back, write the new day once it is put away again.",
  "goingLive.paper.day": "Paper put away on",
  "goingLive.paper.save": "Write down the day",
  "goingLive.paper.saved": "The day is written down",
  "goingLive.paper.ownerOnly": "The owner writes down the day.",
  "goingLive.earlier.title": "Feed and medicine before the app",
  "goingLive.earlier.hint":
    "What went on feed and medicine for the farm's own fattening animals in each month before they were in the app, from the paper. It falls on the farm's own fattening animals alone, by the days each was here, and on no venture's. Nothing is added to the money.",
  "goingLive.earlier.act": "Write the months",
  "goingLive.earlier.written": "Months written: {months}, {total} in all",
  "goingLive.earlier.noneYet": "Nothing written yet.",
  "goingLive.earlier.onlyPaper":
    "Leave out feed and medicine already recorded in the app, or it is counted twice. Take every animal in first, with the day it was bought.",
  "goingLive.earlier.feed": "Feed",
  "goingLive.earlier.medicine": "Medicine and treatment",
  "goingLive.earlier.fedHere":
    "Feed is recorded in the app this month: write only the days before the app.",
  "goingLive.earlier.noneStood":
    "None of the farm's own fattening animals were here in {months}. If any are still to be taken in, do that first.",
  "goingLive.earlier.save": "Save",
  "goingLive.earlier.saved": "The months before the app are written",
  "goingLive.earlier.ownerOnly": "The owner writes these.",
  "refusal.farmNoneStoodThatMonth":
    "None of the farm's own fattening animals were here that month, so the cost would fall on nobody. Take the animals in first",
  "refusal.monthNotComeYet": "That month has not come yet",
  "refusal.countedInTheFuture":
    "A count can't be on a day that hasn't come yet",
  "refusal.putAwayInTheFuture":
    "The paper can't be put away on a day that hasn't come yet",
  "training.marked":
    "{count, plural, one {# person marked as trained} other {# people marked as trained}}",
  "training.markMany":
    "Mark {count, plural, one {# person} other {# people}} as trained",
  "training.everyone": "Everyone has been taught the version in force",
  "vet.daysWaiting":
    "{count, plural, one {# medicine waits for your withdrawal days} other {# medicines wait for your withdrawal days}}",
  "vet.daysWaitingHint":
    "Until they are written, nothing on the list may be given and the dose procedures cannot start.",
  "identity.name": "Farm name",
  "identity.nameHint":
    "Printed on every paper the farm sends out. Put right here, it is right on every paper from now on; those already sent keep what they said.",
  "identity.address": "Address",
  "identity.phone": "Phone",
  "identity.registrationNumber": "Registration number",
  "identity.registrationOffice": "Issuing office",
  "identity.registrationIssuedOn": "Issued on",
  "identity.registrationExpiresOn": "Expires on",
  "identity.save": "Save",
  "identity.saved": "The farm's identity is saved",
  "identity.nameEmpty":
    "The farm's name cannot be empty: it heads every paper the farm sends",
  "identity.missing":
    "No registration number written down — the transport card cannot be printed complete.",
  "identity.expired": "The registration ran out on {when}.",
  "identity.endingSoon": "The registration runs out on {when}.",
  "identity.contact": "Name and contact",
  "identity.contactHint":
    "Printed under the farm's name on every paper that leaves it.",
  "identity.registration": "DLS registration",
  "identity.registrationHint":
    "As the certificate prints it. The transport card and the inspector's papers carry the number.",
  "identity.unsaved": "Changes not saved yet",
  "licenses.title": "Other licenses",
  "licenses.why":
    "The farm's papers beside its DLS registration: the trade license, the environmental clearance, the fire license. Each says here when it runs out. A procedure in the Playbook raised by a license coming up for renewal puts its renewal on the owner's list the farm's renewal lead before.",
  "licenses.noProcedure": "No procedure renews a license yet",
  "licenses.noProcedureWhat":
    "The farm says when each one runs out, and nobody is given its renewal as work until a procedure raised by its renewal is written in the Playbook.",
  "identity.noRenewalProcedure": "No procedure renews the registration yet",
  "licenses.none": "No licenses written down yet",
  "licenses.add": "Add a license",
  "licenses.edit": "Correct the license",
  "licenses.sheetWhy": "As the certificate prints it.",
  "licenses.save": "Save the license",
  "licenses.saved": "License saved",
  "licenses.kind": "Kind",
  "licenses.kindOther": "Other",
  "licenses.name": "What it is called",
  "licenses.number": "License number",
  "licenses.issuer": "Issued by",
  "licenses.issuerHint":
    "The Union Parishad, municipality, city corporation or department",
  "licenses.issuedOn": "Issued on",
  "licenses.expiresOn": "Expires on",
  "licenses.expiresHint": "Left empty for a license that does not run out",
  "licenses.days": "Issued {issued} · expires {expires}",
  "licenses.standing.valid": "Valid",
  "licenses.standing.endingSoon": "Renew soon",
  "licenses.standing.expired": "Run out",
  "licenses.standing.noExpiry": "Does not run out",
  "licenses.certificate": "The license's certificate",
  "licenses.noCertificate": "No photograph of the certificate yet",
  "licenses.showCertificate": "Show the certificate",
  "licenses.hideCertificate": "Hide the certificate",
  "licenses.retire": "No longer held",
  "licenses.retired": "Taken off the list",
  "licenses.retireTitle": "Take {name} off the list?",
  "licenses.retireWhy":
    "Its renewal is no longer raised. It stays in the trail as a license the farm held.",
  "licenses.refused.needsAName": "Say what the license is called",
  "licenses.refused.expiresBeforeIssued":
    "A license cannot run out before it was issued",
  "identity.onThisPage": "On this page",
  "standsAside.movedSince": "She has been moved since this was done",
  "standsAside.cannotReturnToMilk": "She cannot be put back in milk from here",
  "standsAside.cannotUnwean":
    "A weaned calf cannot be made a calf again from here",
  "standsAside.cannotReturnToQuarantine":
    "He cannot be put back in quarantine from here",
  "standsAside.calvingActedOn": "The farm has acted on this calving since",
  "standsAside.serviceChecked":
    "The vet has checked this service; correct the check first",
  "standsAside.noRation":
    "This pen is on no ration now, so what was fed cannot be set against one",
  "standsAside.renewalSuperseded":
    "The registration or license has moved on since this renewal; put the newer one right instead",
  // Money and weights, said the same way to the Owner and to an Investor.
  "money.capitalIn": "Capital received",
  "money.payout": "Settlement payout",
  "money.payouts": "Settlement payouts",
  "money.refund": "Capital refunded",
  "money.refundedApart":
    "Apart from these, {amount} of capital refunded when a venture was canceled",
  "money.refundedHint": "When a Venture was canceled",
  "units.kg": "{kg} kg",
  "units.kgShort": "kg",
  "units.kgADay": "{kg} kg a day",
  "units.liters": "{liters} L",
  "alerts.animalMissing": "{tag} was not found on the round in {pen}, {since}",
  "home.missing": "Not found",
  "home.missingWhere": "{pen}, since {day}",
  "animals.missing": "Not found on the round in {pen} since {day}",
  "animals.missingHint":
    "Walk the farm, and mark this animal found here when you find it.",
  "animals.found": "Mark found",
  "animals.foundDone": "{tag} marked found",
  "owner.storeCount": "Store count",
  "owner.storeNotCounted": "The store has not been counted",
  "owner.storeLastCounted": "Last counted {day}",
  "owner.storeNeverCounted": "Never counted",
  "alerts.storeShortfall":
    "The store count on {day} came up {currencySign}{amount} short",
  "alerts.openTheCounts": "Open the counts",
  "alerts.medicineShort":
    "The medicine count on {day} came up {currencySign}{amount} short: doses gone that no treatment says were given",
  "alerts.ofThemVentures": " ({count} of them a venture's)",
  "alerts.stillHereAfterEid":
    "Qurbani from {day} is over, and {animals, plural, one {# animal} other {# animals}} aimed at it {animals, plural, one {is} other {are}} still on the farm{ofVentures}",
  "alerts.soldUnderCost":
    "{tag} was sold for {currencySign}{price}; she had cost {currencySign}{cost}, and her weight at the low price was {low}{basis}",
  "alerts.enteredTwice":
    "{by} entered {currencySign}{amount} to {name} on {day} a second time, knowing an entry the same was already there",
  "alerts.cashShort":
    "{name}'s cash count on {day} came up {currencySign}{amount} short",
  "alerts.arrivalWeightShort":
    "{tag} came off the lorry at {arrival} kg; at her first weighing {days, plural, one {# day} other {# days}} on she was {weighed} kg, {percent}% under — bought from {seller}",
  "alerts.largeShrink":
    "{tag} last weighed {last} kg ({day}); the sale's scale said {sale} kg — {percent}% lost",
  "alerts.mortalityRecorded":
    "{tag}{venture} {how} — cause: {cause}; she had cost {currencySign}{cost}",
  "alerts.mortalityUndiagnosed":
    "{tag} {how} — cause written: {cause}; no diagnosis named",
  "alerts.openTheEids": "Open the Eid list",
  "alerts.openTheMoney": "Open income and expenses",
  "alerts.openTheCash": "Open the cash in hand",
  "alerts.readTheProposals": "Read the proposals",
  "alerts.openTheProcedures": "Open the procedures",
  "alerts.openTheOutbox": "Open what is waiting to send",
  "alerts.openTheBackups": "Open the backups",
  "alerts.openTheStore": "Open the feed store",
  "alerts.openTheArrivals": "Open what came in",
  "alerts.openTheTrail": "Open the trail",
  "alerts.openTheMedicines": "Open the medicines",
  "alerts.openTheMilk": "Open the milk that does not add up",
  "params.storeShortfall": "A short store",
  "params.storeShortfallHint":
    "A weekly count that finds this much feed missing, at what the feed cost, is told to you and the manager.",
  "params.storeShortfallTellMoney": "Tell when a count is short by more than",
  "costs.storeShortfall": "Feed missing at the counts",
  "costs.storeShortfallHint":
    "What the Stock Counts found missing, at the store's price when counted. It is in no side's costs: nothing ate it.",
  "costs.storeShort": "Missing",
  "costs.storeOver": "Found over",
  "costs.storeCounts":
    "{count, plural, one {# count} other {# counts}} in the period",
  "event.unwell": "The round sees an animal unwell",
  "event.calved": "A cow calves",
  "event.unwell_urgent": "The round sees bloat or labored breathing",
  "unwell.seen": "What was seen",
  "alerts.penSoresSeen":
    "{animals, plural, one {# animal} other {# animals}} in {pen} seen with sores on the mouth or feet since {since}",
  "alerts.openObservations": "Open what was seen",
  "alerts.unwellUrgent": "{tag} in {pen}: {saw}. See to her now — {sop}",
  "params.sores": "Sores in one pen",
  "params.soresHint":
    "When this many animals in one pen are seen with sores on the mouth or feet within these hours, you and the manager are told at once.",
  "params.soresTellAnimals": "Animals in one pen",
  "params.soresTellHours": "Within",
  "params.animals": "animals",
  "animals.outcomeSaid": "Saved how it ended",
  "animals.outcome.recovered": "Recovered",
  "animals.outcome.not_recovered": "Not recovered",
  "home.illAgain": "Ill again and again",
  "home.illAgainLine":
    "{count, plural, one {# diagnosis} other {# diagnoses}}; lately {disease}, {day}",
  "params.illAgain": "Ill again and again",
  "params.illAgainHint":
    "An animal the vet diagnoses this many times within these days is put on the manager's list, for the owner to weigh whether to keep treating it.",
  "params.illAgainDiagnoses": "Diagnoses",
  "params.illAgainDays": "Within",
  "params.diagnoses": "diagnoses",
  "refusal.outcomeSaid":
    "Its outcome is said already; put the diagnosis right to change it",
  "heatWatch.title": "Heat watch",
  "heatWatch.none": "No cow the farm is waiting to see in heat",
  "heatWatch.neverSeen":
    "{days, plural, one {# day} other {# days}} since calving, no heat seen · {pen}",
  "heatWatch.quietSince":
    "{days, plural, one {# day} other {# days}} since calving, no heat since {day} · {pen}",
  "heatWatch.heiferQuietSince":
    "Heifer served, no heat seen since {day} · {pen}",
  "heatWatch.calvingOverdue":
    "Was due to calve {day}, nothing recorded: have the vet look at her · {pen}",
  "heatWatch.returnDue": "Due back in heat — served {day} · {pen}",
  "params.heatWatch": "Heat watch",
  "params.heatWatchHint":
    "An open cow with no heat seen this many days after calving is put on the heat watch, for closer watching and the vet. DLS re-examines a cow not in heat by 50–60 days.",
  "params.heatWatchAfterCalvingDays": "From this day after calving",
  "givingLess.title": "Giving less",
  "givingLess.seenByVet": "Seen by the vet {day}",
  "givingLess.vetAsked": "Vet asked {day}",
  "givingLess.askVet": "Vet to look",
  "givingLess.asked": "On the vet’s list",
  "givingLess.queued":
    "Kept on this phone: it reaches the vet when there is signal",
  "givingLess.col.seenTo": "Seen to",
  "givingLess.notYet": "Not yet",
  "givingLess.col.drop": "Less by",
  "givingLess.col.lately": "Lately (L a milking)",
  "givingLess.col.usually": "Usually (L a milking)",
  "givingLess.col.daysInMilk": "Days in milk",
  "givingLess.none": "No cow is giving well under her own week",
  "givingLess.line":
    "{lately} L a milking, usually {usually} L — {drop}% less · {pen}",
  "params.milkDrop": "A cow giving less",
  "params.milkDropHint":
    "A cow whose milk a milking falls this far under her own week, over these days, is named to the manager. A convention, not a measured line: it catches sudden illness, and a heat drops milk too.",
  "params.milkDropPercent": "Less than her week by",
  "params.milkDropDays": "Over the last",
  "alerts.milkUnaccounted":
    "{liters} L of milk since {since} is neither out of the gate nor in the tank ({percent}%)",
  "params.milkUnaccounted": "Milk not accounted for",
  "params.milkUnaccountedHint":
    "When this much of a week's milk into the tank has neither left the gate nor is still in the tank, you and the manager are told in the evening's post.",
  "params.milkUnaccountedPercent": "More than",
  "params.cashShort": "Cash count short",
  "params.cashShortHint":
    "When the weekly cash count finds this much less than the farm says the hand holds, you are told in the evening's post.",
  "params.cashShortTellMoney": "Tell when short by more than",
  "params.medicineShort": "Medicine count",
  "params.medicineShortHint":
    "The monthly count of the medicine, in doses: you are told when it comes up short, at what the doses cost, by more than this. Yours to set: the manager buys and counts it.",
  "params.medicineShortTellMoney": "Tell when short by more than",
  "params.feedDays": "Days of feed left",
  "params.feedDaysHint":
    "A feed with fewer days left than this, at the rate it has been fed over the last fortnight, is running low, and the manager is told in the evening's post.",
  "params.feedDaysLow": "Running low under",
  "params.putOff": "Work put off",
  "params.putOffHint":
    'When a Release or an arrival dose is skipped as "later", or not done, it comes round again after this many days — until it is done.',
  "params.putOffDays": "After",
  "params.feedPrice": "Feed bought dearer",
  "params.feedPriceHint":
    "When a feed is bought at this much more per unit than the last time it was bought, you are told in the evening's post.",
  "params.feedPriceJumpPercent": "More than",
  "params.arrivalShort": "Weighed under what was bought",
  "params.arrivalShortHint":
    "When a bought animal's first weighing, within her first thirty days, comes this much under the weight she was bought at, you are told in the evening's post.",
  "params.arrivalShortPercent": "More than",
  "params.shrink": "Weight lost at sale",
  "params.shrinkHint":
    "What a lorry, a livestock market and a night without water may take off an animal between her last weighing and the sale's scale. Past it you are told in the evening's post, and a sale's low price is never worked on less than her last weighing less this.",
  "params.shrinkTellPercent": "More than",
  "params.missing": "Missing animals",
  "params.missingHint":
    "How long an animal the round cannot find stays missing before you are asked whether to write it off as lost. You can write it off sooner from its page.",
  "params.missingWriteOffDays": "Ask after",
  "milkAccount.title": "The week's milk",
  "milkAccount.hint":
    "Into the tank since {since}, against what left the gate, allowing for what is in the tank.",
  "milkAccount.carriedIn": "In the tank when the week began",
  "milkAccount.toBulk": "Into the tank",
  "milkAccount.dispatched": "Out of the gate",
  "milkAccount.stillInTank": "Still in the tank",
  "milkAccount.notAccounted": "Not accounted for",
  "milkAccount.toHouse": "Farm or house use",
  "milkAccount.calves":
    "To calves: {liters} L a day for {calves, plural, one {# calf} other {# calves}} — {perCalf} L each",
  "params.firstServiceMonths": "A crossbred heifer served by",
  "params.deshiFirstServiceMonths": "A deshi heifer served by",
  "params.months": "months",
  "heatWatch.heiferNotServed":
    "Heifer, {age, plural, one {# month} other {# months}} old, not yet served — due by {due, plural, one {# month} other {# months}} · {pen}",
  "heatWatch.heiferNotServedAbout":
    "Heifer, about {age, plural, one {# month} other {# months}} old, not yet served — due by {due, plural, one {# month} other {# months}} · {pen}",
  "heatWatch.heiferAgeUnknown": "Heifer, age not known, not yet served · {pen}",
  "refusal.notMissing": "This animal is not missing: nobody is looking for it",
  "refusal.gdNumberNeeded": "A theft needs the thana's GD number",
  "refusal.noFloatOnTheTrip":
    "No float of its own went on this trip: draw one for it first, or buy with no trip, by bank",
  "refusal.wageTookDraws":
    "This wage took the person's draws, so its amount, person or month cannot be changed alone. Void it and pay it again: the draws are owed again, and the new wage takes them.",
  "refusal.drawAlreadyTaken":
    "A payday has already taken this much of the draw; it cannot go below that, or move to another person",
  "wageDraw.tab": "Wage draws",
  "wageDraw.record": "Record a draw",
  "wageDraw.hint":
    "Money a person takes ahead of payday. It counts as wages the day it goes, and comes off their next wage.",
  "wageDraw.day": "Day drawn",
  "wageDraw.recorded": "Draw recorded",
  "wageDraw.none": "Nobody owes a draw",
  "wageDraw.col.owed": "Still owed",
  "wageDraw.col.draws": "Draws",
  "wageDraw.col.oldest": "Oldest draw",
  "wageDraw.owing": "Draws still owed",
  "wageDraw.listHint":
    "What each person has drawn ahead and still owes. Their next wage takes it off, the oldest first.",
  "wageDraw.atPayday":
    "Owes {owed} in draws: this wage takes off {taken}, and {paid} is paid now.",
  "wageDraw.carried": "The next wage takes off the other {amount}.",
  "wageDraw.correct": "Correct this draw",
  "wageDraw.correctHint":
    "Change what is wrong. A draw that never happened is taken back by putting it to 0. What a payday has already taken off it stays taken. The original stays readable in the audit trail.",
  "refusal.bankNeedsASlip":
    "Cash into or out of the bank needs its slip or check",
  "refusal.holdsNoCash": "Only the owner or a manager holds the farm's cash",
  "refusal.handoverGoesNowhere":
    "Cash is handed from one hand to another, or to or from the bank",
  "cash.tab": "Cash in hand",
  "cash.ownInHands": "Of which, cash in hand",
  "cash.ownInAccounts": "Of which, at the bank and on bKash",
  "cash.venturesInHands": "{amount} in the hands is the ventures'",
  "cash.hint":
    "What each person holds of the farm's cash: the cash money that named their hand, less what they paid out and handed over. Mobile money and the bank name nobody. Open a hand to see what moved.",
  "cash.nobody": "Nobody holds the farm's cash yet",
  "cash.hands": "What each hand holds",
  "cash.col.hand": "Whose hand",
  "cash.col.lastCount": "Last counted",
  "cash.col.ventures": "Ventures' sale cash",
  "cash.col.inHand": "In hand",
  "cash.col.carrier": "Carried by",
  "cash.col.handed": "Handed out",
  "cash.col.bought": "Bought",
  "cash.col.due": "To come back",
  "cash.none": "No cash has moved through this hand yet.",
  "cash.uncountHint":
    "Counted home against the wrong figure: the cash it brought back goes back to the hand that carried it, and the outing is counted afresh.",
  "cash.voidHandover": "Take back",
  "cash.voidHandoverHint":
    "Written twice, or to the wrong hand: the cash is back in the hand it never left. A count of either hand since stands on it.",
  "cash.voidHandoverIt": "Void it: the cash never changed hands",
  "cash.heldBy": "in {name}'s hand",
  "cash.neverCounted": "Not counted yet",
  "cash.forTrip": "A buying trip's float",
  "cash.forTripHint":
    "The farm's cash for a buying trip — ventures may send their own floats on the same lorry — counted home against what it buys for the farm when the lorry is back.",
  "cash.noTrip": "Not for a trip",
  "cash.floatsOut": "Buying trip floats out",
  "cash.floatLine":
    "Carried by {name}: {handed} out, {bought} bought, {due} to come back",
  "cash.outingHint":
    "One count for every float that went on this outing. Count all the cash that came back together; each venture's part goes back into its account, the farm's into your hand.",
  "cash.outingLine": "Went {handed} · bought {bought} · back {due}",
  "cash.outingOverspent":
    "Bought {over} more than its float: another purse's cash paid for it",
  "cash.outingCashBack": "All the cash brought back",
  "cash.outingDue": "Every float together should bring back {due}",
  "cash.outingShort": "{amount} short of what should be back",
  "cash.outingOver": "{amount} more than should be back",
  "cash.outingSlipHint": "Back into its account: {due}",
  "cash.outingDepositedOn": "{venture}: deposited on",
  "cash.outingSlip": "{venture}: deposit slip",
  "cash.outingShared":
    "Other floats went on this outing too: it is counted home once, for all of them.",
  "cash.outingCountWhole": "Count the whole outing home",
  "cash.countHome": "Count home",
  "cash.countHomeTitle": "Count the float home · {trip}",
  "cash.countHomeHint":
    "The cash {name} brought back. It must make the float balance to the {currencyOne} against what the trip bought.",
  "cash.cashBack": "Cash brought back ({currencySign})",
  "cash.countedHome": "The float is counted home",
  "cash.lastCount": "Counted {day}: {counted} found, {expected} expected",
  "cash.countShort": "{amount} short",
  "cash.countOver": "{amount} over",
  "cash.handOver": "Hand over",
  "cash.handOverTitle": "Hand over cash · {name}",
  "cash.handOverHint":
    "Cash passed to another person, or into the bank with its slip. Nothing is earned or spent: it only changes hands.",
  "cash.handedOver": "Handed over",
  "cash.heldForVenture": "of which {amount} is {venture}'s — {tags}",
  "cash.deposit": "Deposit into the venture account",
  "cash.depositTitle": "Deposit into {venture}'s account",
  "cash.depositHint":
    "Bank a venture's sale cash taken at the livestock market, with the deposit slip. The venture account holds it only once it is deposited.",
  "cash.depositTotal": "To be deposited: {amount}",
  "cash.depositDay": "Day it went in",
  "cash.deposited": "Deposited into the venture account",
  "cash.to": "To",
  "cash.whoseHand": "Whose hand took the cash",
  "cash.whoseHandPaid": "Whose hand paid the cash",
  "cash.myOwnHand": "My own",
  "cash.bank": "The bank",
  "cash.amount": "Amount ({currencySign})",
  "cash.slip": "Deposit slip or check",
  "cash.note": "Note",
  "cash.handedTo": "Handed to {name}",
  "cash.handedFrom": "From {name}",
  "cash.toBank": "Into a bank or mobile money account",
  "cash.fromBank": "Out of a bank or mobile money account",
  "cash.draw": "Draw cash from the bank",
  "cash.drawHint":
    "Cash taken out of the farm's bank or mobile money, and whose hand it went into. Nothing is earned or spent: it moves from the account to a hand.",
  "cash.drawFrom": "Out of which account",
  "cash.drawInto": "Into whose hand",
  "cash.drawSlip": "Check number or transaction ID",
  "cash.drawDay": "Day it was drawn",
  "cash.drawn": "Cash drawn",
  "refusal.weighedNeedsAKiloSlip":
    "Only feed bought by the kilo is weighed against the seller's slip",
  "alerts.feedPriceJump":
    "{feed} bought at {currencySign}{price} per {unit}, {percent}% over the last lot at {currencySign}{previous}",
  "alerts.settingsChanged":
    "{name} changed {count, plural, one {one of the farm's settings} other {# of the farm's settings}}",
  "dose.give": "Dose not prescribed",
  "dose.hint":
    "Medicine given on the pharmacy's advice, or anybody's, before the vet saw her. It holds her milk and meat as any dose does, and the vet is told at once. Bought it just now? Write the purchase on the Drugs page too, so the store adds up.",
  "dose.product": "Medicine",
  "dose.pick": "Choose the medicine",
  "dose.givenAt": "When it was given (empty is now)",
  "dose.beforeHerRecord": "Given before the animal was in the app",
  "dose.beforeHerRecordHint":
    "The vet is not told of it as news, it comes out of no store and costs nothing here. Milk and meat are held by it as by any dose.",
  "dose.advice": "Why, and who advised it",
  "dose.holdsOwn":
    "Holds her milk {milk, plural, one {# day} other {# days}} and her meat {meat, plural, one {# day} other {# days}}.",
  "dose.holdsDefault":
    "The vet has not written this medicine's days, so it takes the vet's default: milk {milk, plural, one {# day} other {# days}}, meat {meat, plural, one {# day} other {# days}}.",
  "dose.askTheVet":
    "The vet has written no days for this medicine, and no default. Ask the vet first.",
  "dose.recorded": "Dose written; the vet will be told",
  "dose.group": "Dose {count, plural, one {# animal} other {# animals}}",
  "dose.groupGiven":
    "{count, plural, one {# animal} other {# animals}} dosed; the vet will be told",
  "dose.groupRefused":
    "{count, plural, one {# animal} other {# animals}} could not be dosed",
  "dose.void": "Take it back",
  "dose.voidHint":
    "Written against the wrong animal, or twice: her holds are worked out again without it. Write it again against the animal really given it.",
  "dose.voidIt": "Void it: she was not given this",
  "drugs.defaultDays": "Default withdrawal days",
  "drugs.defaultDaysHint":
    "For a dose given without a prescription, of a medicine with no days written yet. A dose already given keeps the days it took.",
  "drugs.defaultNone":
    "Not written yet: such a dose is refused until you write them.",
  "drugs.defaultSaved": "Default days saved",
  "refusal.askTheVetForDays":
    "The vet has written no withdrawal days for this medicine, nor the farm's default; ask the vet",
  "refusal.diagnosisNotHers": "That diagnosis is another animal's",
  "refusal.medicineCountIncomplete":
    "A medicine count counts every medicine on the list",
  "refusal.givenInTheFuture":
    "A dose cannot be given at a time that has not come yet",
  "refusal.productRetired": "That medicine is retired from the medicine list",
  "alerts.doseNotPrescribed":
    "{tag} was given {product} without a prescription: {advice}. Check her withdrawal",
  "alerts.headCountDiffers":
    "The evening count in {pen} found {counted, plural, one {# animal} other {# animals}}; the register has {expected}",
  "animals.markNotFound": "Mark not found",
  "animals.calved": "She has calved",
  "direct.breeding.confirm":
    "The work for {tag} will be opened and put on today's list. You write it there once opened.",
  "direct.breeding.open": "Open the work",
  "direct.breeding.service": "Write a service",
  "direct.breeding.pregnancyCheck": "Write a pregnancy check",
  "direct.breeding.dryOff": "Write a dry-off",
  "direct.breeding.weaning": "Write a weaning",
  "dose.lotNumber": "Lot number (if there is one)",
  "dose.lotNumberHint":
    "The batch number on the vial or the box. The vaccination register shows it.",
  "direct.beyondReach.manager": "A day this old is the owner's to write.",
  "direct.beyondReach.staff":
    "Days before yesterday are the manager's to write.",
  "direct.beyondReach": "A day this old is beyond what you may write.",
  "refusal.directBeyondStaffReach":
    "Barn staff write today's and yesterday's; older is the manager's",
  "direct.kept":
    "Kept on this phone — it goes to the farm when there is signal",
  "direct.feed.kept":
    "Days of feeding kept on this phone: {count} — they go to the farm when there is signal",
  "refusal.breedingNotForHer": "This work is not for this animal",
  "animals.confirmReady": "Confirm ready for sale",
  "animals.sell": "Sell",
  "animals.markNotFoundHint":
    "It is not in its pen. It stays in the herd while the farm looks for it, and you and the owner are told at once.",
  "animals.markedNotFound": "{tag} marked not found",
  "animals.writeOff": "Write off as lost",
  "animals.writeOffHint":
    "It leaves the herd as lost from the morning the round last looked for it: off the pen boards, the rounds and the head counts. Everything recorded about it stays, and it comes back if it is found.",
  "animals.writeOffCause": "What became of it",
  "animals.writeOffStolen": "Stolen",
  "animals.writeOffGd": "Thana GD number",
  "animals.writeOffDone": "{tag} written off as lost",
  "animals.writeOffVentureHint":
    "It leaves the herd as lost from the morning the round last looked for it. It is {venture}'s, so the farm makes it good: what it has cost the venture to date goes from the farm into the venture account by bank, and its investors lose nothing.",
  "animals.madeGoodReference": "The transfer's reference",
  "animals.madeGoodAmount":
    "Transfer {amount} into the venture's account: what she has cost it so far",
  "animals.madeGoodReferenceHint":
    "The bank transfer from the farm into the venture account that pays for it.",
  "animals.writeOffAsk":
    "Missing {days, plural, one {# day} other {# days}} — write it off as lost?",
  "animals.writtenOff": "Written off as lost on {day}",
  "animals.writtenOffStolen": "Stolen · GD {gd}",
  "animals.foundAfterAll": "Found after all",
  "animals.voidWriteOff": "Wrong tag",
  "animals.voidWriteOffHint":
    "Written off against the wrong tag: she was never lost. She comes back as she was; a venture's animal stays the venture's, and the money she was made good with comes back to the farm.",
  "animals.voidWriteOffIt": "Take the write-off back: she was never lost",
  "owner.lostYear":
    "Lost in 12 months: {count, plural, one {# animal} other {# animals}} · {amount} of what they cost",
} as const;
