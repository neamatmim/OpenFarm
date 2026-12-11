/**
 * English words read only at a desk or in the portal — the portal, the Investors, their Ventures and Returns, the agreement papers and templates, the audit trail, the
 * year's books, and what a push or the evening's post says. Fetched after a shed's
 * screen is drawn, and before any desk or portal page is (`apps/web/src/client.tsx`, the root route).
 */
export const enDesk = {
  "payables.tab": "Supplier payments",
  "payables.title": "Supplier payment plan",
  "payables.hint":
    "Unpaid bills, grouped by supplier and ordered by their due date.",
  "payables.asOf": "As of {date}",
  "payables.outstanding": "Total outstanding: {money}",
  "payables.beforeToday": "Due before today",
  "payables.next7": "Due in the next 7 days",
  "payables.next30": "Due in the next 30 days",
  "payables.month": "Due by month-end",
  "payables.monthHint": "Through {date}, including overdue bills",
  "payables.windowsHint":
    "The 7- and 30-day periods include today and exclude overdue bills. The 30-day total includes the 7-day total; these figures should not be added together.",
  "payables.search": "Search supplier, phone or invoice",
  "payables.show": "Show bills",
  "payables.all": "All unpaid bills",
  "payables.today": "Due today",
  "payables.shown":
    "{count, plural, one {# bill shown} other {# bills shown}} · {money} outstanding",
  "payables.supplierShown": "Outstanding on the bills shown: {money}",
  "payables.viewInvoice": "View invoice",
  "payables.viewNamed": "View invoice {number} from {supplier}",
  "payables.payNamed": "Record payment for invoice {number} from {supplier}",
  "payables.viewPlan": "View payment plan",
  "payables.empty": "No unpaid supplier bills",
  "payables.emptyHint":
    "Credit and partially paid feed invoices will appear here until their recorded balance is paid.",
  "payables.noMatches": "No bills match this view",
  "payables.noMatchesHint":
    "Change the period or search to see other unpaid bills.",
  "audit.entity.counterparty": "Buyer or seller",
  "audit.entity.supplier": "Supplier",
  "audit.entity.supplier_invoice": "Supplier invoice",
  "audit.entity.farm_product": "Farm product",
  "audit.entity.farm_product_movement": "Product made or used",
  "audit.entity.crop": "Crop",
  "audit.entity.crop_line": "Entry of a crop",
  "audit.entity.store_sale": "Sold out of the store",
  "audit.entity.planned_money": "Planned money",
  "audit.entity.semen": "Semen",
  "audit.entity.straw_movement": "Straws bought, lost or counted",
  "audit.entity.wage_earner": "Wage earner",
  "audit.entity.attendance": "Attendance",
  "audit.entity.reservation": "Reservation",
  "audit.entity.earnest_money": "Earnest money",
  "audit.entity.supplier_held": "Held by a supplier",
  "audit.entity.supplier_held_use": "Gone of what a supplier held",
  "audit.entity.supplier_payment": "Supplier payment",

  "audit.entity.feed_purchase_order": "Feed order",
  "portal.account.title": "Your account",
  "portal.account.hint":
    "Your record as the farm holds it, who to ask about it, your password, and where you are signed in.",
  "portal.account.details": "Your details",
  "portal.account.detailsHint":
    "As the farm holds them, with most of the digits hidden. If anything is wrong, ask the farm's Owner to put it right.",
  "portal.account.farm": "The farm",
  "portal.account.farmHint":
    "Who to ask about your Ventures, your papers or your details.",
  "portal.account.farmName": "Farm",
  "portal.account.password": "Password",
  "portal.account.passwordHint":
    "Choose a new one. Everywhere else you are signed in is signed out with it.",
  "portal.account.current": "Your password now",
  "portal.account.change": "Change password",
  "portal.account.passwordChanged":
    "Password changed. You are signed out everywhere else.",
  "portal.account.wrongPassword": "That is not your password now.",
  "portal.account.tooMany": "Too many tries. Wait a minute and try again.",
  "portal.account.signedIn": "Where you are signed in",
  "portal.account.signedInHint":
    "A sign-in lasts a working day, then you sign in again.",
  "portal.account.signOutOthers": "Sign out everywhere else",
  "portal.account.othersSignedOut": "Signed out everywhere else",
  "portal.account.othersNotSignedOut":
    "Could not sign the others out. Try again.",
  "portal.account.aBrowser": "A browser",
  "portal.account.since": "Since {when}",
  "portal.account.here": "This device",
  "portal.activity.title": "In the portal",
  "portal.activity.cameIn": "Took the invitation up",
  "portal.activity.lastIn": "Last in",
  "portal.activity.signedIn": "Signed in now",
  "portal.activity.places":
    "{count, plural, one {On # device} other {On # devices}}",
  "portal.activity.read": "Papers they read, the latest first",
  "portal.activity.readNothing": "No paper read yet",
  "portal.activity.requested": "Their requests to join",
  "portal.adviserSwitchesOn": "On: {count}",
  "portal.adviserSwitches": "Waiting on the advisers",
  "portal.adviserSwitchesHint":
    "To turn on once the lawyer and the Shariah scholar have seen them: projections, return on capital, agreeing in the app, Pay-in Notes and applications by link.",
  "portal.askTheFarm": "Questions? Call {farm} on {phone}.",
  "portal.noConnection": "No connection",
  "portal.noConnectionHint":
    "This phone is not online. The portal keeps nothing on the phone, so it shows no old figures — the page comes back once the connection does.",
  "portal.endedTitle": "Please sign in again",
  "portal.endedHint":
    "You were signed in for a working day, so the portal signed you out to keep your figures safe.",
  "portal.forgot":
    "Forgotten your password? Ask the farm's Owner for a new code and set a new password with it.",
  "portal.heldNow": "Your capital held now",
  "portal.profit": "Your share of the profit",
  "portal.ventures.hint":
    "Every Venture you are in or have been in. Open one to read how it stands, and its papers.",
  "portal.ventures.finished": "Finished",
  "portal.ventures.venture": "Venture",
  "portal.ventures.stage": "Stage",
  "portal.ventures.paidOn": "Paid on",
  "portal.ventures.noneRunning": "None of your Ventures is running now",
  "portal.ventures.noneFinished": "None of your Ventures has finished yet",
  "portal.ventures.all": "All your Ventures",
  "portal.yourVentures": "Your Ventures",
  "portal.notice":
    "This portal is not a public offer. Joining a Venture is only by an Agreement signed in person with the farm, and no money moves through this portal.",
  "portal.nav.raising": "Raising",
  "portal.open.new": "New",
  "portal.open.newLine": "{name} is now raising capital. Decided by {day}.",
  "portal.open.countLine":
    "{count, plural, one {# Venture is} other {# Ventures are}} raising capital.",
  "portal.open.see": "See",
  "portal.open.title": "Ventures raising capital",
  "portal.open.hint":
    "Ventures the farm is still raising capital for. Joining is only by signing a stamped Agreement with the farm, in person.",
  "portal.open.none":
    "The farm is not raising capital for any Venture just now",
  "portal.open.closed": "No longer taking requests",
  "portal.open.unit": "One Unit",
  "portal.open.target": "Raising",
  "portal.open.floor": "Floor",
  "portal.open.decideBy": "Decided by",
  "portal.open.cattleBudget": "For buying cattle",
  "portal.open.runningBudget": "For keeping them",
  "portal.open.fromTheFarm": "From the farm",
  "portal.open.rules": "Before you ask",
  "portal.open.ruleFloor":
    "If {floor} has not been raised by {day}, every {currencyOne} comes back to you and nothing is bought.",
  "portal.open.ruleLoss":
    "A loss is shared by the same split: your part of it comes off your capital.",
  "portal.open.ruleNoReturn": "No return is guaranteed.",
  "portal.open.ruleSigning":
    "Joining is only by signing a stamped Agreement with the farm, in person. Nothing is paid or signed here.",
  "portal.open.back": "All Ventures raising capital",
  "portal.open.notFound": "This Venture is not being offered",
  "portal.request.title": "Ask to join",
  "portal.request.units": "How many Units",
  "portal.request.comesTo":
    "{units, plural, one {# Unit} other {# Units}} come to {amount}",
  "portal.request.note": "A note for the farm, if you like",
  "portal.request.notePlaceholder": "Such as: I can pay after Eid",
  "portal.request.bindsNobody":
    "Asking binds neither you nor the farm. It holds no Units for you and moves no money. Joining is only by signing a stamped Agreement with the farm, in person.",
  "portal.request.untilAnswered":
    "You can change or withdraw it until the farm answers.",
  "portal.request.send": "Send my request",
  "portal.request.change": "Change my request",
  "portal.request.withdraw": "Withdraw my request",
  "portal.request.sent": "Your request is sent",
  "portal.request.changed": "Your request is changed",
  "portal.request.withdrawn": "Your request is withdrawn",
  "portal.request.yours":
    "You asked for {units, plural, one {# Unit} other {# Units}} ({amount}) on {day}.",
  "portal.requests.all": "All your requests",
  "portal.requests.live": "Still open",
  "portal.requests.past": "Earlier",
  "portal.requests.none": "You have not asked to join a Venture",
  "portal.requests.noneHint":
    "Ask from a Venture the farm is raising capital for. A request binds nobody.",
  "portal.requests.failed": "Your requests could not be read",
  "portal.requests.comeAndSign": "The farm will sign with you for {venture}",
  "portal.owed.line": "{amount} still to pay on {venture}.",
  "portal.owed.how": "How to pay",
  "portal.owed.notPaid":
    "{amount} was not paid on {venture}, which takes no more capital: your share is by what you paid.",
  "portal.owed.due": "{amount} is due now on {venture}.",
  "portal.owed.dueMissed":
    "{amount} is due now on {venture}, {missed} of it missed.",
  "portal.noVenturesHint":
    "A Venture shows here once you have signed its Agreement with the farm, in person.",
  "portal.noPapersHint":
    "Your papers show here once you are in a Venture: the joining letter first, then the progress statement and the settlement.",
  "portal.open.noneHint":
    "When the farm raises capital for a new Venture and shows it to you, it appears here.",
  "portal.money.noneHint":
    "Money shows here once your capital comes in to a Venture's account.",
  "portal.requests.step.asked": "Asked",
  "portal.requests.step.answered": "The farm's answer",
  "portal.requests.step.signed": "Signed",
  "portal.requests.comesTo": "Comes to",
  "portal.requests.askedOn": "Asked on",
  "portal.requests.lastChange": "Last change",
  "portal.requests.yourNote": "Your note",
  "portal.requests.history": "History",
  "portal.requests.history.made":
    "{units, plural, one {Asked for # Unit} other {Asked for # Units}}",
  "portal.requests.history.changed":
    "{units, plural, one {Changed to # Unit} other {Changed to # Units}}",
  "portal.requests.history.withdrawn": "Withdrawn",
  "portal.requests.history.yes": "The farm said it will sign with you",
  "portal.requests.history.no": "The farm said not this time",
  "portal.requests.history.closed": "Closed",
  "portal.request.withdrawTitle": "Withdraw this request?",
  "portal.request.withdrawWhy":
    "A request binds nobody. You can ask again while the Venture is still offered.",
  "portal.request.earlier":
    "Your earlier request, {units, plural, one {# Unit} other {# Units}}: {state}, {day}.",
  "portal.requests.title": "Your requests to join",
  "portal.requests.hint":
    "What you have asked the farm for, and where each stands. A request binds nobody.",
  "portal.requests.state.waiting": "Waiting for the farm",
  "portal.requests.state.come_and_sign": "The farm will sign with you",
  "portal.requests.state.not_this_time": "Not this time",
  "portal.requests.state.withdrawn": "Withdrawn",
  "portal.requests.state.signed": "Signed",
  "portal.requests.state.closed": "Closed",
  "portal.request.refused.notShown":
    "The farm is no longer showing this Venture",
  "portal.request.refused.pastDecideBy":
    "Its decide-by day has passed, so it takes no more requests",
  "portal.request.refused.wrongState":
    "This Venture is no longer raising capital",
  "portal.request.refused.retired":
    "The farm cannot take a request from you just now. Please call the farm.",
  "portal.request.refused.alreadySigned":
    "You have signed for this Venture already",
  "portal.request.refused.beyondVenture":
    "This Venture does not have that many Units",
  "portal.request.refused.answered":
    "The farm has answered this request already",
  "portal.request.refused.notLive":
    "This request is no longer waiting on anybody",
  "portal.request.refused.noSuch": "There is no such request",
  "portal.request.refused.askedTwice":
    "You asked twice at once. Look again: your request is kept only once.",
  "portal.request.willSign":
    "The farm will sign {units, plural, one {# Unit} other {# Units}} with you.",
  "portal.request.callToSign":
    "Call {farm} on {phone} to arrange signing the Agreement in person.",
  "portal.request.callTheFarm":
    "The farm will call you to arrange signing the Agreement in person.",
  "portal.request.stillWithdraw":
    "If you cannot after all, you can still withdraw.",
  "portal.request.notThisTime": "The farm's answer: not this time.",
  "portal.requests.closed.venture_buying":
    "Closed: the farm has stopped gathering capital for this Venture and started buying.",
  "portal.requests.closed.venture_canceled":
    "Closed: this Venture was called off.",
  "portal.requests.closed.taken_out_of_portal":
    "Closed: the farm is no longer taking requests for this Venture.",
  "portal.requests.closed.investor_retired":
    "Closed by the farm. Please call the farm if you want to know more.",

  /** How to pay, on an Investor's own signed Agreement while its capital is owed. */
  "portal.pay.title": "How to pay",
  "portal.pay.hint":
    "By bank transfer, check or deposit slip from your own bank — never cash, and never through this portal.",
  "portal.pay.dueNow": "Due now",
  "portal.pay.next": "Next monthly sum",
  "portal.pay.noneLeft": "None left",
  "portal.pay.owed": "Still to pay",
  "portal.pay.code": "Your Pay-in Code",
  "portal.pay.codeHint":
    "Write it on the transfer, so the farm knows the money is yours",
  "portal.pay.decideBy": "The farm decides by",
  "portal.pay.noAccount": "The farm will tell you where to pay.",
  "portal.payIn.title": "Money you have sent",
  "portal.payIn.hint":
    "Sent money towards this Venture? Tell the farm here. The farm checks its account and records it — nothing is paid through the portal.",
  "portal.payIn.tell": "I have sent money",
  "portal.payIn.sheetTitle": "Tell the farm you have sent money",
  "portal.payIn.sheetHint":
    "Send the money to the Venture Account first, with your Pay-in Code {code} on it. This only tells the farm — it does not pay.",
  "portal.payIn.amount": "How much you sent",
  "portal.payIn.sentOn": "The day you sent it",
  "portal.payIn.way": "How you sent it",
  "portal.payIn.way.bank_transfer": "Bank transfer",
  "portal.payIn.way.check": "Check",
  "portal.payIn.way.deposit_slip": "Paid in at the bank",
  "portal.payIn.way.mobile_money": "Mobile money to the Venture Account",
  "portal.payIn.reference.bank_transfer": "The transfer's reference",
  "portal.payIn.reference.check": "The check's number",
  "portal.payIn.reference.deposit_slip": "The deposit slip's number",
  "portal.payIn.reference.mobile_money": "The transaction ID (TrxID)",
  "portal.payIn.referenceHint":
    "As the bank or the app printed it, so the farm can find it.",
  "portal.payIn.photo":
    "A photo of the slip or the screenshot, if you have one",
  "portal.payIn.takePhoto": "Add a photo",
  "portal.payIn.send": "Tell the farm",
  "portal.payIn.saveChange": "Save the change",
  "portal.payIn.sent": "The farm has been told",
  "portal.payIn.changed": "Your note is changed",
  "portal.payIn.withdrawn": "Your note is withdrawn",
  "portal.payIn.change": "Change",
  "portal.payIn.withdraw": "Withdraw",
  "portal.payIn.withdrawTitle": "Withdraw this note?",
  "portal.payIn.withdrawWhy":
    "The farm stops looking for this money. If you send it later, tell the farm again.",
  "portal.payIn.state.waiting": "Being checked",
  "portal.payIn.state.received": "Received",
  "portal.payIn.state.not_found": "Not found",
  "portal.payIn.state.withdrawn": "Withdrawn",
  "portal.payIn.state.closed": "Closed",
  "portal.payIn.said": "{amount} · {way}",
  "portal.payIn.reference": "Reference {reference}",
  "portal.payIn.withPhoto": "Photo sent",
  "portal.payIn.waitingSay": "The farm will check its account and record it.",
  "portal.payIn.receivedSay":
    "The farm found it and recorded it as your capital.",
  "portal.payIn.receivedSayAmount":
    "The farm found it, and recorded your capital from it as {amount}.",
  "portal.payIn.notFoundSay": "The farm did not find it in the account:",
  "portal.payIn.closed.nothing_owed":
    "Closed: nothing is owed on this Agreement any more.",
  "portal.payIn.closed.venture_takes_no_capital":
    "Closed: this Venture takes no more capital.",
  "portal.payIn.closed.investor_retired": "Closed.",
  "portal.payIn.beingChecked":
    "{amount} of it you told the farm you sent — being checked.",
  "portal.payIn.refused.pay_in_notes_off":
    "The farm is not taking these notes in the portal just now.",
  "portal.payIn.refused.pay_in_day_ahead": "That day has not come yet.",
  "portal.payIn.refused.pay_in_over_owed":
    "That is more than this Agreement still owes, counting the notes you have already sent.",
  "portal.payIn.refused.agreement_has_no_paper":
    "The farm has not filed your stamped Agreement yet. Please call the farm.",
  "portal.payIn.refused.venture_takes_no_capital":
    "This Venture takes no more capital.",
  "portal.payIn.refused.investor_retired": "Please call the farm.",
  "portal.payIn.refused.venture_has_no_account":
    "The farm has not said where to pay for this Venture yet. Please call the farm.",
  "portal.payIn.refused.no_such_agreement": "This Agreement is not yours.",
  "portal.payIn.refused.no_such_pay_in_note": "This note is not yours.",
  "portal.payIn.refused.pay_in_note_not_waiting":
    "The farm has already answered this note.",
  "portal.pay.onlyThisAccount":
    "The farm will only ever ask you to pay into the Venture's bank account shown above. If anyone gives you another account, do not pay.",
  "portal.pay.onlyThisPage":
    "The farm will tell you on this page where to pay, and will only ever ask you to pay into the account it shows here. If anyone gives you an account another way, do not pay.",
  "portal.pay.callTheFarm": "Call the farm on {phone}.",
  "portal.pay.callTheFarmNoPhone": "Call the farm.",

  "portal.account.new": "New password",
  "portal.money.hint":
    "Every {currencyOne} of yours that moved: capital in, capital sent back, and payouts.",
  "portal.money.none": "None of your money has moved yet",
  "portal.money.toYou": "Back to you",
  "portal.percent": "{percent}%",
  "portal.farmTakes":
    "The farm takes {percent}%, after your capital is returned in full",
  "portal.nav.portfolio": "Portfolio",
  "portal.nav.account": "Account",
  "portal.anInvestor": "Investor",
  "portal.allocation": "Where your capital is",
  "portal.allocationHint": "The capital held now, by Venture.",
  "portal.stageOf": "Step {at} of {of} · {stage}",
  "portal.dates.title": "Key dates",
  "portal.dates.signed": "You signed",
  "portal.dates.capitalIn": "Your capital came in",
  "portal.dates.window": "Sale window",
  "portal.dates.paidOut": "Your payout was sent",
  "portal.tab.spending": "Spending",
  "portal.tab.security": "Security",
  "portal.sums.paidInOf": "{paid} of {promised} promised, paid in · {percent}%",
  "portal.sums.running": "Ventures running",
  "portal.sums.settledCount":
    "{count, plural, one {# settled} other {# settled}}",
  "portal.nav.money": "Money",
  "portal.nav.papers": "Papers",
  "portal.moneyTitle": "Your money",
  "portal.money.paidIn": "Capital you paid in",
  "portal.noPapers": "No papers yet",
  "portal.closed":
    "The investor portal is not open to you. Ask the farm's Owner.",
  "portal.title": "Investor portal",
  "investors.emailNotConfirmed": "Not confirmed in the portal yet",
  "investors.emailConfirmed": "Confirmed in the portal {day}",
  "investors.emailWrong": "That does not look like an email address",
  "investors.emailHint":
    "Optional. Once they confirm it in the portal, the codes for agreeing to papers go here as well as to their phone; changed, they confirm it again.",
  "investors.signatoryEmail": "Signatory's email",
  "investors.email": "Email",
  "investors.whatTheySee": "What invited investors see",
  "portal.signInTitle": "Investor sign-in",
  "portal.signInHint":
    "Sign in with the phone number the farm has for you and the password you chose.",
  "portal.signInRefused": "Could not sign in",
  "portal.phone": "Phone number",
  "portal.phoneNotMobile":
    "That is not a mobile number. One from outside {farmCountry} starts with + and its country code.",
  "portal.sessionNote": "You stay signed in for a working day.",
  "portal.firstTimeHint":
    "First time here, or forgotten your password: set it with the Owner's code.",
  "portal.resetTitle": "Set a new password",
  "portal.whoYouAre": "Who you are",
  "portal.passwordSection": "Choose a password",
  "portal.passwordLongEnough":
    "At least {min, plural, one {# character} other {# characters}}",
  "portal.passwordsMatch": "The two passwords match",
  "portal.promise.title":
    "Your Ventures, your papers and your money, in one place.",
  "portal.promise.progress":
    "How each Venture is going: its animals, their weights, its stage.",
  "portal.promise.papers":
    "Your Agreements and statements, to read whenever you like.",
  "portal.promise.money":
    "Every {currencyOne} you paid in, and every {currencyOne} paid to you.",
  "portal.promise.foot": "For Investors the farm has invited.",
  "portal.fillBoth": "Enter your phone number and your password.",
  "portal.fillAll":
    "Enter your phone number and the farm's code, and choose a password that meets both needs listed.",
  "portal.haveCode": "Have a code from the farm? Set your password",
  "portal.haveAccount": "Already have a password? Sign in",
  "portal.joinTitle": "Set up your access",
  "portal.joinHint":
    "Enter your phone number, the code the farm's Owner gave you, and a password of your own.",
  "portal.code": "Code from the farm",
  "portal.newPassword": "Your password",
  "portal.passwordAgain": "The password again",
  "portal.notTheSame": "The two passwords are not the same.",
  "portal.join": "Set password and sign in",
  "portal.refused.wrongCode":
    "That phone number and code do not match an invitation, or the code has run out. Ask the Owner for a new one.",
  "portal.refused.closed":
    "The investor portal is not open. Ask the farm's Owner.",
  "portal.refused.notAnInvestor":
    "Your access to the portal has closed. Ask the farm's Owner.",
  "portal.refused.passwordTooShort": "The password is too short.",
  "portal.refused.phoneNotMobile":
    "Their phone is not a mobile number, which is what they sign in with. Put their number right first: one from outside {farmCountry} with + and its country code.",
  "portal.refused.phoneHasPortal":
    "Another Investor on the same phone already has the portal.",
  "portal.refused.retired": "Restore them before inviting them.",
  "portal.homeTitle": "Your portfolio",
  "portal.homeHint":
    "Every Venture your money is in, and how each is doing today.",
  "portal.noVentures": "You are not in any Venture yet",
  "portal.units": "Units",
  "portal.unitsHeld": "{count, plural, one {# unit} other {# units}}",
  "portal.capital": "Your capital",
  "portal.split": "Profit split",
  "portal.splitLine": "You {investors}% · Farm {farm}%",
  "portal.window": "Sale window",
  "portal.preview.band": "This is {name}'s portal as they would see it today.",
  "portal.preview.bandHint":
    "They cannot see you here, and nothing you do here reaches them.",
  "portal.preview.back": "Back to {name}",
  "portal.preview.onlyThey": "Only {name} can do this, from their own sign-in.",
  "portal.preview.seeAsTheyDo": "See as they do",
  "portal.preview.seeAsTheyDoHint":
    "Read their portal as they would today, before you invite them. They won't know.",
  "portal.yourData.link": "How the farm keeps your data",
  "portal.yourData.back": "Back to the portal",
  "portal.yourData.notReady": "The farm is still writing this down",
  "portal.yourData.notReadyHint":
    "Ask {farm} what it keeps about you and why: {phone}.",
  "portal.yourData.notReadyAsk": "Ask {farm} what it keeps about you and why.",
  "portal.yourData.failed": "This could not be read just now",
  "portal.yourData.closed": "The portal is closed",
  "portal.back": "Your portfolio",
  "portal.ventureHint":
    "How the Venture stands today. Days are counted and weights are read; nothing here is a forecast.",
  "portal.ventureHintWithProjection":
    "How the Venture stands today. Days are counted and weights are read; only “{title}” below is an estimate, and it is not a promise.",
  "portal.amendedOn": "Amended on",
  "portal.unitsShare":
    "{count, plural, one {# unit} other {# units}} · {share}% of the Venture",
  "portal.animals": "Animals standing",
  "portal.animalsHint": "{sold} sold · {died} died",
  "portal.animalsLost": "{lost} lost, made good by the farm",
  "portal.daysToWindow": "Days to the sale window",
  "portal.windowHint": "A count of days, not a promise",
  "portal.herd": "The animals",
  "portal.herdHint":
    "Averages over the {weighed, plural, one {# animal} other {# animals}} weighed since they arrived.",
  "portal.arrivedKg": "On arrival {kg}",
  "portal.photos": "Photographs",
  "plan.title": "Venture plan",
  "plan.hint":
    "What you mean to buy, and what a kilo will sell at. The plan made before buying begins is what the venture is measured against; later changes are revisions, kept with their reason. Yours alone.",
  "plan.none":
    "No plan yet. Write one and this page shows what the venture may make, and later how it is doing against the plan.",
  "plan.write": "Write the plan",
  "plan.change": "Change the plan",
  "plan.band": "{from} to {to} kg",
  "plan.col.band": "Weight bought at",
  "plan.col.animals": "Animals",
  "plan.col.price": "{currencySign} a kg",
  "plan.col.cost": "Cost",
  "plan.col.gain": "Gain a day",
  "plan.col.sale": "Each at sale",
  "plan.total": "Altogether",
  "plan.over": "{over} over the cattle budget",
  "plan.version": "Version {version}, {day}",
  "plan.baseline": "Baseline",
  "plan.measuredAgainst": "Measured against its baseline, version {version}.",
  "plan.revision": "Revised: {reason}",
  "plan.sheetHint":
    "Each band is so many animals bought between two weights, at a price a kg, putting on so much a day. Every save is kept.",
  "plan.animals": "Animals",
  "plan.addLine": "Add a band",
  "plan.rationsSay": "Your rations: {range} for a crossbred bull of {kg} kg",
  "plan.rationsSayBreed": "Your rations: {range} for a {breed} bull of {kg} kg",
  "plan.rationsSayDeshi":
    "Your rations: {range} for a {breed} bull of {kg} kg — deshi, at the farm's {percent}%",
  "plan.rationsSayBreedShare":
    "Your rations: {range} for a {breed} bull of {kg} kg — at its own {percent}%",
  "plan.anyBreed": "Any breed",
  "plan.buying": "Buying",
  "plan.selling": "Selling",
  "plan.weightBought": "Weight when bought",
  "plan.weightTo": "Up to",
  "plan.pricePerKg": "Price a kg",
  "plan.gainPerDay": "Gain a day",
  "plan.unit.kg": "kg",
  "plan.unit.kgPerDay": "kg/day",
  "plan.unit.moneyPerKg": "{currencySign}/kg",
  "plan.lineSum": "{kg} kg for {cost} · {saleKg} kg each by the window",
  "plan.sum.animals": "Animals",
  "plan.sum.cost": "Cattle cost",
  "plan.sum.left": "{amount} left of {budget}",
  "plan.sum.over": "{amount} over the {budget} budget",
  "plan.sum.saleKg": "Weight by the window",
  "plan.saleHint":
    "A kg of live weight, at the price the plan expects to sell for.",
  "plan.byWeightHint":
    "Where you expect heavier or lighter animals to fetch another price a kg. Each is sold at the price for what she will weigh then.",
  "plan.fact.saleByWeight": "Sale price a kg, by weight",
  "plan.deathsShort": "May die before sale",
  "plan.fact.sale": "Sells at, a kg",
  "plan.fact.days": "Days on feed",
  "plan.useGain": "Use {kg}",
  "plan.removeLine": "Remove this band",
  "plan.lineOf": "Band {number}",
  "plan.deathsHint":
    "Taken off the low end of the projection only; the high end is every animal living.",
  "plan.deathsOutOfRange": "Between 0 and 50",
  "plan.reason": "Why the plan changes",
  "plan.reasonHint":
    "Buying has begun: the plan made before stays what the venture is measured against, and this is kept as a revision.",
  "plan.refused.reason": "A plan changed after buying began needs its reason",
  "plan.refused.ended": "A venture that has ended has nothing left to plan",
  "plan.vs.title": "Plan against actual",
  "plan.vs.buying": "Buying",
  "plan.vs.growth": "Growth",
  "plan.vs.money": "Money",
  "plan.vs.planned": "Planned",
  "plan.vs.bought": "Bought",
  "plan.vs.plannedCost": "Planned cost",
  "plan.vs.cost": "Cost",
  "plan.vs.heads":
    "{count, plural, one {# animal} other {# animals}} at {perKg} a kg",
  "plan.vs.count": "{count, plural, one {# animal} other {# animals}}",
  "plan.vs.outside": "Outside every band",
  "plan.vs.plannedToday": "Planned a head by today",
  "plan.vs.actualToday": "A head today",
  "plan.vs.weighedOf":
    "{count, plural, one {# animal weighed} other {# animals weighed}}",
  "plan.vs.noneWeighed": "None weighed yet",
  "plan.vs.atWindow": "Planned a head at the window",
  "plan.vs.row.cattle": "Cattle",
  "plan.vs.row.running": "Running",
  "plan.vs.row.result": "Result",
  "plan.vs.col.plan": "Plan",
  "plan.vs.col.now": "Now",
  "plan.vs.endedNoProjection": "Ended: nothing projected",
  "plan.saved": "The plan is saved",
  "agreeInApp.switch.title": "Agreements agreed in the app",
  "agreeInApp.switch.show": "Turn on",
  "agreeInApp.switch.hide": "Turn off",
  "agreeInApp.switch.shownHint":
    "Agreements and Amendments may be agreed in the app, with no stamp or e-challan: you offer, the Investor agrees in the portal, you approve.",
  "agreeInApp.switch.hiddenHint":
    "Off. New Agreements and Amendments are signed on stamped paper.",
  "agreeInApp.switch.confirmTitle": "Turn on agreeing in the app?",
  "agreeInApp.switch.confirmWhy":
    "An Agreement or Amendment agreed in the app carries no stamp: before a court or the Arbitrator it counts only once the duty and a penalty of ten times it are paid. You chose to accept that risk. Once on, you may offer new Agreements and Amendments in the app, and Investors agree to them with a code the farm sends them. Stamped paper stays available for every paper.",
  "agreeInApp.switch.shownDone": "Agreeing in the app is on",
  "agreeInApp.switch.hiddenDone": "Agreeing in the app is off",
  "agreeInApp.route": "Agreed in the app",
  "agreeInApp.sheetHint":
    "No stamp or e-challan. The Investor reads this Agreement's paper in the portal and agrees to it; once you approve, the Agreement is written.",
  "agreeInApp.offer": "Send to agree",
  "agreeInApp.offered": "The Agreement is sent",
  "agreeInApp.offeredHint":
    "Once the Investor agrees in the portal, it shows on the Venture's investors for you to approve.",
  "agreeInApp.waitingTitle": "Waiting to be agreed in the app",
  "agreeInApp.waitingHint":
    "An Agreement sent is not an Agreement until you approve it — it holds no Units.",
  "agreeInApp.offerTerms":
    "{units, plural, one {# Unit} other {# Units}} · {percent}% to the Investor",
  "agreeInApp.offeredOn": "Sent {on}",
  "agreeInApp.agreedOn": "Agreed {on}",
  "agreeInApp.standing.offered": "Waiting for them",
  "agreeInApp.standing.agreed": "Agreed — approve it",
  "agreeInApp.approve": "Approve",
  "agreeInApp.withdraw": "Withdraw",
  "agreeInApp.withdrawn": "The offer is withdrawn",
  "agreeInApp.agreedBadge": "Agreed in the app",
  "agreeInApp.refusal.agreements_in_app_off":
    "Agreeing in the app is turned off on this farm.",
  "agreeInApp.refusal.investor_not_in_portal":
    "They have not joined the portal, or it is shut — they cannot agree in the app. Sign on stamp instead.",
  "agreeInApp.refusal.offer_already_made":
    "An Agreement is sent to them on this Venture already; withdraw it before sending another.",
  "agreeInApp.refusal.offer_not_agreed": "The Investor has not agreed yet.",
  "agreeInApp.refusal.offer_withdrawn": "This offer was withdrawn.",
  "agreeInApp.refusal.venture_moved_on":
    "This Venture has moved on since, and no longer takes this offer.",
  "agreeInApp.refusal.offer_already_approved":
    "This is approved — it is an Agreement now.",
  "agreeInApp.refusal.venture_units_gone":
    "This Venture has not that many Units left. Withdraw the offer and send it again for fewer.",
  "agreeInApp.refusal.investor_cap_reached":
    "The farm has as many Investors as it may.",
  "agreeInApp.refusal.paper_changed_since":
    "The paper you read is not the one sent. Open it again and read it.",
  "agreeInApp.portal.title": "{venture}: your Agreement",
  "agreeInApp.portal.hint":
    "The farm has sent you an Agreement for {units, plural, one {# Unit} other {# Units}}, {percent}% of the profit yours. Read the whole paper and, if you agree, press below — no stamp is needed.",
  "agreeInApp.portal.agreedHint":
    "You have agreed. Once the farm approves it, it is your Agreement, and its Pay-in Code shows on your Venture.",
  "agreeInApp.portal.read": "Read the Agreement",
  "agreeInApp.portal.readAgain": "Read it again",
  "agreeInApp.portal.paperTitle": "Mudaraba Investment Agreement",
  "agreeInApp.portal.agreeHint":
    "Read it all, then ask for a code: the farm sends one to your mobile (and your confirmed email). Entering it and pressing “I agree” records your agreement to this paper, as it is — as your signature would.",
  "agreeInApp.portal.sendCode": "Send me a code",
  "agreeInApp.portal.sendAgain": "Send again",
  "agreeInApp.portal.code": "Code",
  "agreeInApp.portal.codeSentSms":
    "The code went by text to {phone}. Enter it within {minutes, plural, one {# minute} other {# minutes}} and press “I agree”.",
  "agreeInApp.portal.codeSentEmail":
    "The code went by email to {email}. Enter it within {minutes, plural, one {# minute} other {# minutes}} and press “I agree”.",
  "agreeInApp.portal.codeSentBoth":
    "Codes went by text to {phone} and by email to {email}; either will do. Enter one within {minutes, plural, one {# minute} other {# minutes}} and press “I agree”.",
  "agreeInApp.refusal.wrong_code": "That is not the code we sent.",
  "agreeInApp.refusal.code_expired": "That code has run out — ask for another.",
  "agreeInApp.refusal.code_used":
    "That code was used already — ask for another.",
  "agreeInApp.refusal.too_many_codes":
    "Too many wrong codes — try again in fifteen minutes.",
  "agreeInApp.refusal.code_sent_just_now":
    "A code was sent just now — you can ask again shortly.",
  "agreeInApp.refusal.code_not_sent":
    "The code did not go — try again in a minute.",
  "agreeInApp.refusal.no_signing_clause":
    "Your consent has no signing clause: sign the new one at your next visit to the farm. Until then, you sign on paper.",
  "agreeInApp.refusal.no_way_to_send_a_code":
    "The farm cannot send you a code yet; tell the farm.",
  "agreeInApp.refusal.already_agreed": "You have agreed to it already.",
  "agreeInApp.proof": "Code by {way} to {to} · agreed {on} · from {from}",
  "agreeInApp.proofBySms": "text",
  "agreeInApp.proofByEmail": "email",
  "agreeInApp.ways.both": "Signing codes go by text and by email.",
  "agreeInApp.ways.smsOnly":
    "Signing codes go by text; no email sender is set up.",
  "agreeInApp.ways.emailOnly":
    "Signing codes go by email only: there is no text gateway, so nobody without a confirmed email can agree in the app.",
  "agreeInApp.ways.none":
    "There is no way to send signing codes yet: until a text gateway or an email sender is set up, nobody can agree in the app.",
  "agreeInApp.ready.noClause":
    "Cannot agree in the app: their consent has no signing clause.",
  "agreeInApp.ready.noWay":
    "Cannot agree in the app: there is no way to send them a code.",
  "agreeInApp.ready.both": "Can agree in the app: codes go by text and email.",
  "agreeInApp.ready.sms": "Can agree in the app: codes go by text.",
  "agreeInApp.ready.email": "Can agree in the app: codes go by email.",
  "agreeInApp.portal.withdraw": "Withdraw my agreement",
  "agreeInApp.portal.withdrawTitle": "Withdraw your agreement?",
  "agreeInApp.portal.withdrawWhy":
    "Until the farm approves it, your agreement is yours to take back. Withdrawn, the paper waits on you again, and you may agree to it again with a new code.",
  "agreeInApp.portal.withdrawn": "Your agreement is withdrawn",
  "agreeInApp.portal.withdrawTooLate":
    "The farm has approved it already; it is part of your Agreement now.",
  "agreeInApp.agreementWithdrawn": "The Investor withdrew their agreement {on}",
  "agreeInApp.agreementWithdrawnBy": "{name} withdrew their agreement {on}",
  "agreeInApp.portal.nominationTitle": "Your new মনোনয়নপত্র",
  "agreeInApp.portal.nominationHint":
    "The farm has sent your new list of Nominees. Read the paper and agree with a code; once the farm approves it, it is your list.",
  "agreeInApp.portal.nominationAgreedHint":
    "You agreed. Once the farm approves it, it is your list of Nominees.",
  "agreeInApp.portal.readNomination": "Read the মনোনয়নপত্র",
  "agreeInApp.portal.nominationPaperTitle": "মনোনয়নপত্র",
  "agreeInApp.portal.nominationApproved":
    "The farm has approved it already; it is your list of Nominees now.",
  "agreeInApp.portal.alreadyApproved": "The farm has approved it already.",
  "agreeInApp.portal.agree": "I agree",
  "agreeInApp.portal.agreedDone": "Your agreement has reached the farm",
  "agreeInApp.how": "How it is agreed",
  "agreeInApp.onPaper": "On a signed paper",
  "agreeInApp.amendSheetHint":
    "No signed paper or photo. Every Investor on the Venture reads the Amendment in the portal and agrees; once all have, you approve it — in force from the day approved.",
  "agreeInApp.amendmentOffered": "The Amendment is sent",
  "agreeInApp.amendmentOfferedHint":
    "Once everyone agrees in the portal, it shows on the Venture's investors for you to approve.",
  "agreeInApp.amendmentApproved":
    "The Amendment is approved — in force from today",
  "agreeInApp.amendmentTerms":
    "{percent}% to the Investors · selling {from} – {to}",
  "agreeInApp.agreedOf": "{agreed} of {of} agreed",
  "agreeInApp.amendmentWaitingTitle":
    "Amendment waiting to be agreed in the app",
  "agreeInApp.amendmentWaitingHint":
    "No Agreement's terms move until everyone has agreed and you approve.",
  "agreeInApp.refusal.someoneNotInPortal":
    "Someone on this Venture has not joined the portal, or it is shut — not everyone can agree in the app. Have it signed on paper.",
  "agreeInApp.refusal.amendment_already_proposed":
    "An Amendment is sent on this Venture already; withdraw it before sending another.",
  "agreeInApp.refusal.amendment_not_agreed":
    "Not every Investor on the Venture has agreed yet.",
  "agreeInApp.refusal.settled":
    "This Venture's Settlement is approved — it is not amended any more.",
  "agreeInApp.portal.amendmentTitle":
    "{venture}: an Amendment to your Agreement",
  "agreeInApp.portal.amendmentHint":
    "The farm proposes to amend your Agreement: {percent}% of the profit yours, selling {from} – {to}. Why: {reason}. Read the whole paper and, if you agree, press below.",
  "agreeInApp.portal.amendmentAgreedHint":
    "You have agreed. Once everyone has, the farm approves it; it is in force from that day.",
  "agreeInApp.portal.readAmendment": "Read the Amendment",
  "agreeInApp.portal.amendmentPaperTitle": "Amendment to the Agreement",
  "portal.projection.title": "What it might make",
  "portal.projection.notAPromise": "An estimate, not a promise",
  "portal.projection.hint":
    "Worked from the sale prices the farm expects, {low} to {high} a kg, set on {day}, and what the animals should weigh by the sale window. Prices move, and animals are lost; what you are paid is what the Settlement comes to.",
  "portal.projection.offerHint":
    "Worked from the farm's plan: animals bought at {buy} a kg and {weight} each, putting on {gain} a day, and sold at {low} to {high} a kg (set on {day}). Prices move, and animals are lost; what a Unit is paid is what the Settlement comes to.",
  "portal.projection.deaths":
    "The lower figure allows for {percent} of the animals not living to be sold; the higher, for every one of them living.",
  "portal.projection.yourShare": "Your share of the profit",
  "portal.projection.yourPayout": "What you would be paid",
  "portal.projection.perUnit": "Profit a Unit",
  "portal.projection.loss":
    "At the low price this would be a loss, and a loss comes off your capital.",
  "portal.projection.preview":
    "In the Preview you see this whether or not Investors do: projections are shown or hidden on the Investors page.",
  "portal.weightLine.title": "Average weight over time",
  "portal.weightLine.summary":
    "From {from} on {fromDay} to {to} on {toDay}: on each day the farm weighed, the average of what it then knew each animal to weigh.",
  "portal.weightLine.figures": "The figures",
  "portal.weightLine.day": "Day",
  "portal.weightLine.animals": "Animals",
  "portal.weightLine.average": "Average weight",
  "portal.lastWeighed": "Last weighed on {day}.",
  "portal.figuresAsAt": "Figures as at {time}",
  "portal.herdGone": "No animals standing now",
  "portal.herdNoneYet": "No animals bought yet",
  "portal.averageIntake": "Average weight on arrival",
  "portal.averageNow": "Average weight now",
  "portal.dailyGain": "Daily gain",
  "portal.dailyGainHint": "Every animal so far, sold and dead included",
  "portal.tag": "Tag",
  "portal.intake": "On arrival (kg)",
  "portal.now": "Now (kg)",
  "portal.money": "Where the money has gone",
  "portal.moneyHint":
    "What the Venture has been charged, by kind, and what is left of its budgets.",
  "portal.spentTotal": "Total charged",
  "portal.cattleBudget": "Cattle budget",
  "portal.runningBudget": "Running budget",
  "portal.budgetLeft": "{left} left of {of}",
  "portal.budgetSpent": "{spent} spent of {of}",
  "portal.papers": "My agreements and documents",
  "portal.papersHint":
    "Your signed agreements, nomination history, letters and statements. Open them to read, print or save a copy.",
  "portal.paper.joining": "Joining letter",
  "portal.paper.progress": "Progress statement",
  "portal.paper.settlement": "Settlement statement",
  "portal.paper.joiningHint":
    "Acknowledges your capital and sets out the terms you agreed to.",
  "portal.paper.progressHint":
    "While the Venture runs: what the animals weigh and where the money has gone.",
  "portal.paper.settlementHint":
    "At the end: the proceeds, every charge, the split and your payout.",
  "portal.paper.open": "Open",
  "portal.paper.afterCapital": "Ready once your capital arrives",
  "portal.paper.afterSettlement": "Ready once the Venture is settled",
  "portal.paidOnDay": "Paid on {day}",
  "portal.isOpen": "Open",
  "portal.isShut": "Shut",
  "portal.openIt": "Open the portal",
  "portal.shutIt": "Shut the portal",
  "portal.openHint":
    "Investors you have invited can sign in and read their own Ventures and papers. Shutting it signs nobody out of their record; it only keeps them out.",
  "portal.shutHint":
    "No Investor can sign in. Invite each one from their record once it is open.",
  "portal.openTitle": "Open the investor portal?",
  "portal.openWhy":
    "Investors you invite will be able to sign in and read their own Ventures and papers — nothing else. The farm's lawyer approved the portal as built; you can shut it again at any time.",
  "portal.opened": "The investor portal is open",
  "portal.shut": "The investor portal is shut",
  "portal.shutForAll": "The portal is shut for everybody",
  "portal.standing.codeRanOut": "Code ran out",
  "portal.lastIn": "Last in {when}",
  "portal.notInYet": "Not seen in the portal yet",
  "portal.codeRanOut": "Give them a new code",
  "portal.consent.noSigningClause":
    "This consent has no signing clause: papers are signed on paper until they sign the new one",
  "portal.consent.signNew": "Print the new consent",
  "portal.consent.replaced":
    "New consent recorded: they may now agree in the portal with a code",
  "portal.account.signsInApp":
    "Your consent carries the signing clause: you may agree, with a code, to the papers the farm offers you in the portal.",
  "portal.account.signsOnPaper":
    "Your consent has no signing clause: sign the new one at your next visit to the farm to agree in the portal; until then you sign on paper.",
  "portal.consent.signed": "Consent signed {when} · wording Version {version}",
  "portal.consent.sheetTitle": "Portal Consent",
  "portal.consent.sheetHint":
    "Print it, and have them sign it in front of you. Their code comes once it is signed.",
  "portal.consent.signedToday": "They signed it today",
  "portal.refused.noConsent":
    "They sign the Portal Consent in front of you before any code is given.",
  "portal.refused.consentInForce": "They have signed the consent already.",
  "portal.codeGoodUntil": "Code good until {when}",
  "portal.column": "Portal",
  "portal.anyStanding": "Any portal standing",
  "portal.standing.none": "Not invited",
  "portal.standing.invited": "Invited",
  "portal.standing.in": "Has access",
  "portal.standing.takenAway": "Access taken away",
  "portal.invite": "Invite to the portal",
  "portal.newCode": "Give a new code",
  "portal.sentCode.sms":
    "{farm}: your new portal code is {code}. At {at}, enter your phone number and this code, then choose a new password. It works for {days, plural, one {# day} other {# days}}. Tell nobody.",
  "portal.apply.code.subject": "Your code",
  "portal.apply.code.open":
    "{farm}: {code} is your code to open your details form. It works for {minutes, plural, one {# minute} other {# minutes}}. Share it with nobody.",
  "portal.apply.code.agree":
    "{farm}: {code} is your code to agree to the Portal Consent you just read. Entering it is your signature on it. It works for {minutes, plural, one {# minute} other {# minutes}}.",
  "portal.apply.approved.sms":
    "{farm}: your application is approved. Your portal code is {code}; it works for {days, plural, one {# day} other {# days}}. At the address below, enter your phone number and this code, then choose a password. Tell nobody.\n{at}",
  "portal.apply.approved.subject": "Your application is approved",
  "portal.apply.approved.email":
    "The owner of {farm} has approved your application. Your code for the Investor Portal is: {code}\n\nAt {at}, enter your phone number and this code, then choose a password. The code works for {days, plural, one {# day} other {# days}}. Tell nobody.",
  "portal.apply.declined.sms":
    "{farm}: the owner has read your application and will not take it up this time. {line}",
  "portal.apply.declined.subject": "Your application",
  "portal.apply.declined.email":
    "The owner of {farm} has read your application and will not take it up this time.\n\n{line}\n\nWhat you sent will be cleared from the farm's records within a month.",
  "investors.applications.title": "Applications",
  "investors.applications.description":
    "People you sent a link to fill in their own details. Read each one against its NID photos, then approve or decline.",
  "investors.applications.none": "No applications or links out yet.",
  "investors.applications.make": "Send an application link",
  "investors.applications.makeTitle": "Send an application link",
  "investors.applications.makeHint":
    "For somebody you know. The farm emails them the link; it opens only with a code sent to their email (and their mobile, once the farm can text), and works once, for 7 days.",
  "investors.applications.makeAndEmail": "Make and email it",
  "investors.applications.kind": "Who is applying",
  "investors.applications.name": "Their name, or the organization's",
  "investors.applications.mobile": "Mobile",
  "investors.applications.mobileHint":
    "They sign in to the portal with it, and the farm texts their codes here once it can send texts. An organization's Signatory's.",
  "investors.applications.email": "Email",
  "investors.applications.emailHint":
    "Where the link and their codes go. Check it letter by letter: the farm cannot text yet, so this address is how they get in.",
  "investors.applications.madeTitle": "The link is made",
  "investors.applications.emailedTo":
    "Emailed to {to}. You can copy it too, to send another way.",
  "investors.applications.notEmailed":
    "The farm could not email it. Copy it below and send it yourself, or text it from the list.",
  "investors.applications.onceOnly":
    "The address is shown only now. Sending it again makes a new one, and this one stops opening.",
  "investors.applications.linksOut": "Links not used yet",
  "investors.applications.until": "until",
  "investors.applications.emailAgain": "Email again",
  "investors.applications.textIt": "Text it",
  "investors.applications.sentAgain":
    "Sent again to {to}. The address sent before no longer opens.",
  "investors.applications.withdraw": "Withdraw",
  "investors.applications.withdrawTitle": "Withdraw the link for {name}?",
  "investors.applications.withdrawWhy":
    "It will open nothing from now on. You can make another.",
  "investors.applications.withdrawn": "Link withdrawn",
  "investors.applications.link.open": "Not sent",
  "investors.applications.link.sent": "Sent",
  "investors.applications.link.used": "Applied",
  "investors.applications.link.withdrawn": "Withdrawn",
  "investors.applications.link.ran_out": "Ran out",
  "investors.applications.state.waiting": "Waiting",
  "investors.applications.state.approved": "Approved",
  "investors.applications.state.declined": "Declined",
  "investors.applications.state.lapsed": "Lapsed",
  "investors.applications.answered": "Answered lately",
  "investors.applications.sentOn": "Sent",
  "investors.applications.read": "Read",
  "investors.applications.one": "Application",
  "investors.applications.cleared": "Cleared",
  "investors.applications.clearedWhy":
    "What they sent was cleared a month after the answer. Only the name, mobile, dates and answer are kept.",
  "investors.applications.wordingChangedWhy":
    "The Portal Consent's wording has changed since they agreed it. Decline, and send them a new link to agree the new one.",
  "investors.applications.field.address": "Address",
  "investors.applications.field.nid": "NID number",
  "investors.applications.field.email": "Email",
  "investors.applications.field.bank": "Bank account they are paid into",
  "investors.applications.field.tradeLicense": "Trade license",
  "investors.applications.field.rjsc": "RJSC registration",
  "investors.applications.field.tin": "TIN",
  "investors.applications.field.authority": "Authority",
  "investors.applications.field.signatory": "Signatory",
  "investors.applications.field.signatoryNid": "Signatory's NID",
  "investors.applications.field.signatoryRole": "Signatory's role",
  "investors.applications.nominees": "Nominees they would name",
  "investors.applications.noNominees": "None named",
  "investors.applications.nomineesDraft":
    "Not yet a nomination: they name them on a nomination once they are in the portal, or on paper where a minor is named.",
  "investors.applications.photo.nid_front": "NID, front",
  "investors.applications.photo.nid_back": "NID, back",
  "investors.applications.photo.trade_license": "Trade license",
  "investors.applications.photo.authority": "The Signatory's authority",
  "investors.applications.consentCodeEmail":
    "Agreed by ticking it, in a form opened with the code emailed to {to}, sent",
  "investors.applications.refused.cannotSendCodes":
    "The farm can send neither texts nor email yet, and the codes that open a link go by one or the other.",
  "investors.applications.refused.needsEmail":
    "The farm cannot send texts yet, so the codes go by email: give their email.",
  "investors.applications.refused.noWayForFirstCode":
    "Their first code would go nowhere: the farm cannot text yet, and they changed their email on the form. Decline, and send a new link to the email they gave.",
  "investors.applications.consentProof":
    "Portal consent agreed online, version {version}",
  "investors.applications.consentCode":
    "Agreed by ticking it, in a form opened with the code texted to {to}, sent",
  "investors.applications.approve": "Approve",
  "investors.applications.approveTitle": "Approve {name}?",
  "investors.applications.approveWhy":
    "They are written down as an investor as they filled it in, their portal consent is recorded, and their first portal code is sent to them. Have you checked the NID photos?",
  "investors.applications.approved": "Approved. Their first code went to {to}.",
  "investors.applications.approvedNoCode":
    "Approved, but the code did not go. Send a new code from their page.",
  "investors.applications.decline": "Decline",
  "investors.applications.declineTitle": "Decline {name}?",
  "investors.applications.declineHint":
    "They are sent your line by text and email. What they sent is cleared a month from now.",
  "investors.applications.line": "A line to them (optional)",
  "investors.applications.declined": "Declined. They have been told.",
  "investors.applications.refused.off":
    "Applications by link are off. Turn them on under the portal's settings.",
  "investors.applications.refused.portalClosed":
    "The investor portal is shut. Open it first.",
  "investors.applications.refused.cannotText":
    "The farm cannot send texts, and the code that opens a link goes by text.",
  "investors.applications.refused.cannotEmail":
    "The farm cannot send email yet. Copy the link, or text it.",
  "investors.applications.refused.notMobile": "That is not a mobile number.",
  "investors.applications.refused.alreadyAnInvestor":
    "Somebody on this mobile is already an investor.",
  "investors.applications.refused.linkOpen":
    "A link for this mobile is still open. Withdraw it first.",
  "investors.applications.refused.linkUsed": "Their application is in already.",
  "investors.applications.refused.linkWithdrawn": "The link was withdrawn.",
  "investors.applications.refused.linkRanOut":
    "The link ran out. Make another.",
  "investors.applications.refused.sentJustNow":
    "It was sent just now. Wait a minute.",
  "investors.applications.refused.notSent":
    "It did not go. Try again in a minute.",
  "investors.applications.refused.answered": "It has been answered already.",
  "investors.applications.refused.wordingChanged":
    "The consent's wording changed since they agreed it",
  "investors.applications.refused.identity":
    "The farm's DLS registration number is not recorded yet; the consent cannot be laid out without it.",
  "investors.applications.copy": "Copy the link",
  "investors.applications.copied": "Copied",
  "investors.applications.switch.title": "Applications by link",
  "investors.applications.switch.show": "Turn on",
  "investors.applications.switch.hide": "Turn off",
  "investors.applications.switch.shownHint":
    "You may email somebody you know a link to fill in their own details, photograph their NID and agree the Portal Consent with a texted code. Approving makes them an investor and texts their first code.",
  "investors.applications.switch.hiddenHint":
    "Off. Turn it on only once the lawyer and the Shariah scholar have seen it: it replaces a consent signed and an NID seen in person.",
  "investors.applications.switch.confirmTitle": "Turn on applications by link?",
  "investors.applications.switch.confirmWhy":
    "Have the lawyer and the Shariah scholar seen it? Once on, you can send links, and somebody you approve gets into the portal without meeting you.",
  "investors.applications.switch.shownDone": "Applications by link are on",
  "investors.applications.switch.hiddenDone": "Applications by link are off",
  "portal.apply.askForANewCode":
    "For your safety the form stays open for three hours. What you typed is not kept.",
  "portal.apply.step.details": "Your details",
  "portal.apply.step.photos": "Photos",
  "portal.apply.step.consent": "Consent",
  "portal.apply.detailsHint": "As they are on your NID and bank papers.",
  "portal.apply.mobile": "Mobile",
  "portal.apply.mobileFixed":
    "You sign in to the portal with it. To change it, ask the farm.",
  "portal.apply.consentIntro":
    "Once your details and photos are in, read the portal consent laid out with them, then tick to agree.",
  "portal.apply.refusedTitle": "Not yet",
  "portal.apply.agreeTick":
    "I have read this portal consent and agree to it, and I want {farm} to consider me as an investor.",
  "portal.apply.application": "Application",
  "portal.apply.codeGoesTo": "The code goes to",
  "portal.apply.codeSent":
    "Sent. Check your messages; the code works for {minutes, plural, one {# minute} other {# minutes}}.",
  "portal.apply.formIntro":
    "{farm} reads everything you send before answering. Fill it in as it is on your papers; nothing is kept until you send it.",
  "portal.apply.from": "From {farm}",
  "portal.apply.group.who": "Who you are",
  "portal.apply.group.reach": "How the farm reaches you",
  "portal.apply.group.paid": "Where you are paid",
  "portal.apply.group.organization": "The organization",
  "portal.apply.group.signatory": "Who signs for it",
  "portal.apply.hint.nid": "As printed on the card: 10, 13 or 17 digits.",
  "portal.apply.hint.email": "The farm sends your codes and its answer here.",
  "portal.apply.hint.bank":
    "Your share is only ever paid into this account, never in cash.",
  "portal.apply.next.read":
    "The owner reads your application and checks it against your photos.",
  "portal.apply.next.code":
    "If it is approved, your portal code comes to you the same way as these codes did.",
  "portal.apply.next.signIn":
    "On the portal's join page, enter your mobile number and that code, then choose a password.",
  "portal.apply.nothingKept": "Nothing is kept until you send it.",
  "portal.apply.openIntro":
    "{farm} asked you to fill in your own details for its investor records. To open the form, the farm sends you a code.",
  "portal.apply.openUntil": "The form stays open until {time}.",
  "portal.apply.optional": "optional",
  "portal.apply.photoAdd": "Tap to add a photo",
  "portal.apply.photoChange": "Use another photo",
  "portal.apply.sendAgainIn": "Send again in {seconds}s",
  "portal.apply.stepState.done": "Done",
  "portal.apply.stepState.now": "Now",
  "portal.apply.stepState.later": "Still to do",
  "portal.apply.steps": "Steps",
  "portal.apply.tip.whole": "The whole card in the frame",
  "portal.apply.tip.sharp": "Sharp enough to read",
  "portal.apply.tip.glare": "No glare on the card",
  "portal.apply.title": "Fill in your details",
  "portal.apply.askTheFarm":
    "The link may have run out, been used already, or been sent again. Ask the farm for a new one.",
  "portal.apply.sendMeACode": "Send me the code",
  "portal.apply.sendAgain": "Send the code again",
  "portal.apply.code": "The code",
  "portal.apply.enterTheCode": "Enter the code the farm sent you",
  "portal.apply.open": "Open the form",
  "portal.apply.formTitle": "Your details",
  "portal.apply.nominees": "Your nominees",
  "portal.apply.nomineesHint":
    "Who would collect your capital and share if you died before a venture settles. Optional. They are in force only once you sign a nomination for them.",
  "portal.apply.photosHint":
    "Clear photos of both sides of the NID, so the owner can check what you wrote against it.",
  "portal.apply.toTheConsent": "Read the portal consent",
  "portal.apply.readTheConsent":
    "The portal consent, laid out with your details",
  "portal.apply.agreeAndSend": "Agree and send my application",
  "portal.apply.sentTitle": "The farm has your application",
  "portal.apply.sentHint":
    "Thank you. Here is what happens next; you can close this page.",
  "portal.apply.refused.opensNothing": "This link opens nothing now",
  "portal.apply.refused.sittingEnded":
    "This sitting has ended. Ask for a new code to open the form again.",
  "portal.apply.refused.codeUsed":
    "That code was used already. Ask for a new one.",
  "portal.apply.refused.codeExpired":
    "That code has run out. Ask for a new one.",
  "portal.apply.refused.tooManyCodes":
    "Too many wrong codes. Wait fifteen minutes.",
  "portal.apply.refused.sentJustNow":
    "A code was sent just now. Wait a minute.",
  "portal.apply.refused.notSent": "The code did not go. Try again in a minute.",
  "portal.apply.refused.incomplete":
    "Still to fill in: your address, NID number and bank account.",
  "portal.apply.refused.photosMissing": "Add the photos first.",
  "portal.apply.refused.consentChanged":
    "The consent changed since you read it. Read it again before agreeing.",
  "portal.apply.refused.kindFixed":
    "This link was made for another kind of investor. Ask the farm.",
  "portal.apply.link.subject": "Fill in your details",
  "portal.apply.link.email":
    "{name}, the owner of {farm} has asked you to fill in your own details for the farm's investor records.\n\nOpen this on your phone: {at}\n\nTo open it, the farm sends you a code. The link works once, for {days, plural, one {# day} other {# days}}. If you did not expect it, ignore it and tell the farm.",
  "portal.apply.link.sms":
    "{farm}: fill in your details for the farm's investor records. The link works once, for {days, plural, one {# day} other {# days}}; share it with nobody.\n{at}",
  "portal.sentCode.subject": "Your new portal code",
  "portal.sentCode.email":
    "Your new code for the {farm} Investor Portal: {code}\n\nAt {at}, enter your phone number and this code, then choose a new password. It works for {days, plural, one {# day} other {# days}}. Tell nobody; if you did not ask for it, tell the farm.",
  "portal.sendCode": "Send a new code",
  "portal.sendCodeHint":
    "By text to their phone, and to an email they confirmed; you never see the code",
  "portal.codeSent": "A new code was sent: {ways}",
  "portal.codeSentLine": "Code sent {when}: {ways}",
  "portal.codeSentBySms": "by text to {to}",
  "portal.codeSentByEmail": "by email to {to}",
  "portal.refused.firstCodeInPerson":
    "Hand the first code over in person, with the Welcome Letter.",
  "portal.refused.accessTakenAway":
    "Their access was taken away: give it back in person.",
  "portal.refused.noWayToSend":
    "There is no way to send them a code: their phone is not a mobile or texts are off, and they have no confirmed email. Give a new code in person.",
  "portal.refused.codeNotSent":
    "The code did not go — try again in a minute. Their old code still works.",
  "portal.refused.codeSentJustNow":
    "A code was sent just now — you can send another in a minute.",
  "portal.codeTitle": "Their code",
  "portal.codeHint":
    "Shown once. Hand it to them in person; they set their own password with it and their phone number.",
  "portal.codeWhere": "Where they take it up",
  "portal.codeUntil": "Good until",
  "portal.printLetter": "Print the welcome letter",
  "portal.printLetterHint":
    "The welcome letter is handed over once: the code on its tear-off slip, «আপনার তথ্য» on the page behind. Once this closes it cannot be printed again.",
  "portal.printSlip": "Print the slip only",
  "portal.printSlipHint":
    "They have the letter already, so only the new code's slip. Once this closes it cannot be printed again.",
  "portal.refused.noticeUnwritten":
    "«আপনার তথ্য» on the letter's back still needs facts the farm has not written down. Write them under \"Who keeps the farm's records\" on the Agreement templates page and print again — the code is still here.",
  "portal.refused.letterHandedOver":
    "They have been handed their welcome letter already. Print the slip for this code.",
  "portal.refused.inviteWhileShut":
    "Open the portal first: a code given while it is shut could not be used, and would run out in a week.",
  "portal.refused.noCodeToHandOver":
    "They have no open code. Give them a new one, and print it while it is on the screen.",
  "portal.takeAway": "Take access away",
  "portal.takeAwayTitle": "Take {name}'s portal access away?",
  "portal.takeAwayWhy":
    "They are signed out everywhere and cannot sign in again. Their record is untouched, and you can invite them again.",
  "portal.takenAway": "Access taken away",
  "portal.why.label": "Why you are taking it away",
  "portal.why.choose": "Choose one",
  "portal.why.withdrew_consent": "They withdrew their consent",
  "portal.why.lost_phone": "A lost phone",
  "portal.why.owner": "My own decision",
  "portal.why.withdrawHint":
    "A withdrawn consent never counts again: to come back they sign a new consent. Their Agreements and money records stay as they are.",
  "portal.why.keepsConsent":
    "Their consent stays in force: a new code later is enough, with no new signature.",
  "portal.withdrawnOn": "The day they asked",
  "portal.withdrawnHow": "How they asked",
  "portal.how.letter": "By a signed letter",
  "portal.how.message": "By a message from their own number",
  "portal.howLine.letter": "by a signed letter",
  "portal.howLine.message": "by a message from their own number",
  "portal.howLine.signatory_changed": "when its signatory changed",
  "portal.howLine.replaced": "when a newer consent took its place",
  "portal.takenAwayLine.withdrew_consent": "Withdrew consent {day}, {how}",
  "portal.takenAwayLine.withdrewUndated": "Withdrew consent",
  "portal.takenAwayLine.lost_phone": "Taken away: a lost phone",
  "portal.takenAwayLine.owner": "Taken away by your decision",
  "portal.takenAwayLine.signatory_changed":
    "Taken away: its signatory changed. Invite the new one once they sign a consent.",
  "portal.refused.noConsentToWithdraw":
    "They have no consent in force to withdraw. Take their access away for another reason.",
  "portal.refused.withdrawnInTheFuture":
    "They cannot have withdrawn it on a day still to come.",
  "portal.refused.withdrawnBeforeSigned":
    "They cannot have withdrawn it before the day they signed it.",
  "returns.growth.perDay": "{kg} kg a day",
  "returns.growth.daysOnFeed":
    "{days, plural, one {# day} other {# days}} on feed",
  "returns.growth.costOfGain": "{money} a kilo gained",
  "returns.col.growth": "Growth",
  "ventures.title": "Ventures",
  "ventures.subtitle":
    "What investors' money is running here: what each venture is after, what it holds, and when it means to sell.",
  "ventures.open": "Open a venture",
  /** The guide to running a Venture, from opening it to its last payout. */
  "ventures.guide.subtitle":
    "From opening it to the last payout: who does what at each stage, and what cannot be undone.",
  "ventures.guide.link": "How to run one",
  "ventures.guide.thisStage": "What this stage asks for",
  "ventures.opened": "The venture is open",
  "ventures.openHint":
    "The floor is {floor}% of what the venture is after, and {running}% of its capital is kept back to feed the animals. Both come from the farm's settings.",
  "ventures.running": "The ventures",
  "ventures.none": "No venture yet",
  "ventures.name": "What it is called",
  "ventures.target": "Looking for",
  "ventures.held": "Held so far",
  "ventures.floor": "Floor",
  "ventures.decideBy": "Decide by",
  "ventures.openedOn": "Opened",
  "ventures.openedOnHint":
    "For one running before the app, the real day. Nothing is signed or read against the bank before it.",
  "ventures.correctOpenedOn": "Correct the day it opened",
  "ventures.correctOpenedOnHint":
    "For a venture running before the app, the real day. Never after its first signature or the first of its money.",
  "ventures.paidFor.choose": "How investors pay",
  "ventures.paidFor.before_buying": "All before buying",
  "ventures.paidFor.by_the_month": "Cattle money first, the rest monthly",
  "ventures.paidFor.label": "Each unit is paid",
  "ventures.paidFor.allBefore": "{price}, all before buying",
  "ventures.paidFor.monthly":
    "{cattle} before buying, then {each} on the 10th of each month from {from} to {to}",
  "ventures.paidFor.monthlyLast":
    "{cattle} before buying, then {each} on the 10th of each month from {from} to {to}, the last {last}",
  "ventures.paidFor.sums":
    "{count, plural, one {# monthly sum} other {# monthly sums}}",
  /** The Owner's own Venture page: how a Unit is paid for, as figures. */
  "ventures.paidFor.cattlePart": "Cattle part, per unit",
  "ventures.paidFor.beforeBuying": "Before buying starts",
  "ventures.paidFor.monthlySum": "Monthly sum, per unit",
  "ventures.paidFor.times": "{each} × {count}",
  "ventures.paidFor.months": "{from} to {to}, on the 10th",
  "ventures.paidFor.lastIs": "the last {last}",
  "ventures.unitPrice": "One unit costs",
  "ventures.units": "Units",
  "ventures.unitsAt": "{units} at {price}",
  "ventures.openHintPlain":
    "The floor, the units and the two budgets follow from the farm’s settings unless you say otherwise.",
  "ventures.unitsOwn": "Units (or leave it)",
  "ventures.floorOwn": "Floor (or leave it)",
  "ventures.cattleBudgetOwn": "For buying cattle (or leave it)",
  "ventures.budgets": "Budgets",
  "ventures.budgetSplit": "{cattle} cattle · {running} keeping them",
  "ventures.buyWhatIsLeft": "Buy what is left",
  "ventures.buyWhatIsLeftHint":
    "The wind-up period is over. {venture} still holds {standing}, and the farm takes them at weight so it can settle on time.",
  "ventures.boughtWhatWasLeft": "Bought {animals} for {currencySign}{total}",
  "ventures.windUpEnds": "Wind-up ends",
  "ventures.pastWindUp":
    "The wind-up period is over with {standing} still standing",
  "ventures.settlement": "Settling up",
  "ventures.nothingBlocksIt": "Nothing is in the way",
  "ventures.proceeds": "What they fetched",
  "ventures.charged": "What it was charged",
  "ventures.profit": "Profit",
  "ventures.investorsShare": "The investors' {percent}%",
  "ventures.perUnit": "A unit takes",
  "ventures.rounding": "Left over, to the farm",
  "ventures.theFarms": "The farm's",
  "ventures.unitsHeld": "{units, plural, one {# unit} other {# units}}",
  "ventures.unpricedKg": "{kg} kg at no price",
  "ventures.accountOver":
    "{amount} would be left in the account once everybody is paid",
  "ventures.accountShort":
    "The account would be {amount} short of paying everybody",
  "ventures.uncostedDoses":
    "{doses, plural, one {# dose} other {# doses}} nothing costs",
  "ventures.neverRead": "never read: {months}",
  "ventures.wentStale": "gone stale: {months}",
  "ventures.didNotAgree": "did not agree: {months}",
  "ventures.whatItMade": "What it made",
  "ventures.howItSplits": "How it divides",
  "ventures.whatItHolds": "What the account holds",
  "ventures.whatEachIsPaid": "What each investor is paid",
  "ventures.loss": "Loss",
  "ventures.perUnitLoss": "A unit loses",
  "ventures.window": "Selling window",
  "ventures.windowFrom": "Selling from",
  "ventures.windowTo": "Selling until",
  "ventures.state.open": "Open",
  "ventures.state.buying": "Buying",
  "ventures.state.fattening": "Fattening",
  "ventures.state.selling": "Selling",
  "ventures.state.settled": "Settled",
  "ventures.state.canceled": "Called off",
  "portal.offers.farmHolds":
    "The Farm itself holds {farmUnits} of these units with its own money, of {units} in all, on the same terms as you",
  "ventures.sign": "Sign an agreement",
  "ventures.missing.investor": "Choose who signs.",
  "ventures.missing.units": "Write how many units they take.",
  "ventures.missing.unitsLeft":
    "Only {left, plural, one {# unit is} other {# units are}} left.",
  "ventures.missing.split":
    "Write the investors' share as a whole percentage, 0 to 100.",
  "ventures.missing.arbitrator": "Name the arbitrator both sides agree on.",
  "ventures.missing.stampValue": "Write the stamp's value.",
  "ventures.missing.stampedOn": "Write the day it was stamped.",
  "ventures.missing.stampSerial": "Write the stamp's serial.",
  "ventures.missing.signedInFuture": "The signing day cannot be after today.",
  "ventures.missing.signedBeforeStamped":
    "The signing day cannot be before the stamp's.",
  "ventures.signHint":
    "The units this person takes of {venture}, the split they earn, and the stamped paper it is written on",
  "ventures.signedFor": "Signed for",
  "ventures.unitsOfUnits":
    "{taken} of {units, plural, one {# unit} other {# units}} · {people} in",
  "ventures.investor": "Investor",
  "ventures.investorHint":
    "Recorded once, on the Investors page, and used for every venture they join",
  "ventures.unitsTaken": "Units taken",
  "ventures.investorsPercent": "The investors' percentage",
  "ventures.splitHint": "The farm takes {farm}%",
  "ventures.arbitrator": "Arbitrator",
  "ventures.correctAgreement": "Put right against the paper",
  "ventures.correctAgreementHint":
    "What was typed against the stamped paper: the units, the stamp, the arbitrator. Only until capital is taken on it; the split and the window are an amendment's.",
  "ventures.arbitratorHint":
    "The person both sides name now, to be asked if they ever disagree",
  "ventures.stampValue": "Stamp value",
  "ventures.stampedOn": "Stamped on",
  "ventures.signedOn": "Signed on",
  "ventures.signedOnHint":
    "The day they signed it in front of you; recording it today, leave it at today.",
  "ventures.stampSerial": "Stamp serial",
  "ventures.stampKind": "How the stamp duty was paid",
  "ventures.stampKind.paper": "Stamp paper",
  "ventures.stampKind.e_challan": "e-challan",
  "ventures.dutyPaid": "Stamp duty paid",
  "ventures.paidOn": "Paid on",
  "ventures.challanNumber": "e-challan no.",
  "ventures.printDraft": "Print the agreement to sign",
  "ventures.printDraftHint":
    "Laid out from these terms, to print onto stamp paper or to go with the e-challan.",
  "ventures.agreementTitle": "The agreement to sign",
  "ventures.noticeBeside": "«আপনার তথ্য» to hand with it",
  "ventures.noticeTitle": "«আপনার তথ্য», handed over with the agreement",
  "ventures.noticeBesideHint":
    "Hand it to every investor with their agreement, in the portal or not: the agreement's data section points to this paper.",
  "ventures.backToAgreement": "Back to the agreement",
  "ventures.noticeUnwritten":
    '«আপনার তথ্য» still needs facts the farm has not written down. Write them under "Who keeps the farm\'s records" on the Agreement templates page and try again.',
  "ventures.printAmendment": "Print the amendment to sign",
  "ventures.printAmendmentHint":
    "One paper naming every investor on this venture, in the farm's current wording. Print it, have everybody sign, then photograph it below.",
  "ventures.amendmentTitle": "The amendment to sign",
  "ventures.paper": "The stamped paper",
  /** The farm's own words on the file button, and whether the stamped paper is on yet — capital is
   *  refused without it, so she is told here rather than at the refusal. */
  "ventures.paperTake": "Photograph the paper",
  "ventures.paperHint":
    "A photo of the signed paper, kept against the agreement",
  /** One paper amending every Agreement on a Venture. The split and the window only: Units are fixed
   *  once buying starts, and everything worked out since rests on them. */
  "ventures.amend": "Amend the agreements",
  "ventures.changeTerms": "Change the terms",
  "ventures.changeTerms.changed": "The terms are changed",
  "ventures.changeTerms.hint":
    "Only until somebody signs. Investors who can see this venture in the portal will read the new terms.",
  "ventures.changeTerms.signed":
    "Somebody has signed, so these are fixed. An amendment can still move the split and the selling window.",
  "ventures.amendHint":
    "One paper, signed by every investor in {venture}. What each of them signed at the start is kept beside it.",
  "ventures.amendShare": "The investors' share",
  "ventures.amendSplitHint": "What they take of the profit from now on.",
  "ventures.amendSignedOn": "The day they all signed",
  "ventures.amendSignedHint":
    "What was in force on any day is decided by this, not by when it was typed in.",
  "ventures.amendReason": "Why it changed",
  "ventures.amendReasonHint": "A dispute years later asks this first.",
  "ventures.amendPaper": "The signed amendment",
  "ventures.amendPaperHint":
    "A photo of the paper everybody put their name to.",
  "ventures.amended": "Agreements amended: {count}",
  "ventures.nobodyHasSigned":
    "No investor has signed for this venture yet, so there is nothing to amend.",
  "ventures.windowOutOfOrder": "Selling cannot end before it starts.",
  /** Moving a Venture along. Two acts with no form: she says buying has started, and later that it is
   *  over. Units are fixed the moment the first one is pressed. */
  "ventures.startBuying": "Start buying",
  "ventures.startBuyingHint":
    "Once buying starts the units are fixed: no new investor, and no top-up.",
  /** Paid by the month, a newcomer may still sign while it buys (ADR 0037). */
  "ventures.startBuyingHintMonthly":
    "Once buying starts nobody can take more units, but a new investor may still sign for units left until buying closes.",
  "ventures.floorNotMetYet":
    "{currencySign}{short} more has to come in before buying can start (floor {currencySign}{floor}).",
  "ventures.floorNotSignedYet":
    "{currencySign}{short} more has to be signed for before buying can start (floor {currencySign}{floor}).",
  "ventures.sums.paidOf":
    "{paid} of {of, plural, one {# month} other {# months}} paid",
  "ventures.sums.missed": "{amount} missed",
  "ventures.sums.due": "{amount} due",
  "ventures.sums.next": "next {amount} on {day}",
  "ventures.sumsMissedAdvance":
    "Running money is low and {currencySign}{missed} the investors owe is missed (monthly sums, and any cattle part not in when buying started): your own money (Advance) can feed the animals until it comes.",
  "ventures.cattleMoneyShort":
    "{currencySign}{short} of the signed investors' cattle money has still to come. Buying may start without it; what is short stays owed.",
  /** The same, naming who has still to pay and how much each: the Owner rings them. */
  "ventures.cattleMoneyShortFrom":
    "{currencySign}{short} of the signed investors' cattle money has still to come: {who}. Buying may start without it; what is short stays owed.",
  "ventures.cattleMoneyShortMore": "and {count} more",
  /** Starting to buy short of the signed Cattle Parts (ADR 0036). */
  "ventures.startShort.title": "Start buying without all the Cattle Parts",
  "ventures.startShort.hint":
    "{short} of the signed cattle parts has not come. Buying starts on what has; the rest stays owed until selling starts, and each investor shares by what they actually paid.",
  "ventures.startShort.paper":
    "The signed agreements say buying does not start until every cattle part is in (clause M2). Starting now is your decision.",
  "ventures.startShort.act": "Start buying anyway",
  /** Rescinding an Agreement whose Cattle Part is not all in (ADR 0036). */
  "ventures.rescind.act": "Rescind",
  "ventures.rescind.title": "Rescind {name}'s agreement",
  "ventures.rescind.hint":
    "{short} of their cattle part has not come. Rescinding sends back all {paid} they paid, frees their units for someone else, and they cannot sign this venture again.",
  "ventures.rescind.paper":
    "The signed agreement does not provide for rescinding it (clauses M2 and M7). This is your decision; the app does not tell the investor.",
  "ventures.rescind.reason": "Why it is rescinded",
  "ventures.rescind.done":
    "Agreement rescinded; their money is on its way back",
  "ventures.rescind.badge": "Rescinded",
  "ventures.rescind.allBack": "All sent back",
  /** An investor's row while the venture is open and paid by the month: their own cattle money, which the buying waits on. */
  "ventures.cattlePartLeft": "{amount} of cattle money still to come",
  "ventures.cattlePartIn": "Cattle money in",
  "ventures.noUnitsLeft": "Every unit is signed for.",
  "ventures.decisionDue": "Decide by {day}",
  "ventures.ofTheFloor": "of a {floor} floor",
  "ventures.signedWithoutPaper":
    "Signed, but the paper's photo did not save; add it from Capital in",
  "ventures.unitsLeft": "{left, plural, one {# unit} other {# units}} left",
  "ventures.nobodyLeftToSign":
    "Everybody on file has signed this venture already: add the next investor on the Investors page first",
  "ventures.buyingStarted": "The venture is buying",
  /** Asking before buying starts. */
  "ventures.startAsk.title": "Start buying?",
  "ventures.startAsk.hint":
    "This takes {venture} from gathering money to buying cattle.",
  "ventures.startAsk.forGood":
    "This cannot be undone, and the venture can no longer be called off.",
  "ventures.startAsk.notIn":
    "Signed for and not in, cannot be taken after this",
  "ventures.startAsk.notes": "Money reported sent, not checked: closed by this",
  "ventures.startAsk.requests": "Requests to join, closed by this",
  "ventures.startAsk.act": "Yes, start buying",
  "ventures.startFattening": "Buying is done",
  "ventures.floatStillOut":
    "Bring the livestock market money home first — a float still out cannot be counted afterwards.",
  "ventures.fatteningStarted": "The venture is fattening",
  /** Asking before buying closes. */
  "ventures.buyingDone.title": "Is buying done?",
  "ventures.buyingDone.hint": "This takes {venture} on to fattening.",
  "ventures.buyingDone.forGood": "This cannot be undone.",
  "ventures.buyingDone.noAnimals":
    "This venture has no animals now. This cannot be undone.",
  "ventures.buyingDone.toKeep": "Cattle money left, becomes feeding money",
  "ventures.buyingDone.short": "Cattle money still to come",
  "ventures.buyingDone.unitsShut": "Units nobody can sign for after this",
  "ventures.buyingDone.closes":
    "After this no money is drawn for a livestock market and no animal is bought in for this venture. It may still take one from the farm or another venture.",
  "ventures.buyingDone.act": "Yes, buying is done",
  "ventures.takeCapital": "Capital in",
  "ventures.capitalHint":
    "Money arriving for {venture}, against the paper the investor signed. By bank only.",
  "ventures.capitalTaken": "The capital is recorded",
  "ventures.monthGrid": "This month's capital",
  "ventures.monthGridHint":
    "Each paper is filled with what it is asked for by the month's end. Tick the lines the venture account's statement shows, with the day and reference each came on: they are written together, or none of them.",
  "ventures.monthGridCame": "On the statement",
  "ventures.monthGridSave":
    "{count, plural, one {Write # receipt} other {Write # receipts}}",
  "ventures.monthGridTaken":
    "{count, plural, one {# receipt is recorded} other {# receipts are recorded}}",
  "ventures.monthGridEmpty": "No paper takes money this month",
  "ventures.monthGridFarm":
    "The farm's own units are written with {act}, which names the farm account they left.",
  "ventures.lineRefused": "This line was refused",
  "ventures.allShares": "Send every payout",
  "ventures.allSharesHint":
    "Every share still to go, sent on one day, each on its own transfer: they are written together, or none of them. Each investor still says he had his, one by one.",
  "ventures.allSharesSave":
    "{count, plural, one {Send # payout} other {Send # payouts}}",
  "ventures.allSharesSent":
    "{count, plural, one {# payout is sent} other {# payouts are sent}}",
  "ventures.payIn.title": "Pay-in notes",
  "ventures.payIn.waitingTitle":
    "{count, plural, one {# pay-in note} other {# pay-in notes}} from investors to check against the bank",
  "ventures.payIn.waitingOn":
    "{venture}: {count, plural, one {# note} other {# notes}}",
  "ventures.payIn.hint":
    "What investors say they sent. Check each against the venture account: record it, or answer not found.",
  "ventures.payIn.said": "{investor} says {amount}, {way}",
  "ventures.payIn.way.bank_transfer": "by bank transfer",
  "ventures.payIn.way.check": "by check",
  "ventures.payIn.way.deposit_slip": "paid in at the bank",
  "ventures.payIn.way.mobile_money": "by mobile money",
  "ventures.payIn.facts": "Reference {reference} · pay-in code {code}",
  "ventures.payIn.sentOn": "Sent",
  "ventures.payIn.record": "Record it",
  "ventures.payIn.notFound": "Not found",
  "ventures.payIn.photo": "See the slip",
  "ventures.payIn.photoTitle": "The slip {investor} sent",
  "ventures.payIn.notFoundTitle": "Not in the venture account?",
  "ventures.payIn.notFoundHint":
    "The investor reads your line in the portal, and may send a new note.",
  "ventures.payIn.line": "Your line to the investor",
  "ventures.payIn.linePlaceholder":
    "Not in the account by the 5th — please send me the slip",
  "ventures.payIn.answered": "Answered: not found",
  "ventures.payIn.state.waiting": "To check",
  "ventures.payIn.state.received": "Recorded",
  "ventures.payIn.state.not_found": "Not found",
  "ventures.payIn.state.withdrawn": "Withdrawn",
  "ventures.payIn.state.closed": "Closed",
  "ventures.payIn.fromNote":
    "From {investor}'s pay-in note. Check it against the bank's statement, and change what the bank says otherwise.",
  "ventures.holdsUnits": "{units, plural, one {# unit} other {# units}}",
  "ventures.capitalLeft": "{amount} left to pay in",
  /** The way back from signing without the stamped photo: without it capital is refused for good, and
   *  one Investor may hold only one Agreement per Venture, so there is no signing again. */
  "ventures.paperKept": "The paper is on the agreement",
  "ventures.amount": "Amount",
  "ventures.movedOn": "The day the bank moved it",
  "ventures.reference": "Bank reference",
  "ventures.referenceHint":
    "The transfer, check or deposit slip, and what it is numbered",
  /** The code one Agreement is given for its Investor to write on the transfer. Never the bank's reference. */
  "ventures.payInCodeIs": "Pay-in code {code}",
  /** The Request to Join a paper answers, chosen on the sign form. */
  "ventures.signAnswers": "Answers their request",
  "ventures.signNoRequest":
    "None — they joined another way (the request still reads signed)",
  "ventures.signAnswersYes":
    "Your yes: come and sign for {units, plural, one {# unit} other {# units}}",
  "ventures.signAnswersWaiting":
    "Their request for {units, plural, one {# unit} other {# units}}, not answered yet",
  "ventures.signNomineesHint":
    "The nominees this agreement names: their list in force, which you may change for this signing. Signing records them as their nomination.",
  "ventures.signRequestHint":
    "The units on the paper stand, even where they differ from the request",
  "ventures.signedWithCode":
    "The agreement is recorded. Its Pay-in Code is {code}",
  "ventures.payInCodeHint":
    "Give it to the investor to write on the transfer, so the money says whose it is",
  "ventures.whosePaper": "Whose money",
  "ventures.whosePaperHint":
    "Chosen for you when the reference carries a Pay-in Code",
  "ventures.pickedByCode": "{code} in the reference is {name}'s",
  "ventures.codeButNotThisPaper":
    "{code} in the reference is {name}'s, which takes no capital now: {why}",
  "ventures.codeNotChosen":
    "{code} in the reference is {name}'s, not the paper chosen here",
  "ventures.noPaperYet": "no photo yet",
  "ventures.paidInFull": "paid in full",
  "ventures.approve": "Approve the settlement",
  "ventures.approved": "Approved — the figures are fixed now",
  "ventures.approvedOn": "Approved {day}",
  "ventures.whatIsLeftToSend": "What is left to send",
  "ventures.payoutsOnTheirRows":
    "Each investor's payout is sent from his row on the Investors tab.",
  "ventures.send": "Send it",
  "ventures.paid": "Sent",
  "ventures.allPaid": "Everything has gone out",
  "ventures.payOutHint": "Sending {who} {currencySign}{amount}, by bank.",
  "ventures.farmsLoss": "The farm's share of the loss",
  "ventures.payIn": "Pay it in",
  "ventures.coverLossHint":
    "The farm pays {currencySign}{amount} of its own into the venture's account, by bank, so every payout can be made.",
  "ventures.acknowledge": "He says he had it",
  "ventures.acknowledged": "Written down",
  "ventures.acknowledgeHint": "Writing down that {who} says he had his money.",
  "ventures.whatHeSaid": "Anything he said",
  "ventures.heldWhenApproved": "It held, when it was approved",
  "ventures.sent": "Sent",
  "ventures.saidOn": "Said so {day}",
  "ventures.sendTo": "Send {who} their money",
  "ventures.nothingHasLanded": "Nothing has landed since it was approved",
  "ventures.raiseAdjustment": "Write down what turned up",
  "ventures.raiseAdjustmentHint":
    "Something arrived after {venture} was settled. Say what it was — the farm works out what it does to the figures.",
  "ventures.whatTurnedUp": "What turned up",
  "ventures.onlyNoted": "Noted, nothing to do",
  "ventures.stillToDeal": "Still to deal with",
  "ventures.wasPaid": "Paid on top",
  "ventures.wasWaived": "Let go",
  "ventures.waive": "Let it go",
  "ventures.uncount": "Count again",
  "ventures.uncountHint":
    "Counted against the wrong slip, or the cash back typed wrong: its homecoming goes and the float is open again, to be counted afresh.",
  "ventures.uncountIt": "Take the count back: it was counted wrong",
  "ventures.reopen": "Open again",
  "ventures.reopenHint":
    "Paid on a mistaken figure, or waived when it should have gone: what it sent comes off the farm's books, and it waits to be sent or waived afresh.",
  "ventures.reopenIt": "Open it again: it was dealt with by mistake",
  "ventures.waiveHint":
    "Deciding this is not worth moving money over. Say why — it is a decision you stand behind.",
  "ventures.whyLetItGo": "Why you are letting it go",
  "ventures.wouldBeNow": "It would come to {profit} now · {perUnit} a unit",
  "ventures.wasFrozenAt": "Settled at {profit} · {perUnit} a unit",
  "ventures.aUnitGained": "A unit gained {amount}",
  "ventures.aUnitLost": "A unit lost {amount}",
  "ventures.alreadySentByAnEarlierOne": "An earlier one already sent this",
  "ventures.everyInvestor": "every investor",
  "ventures.theFarmMadeItGood": "The farm made this good out of its own money",
  "ventures.sendOnThis": "Send what is owed on: {reason}",
  "ventures.waiveThis": "Let go: {reason}",
  "ventures.settlementAdjustments": "Settlement adjustments",
  "ventures.balance": "The account should hold",
  "ventures.drawFloat": "Draw a float",
  "ventures.movements": "Money in and out",
  "ventures.month.title": "Monthly report — {venture} — {month}",
  "ventures.month.subtitle":
    "How the venture did in one month, and over the run to the month's end: animals, charges, the account, what it owes and the plan.",
  "ventures.month.open": "Monthly report",
  "ventures.month.notRunning": "The venture did not run in this month.",
  "ventures.month.noAnimals": "The venture had no animals this month.",
  "ventures.month.noCharges": "Nothing has been charged yet.",
  "ventures.month.noMovements": "No money moved this month.",
  "ventures.month.herd": "Animals",
  "ventures.month.herdHint":
    "How many it had at the month's start and end, and what came and went in it.",
  "ventures.month.heads": "Head",
  "ventures.month.atStart": "At the month's start",
  "ventures.month.bought": "Bought",
  "ventures.month.boughtAcross": "Bought from another owner",
  "ventures.month.sold": "Sold",
  "ventures.month.soldAcross": "Sold to another owner",
  "ventures.month.died": "Died or culled",
  "ventures.month.lost": "Lost",
  "ventures.month.atEnd": "At the month's end",
  "ventures.month.atEndKg":
    "Averaging {kg} kg at the month's end, over {animals, plural, one {# animal} other {# animals}} weighed.",
  "ventures.month.noWeight":
    "None standing at the month's end had been weighed.",
  "ventures.month.gain":
    "Gained {kg} kg a day in the month, over {animals, plural, one {# animal} other {# animals}} weighed.",
  "ventures.month.noGain":
    "Nobody was weighed in the month, so it has no gain to say.",
  "ventures.month.notWeighed": "Not weighed in the month: {tags}",
  "ventures.month.charges": "Charges",
  "ventures.month.chargesHint":
    "By the settlement's own lines: the month's, and the run's from its start to the month's end.",
  "ventures.month.toEnd": "To the month's end",
  "ventures.month.total": "Total",
  "ventures.month.account": "Venture account",
  "ventures.month.accountHint":
    "From the month before's end to this month's, each kind of movement in it.",
  "ventures.month.money": "Money",
  "ventures.month.opening": "At the month's start",
  "ventures.month.closing": "At the month's end",
  "ventures.month.bankNotRead":
    "This month's bank statement has not been checked yet.",
  "ventures.month.bankMatched": "The bank statement matched: {read}.",
  "ventures.month.bankDiffers":
    "The bank statement differs: the bank says {read}, the farm expected {expected}.",
  "ventures.month.bankStale":
    "The month has moved since the bank statement ({read}) was checked; check it again.",
  "ventures.month.reimbursement": "Reimbursement",
  "ventures.month.reimbursementHint":
    "What its animals ate and were given of the farm's this month: what it comes to, what was paid, and what is still owed.",
  "ventures.month.comesTo": "Comes to",
  "ventures.month.paid": "Paid",
  "ventures.month.stillOwed": "Still owed",
  "ventures.month.soldTitle": "Sold this month",
  "ventures.month.soldHint":
    "Each animal's price, what she cost the venture, and her price less that cost.",
  "ventures.month.noneSold": "No animal was sold this month.",
  "ventures.month.tag": "Tag",
  "ventures.month.day": "Day",
  "ventures.month.price": "Price",
  "ventures.month.cost": "Cost to the venture",
  "ventures.month.lessCost": "Price less cost",
  "ventures.month.plan": "Against the plan",
  "ventures.month.planHint":
    "To the month's end: buying, running spend and weight, beside the plan.",
  "ventures.month.planned": "Planned",
  "ventures.month.actual": "Actual",
  "ventures.month.cattleMoney": "Money on cattle",
  "ventures.month.runningMoney": "Running spend",
  "ventures.month.weight": "Average weight",
  "ventures.month.kg": "{kg} kg",
  "ventures.month.sums": "Monthly sums",
  "ventures.month.sumsHint":
    "Every agreement together, to the month's end: what was due, what was paid, and what was missed.",
  "ventures.month.due": "Due",
  "ventures.month.missed": "Missed",
  "ventures.month.leftOut":
    "A month cannot tell profit, a share, a margin, overheads, a return on cost or a projection, so none are here. The books as they stand now: a late cost or a correction can still move a month gone by.",
  "ventures.kind.capitalIn": "Capital in",
  "ventures.kind.refund": "Refunded",
  "ventures.kind.floatOut": "Float to the livestock market",
  "ventures.kind.intakeOut": "Bought at the gate",
  "ventures.kind.floatBack": "Cash back from the livestock market",
  "ventures.kind.floatMore": "More float for the outing",
  "ventures.kind.internalBuy": "Bought an animal",
  "ventures.kind.internalSell": "Sold an animal",
  "ventures.kind.saleIn": "A buyer took her away",
  "ventures.kind.payout": "Paid out to an investor",
  "ventures.kind.advanceRepaid": "Your own money back",
  "ventures.kind.farmShare": "The farm's share of the profit",
  "ventures.kind.farmLossIn": "The farm's share of the loss, paid in",
  "ventures.kind.madeGood": "A lost animal made good by the farm",
  "ventures.kind.prepayment": "Paid to the farm ahead",
  "ventures.kind.prepaymentUsed": "Taken from what the farm held ahead",
  "ventures.kind.prepaymentBack": "Sent back by the farm",
  "ventures.kind.reimbursement": "Reimbursed the farm",
  "ventures.kind.advance": "Your own money in",
  "ventures.correctInternalSale": "Put the internal sale right",
  "ventures.correctInternalSaleHint":
    "The rate, the day or the reference. Both sides of the sale and the farm's books move together; the weight stays the reading she was priced at.",
  "ventures.ratePerKg": "Rate per kg",
  "ventures.soldOnDay": "The day she changed hands",
  "ventures.correctMovement": "Put it right",
  "ventures.correctMovementHint":
    "What this movement says — how much, the day the bank moved it, the reference. Not whether it happened.",
  "ventures.checkTheBank": "Check against the bank",
  "ventures.bankCheckHint":
    "What {venture}'s account really held at the end of a month, against what the farm thinks it held.",
  "ventures.farmThinks": "The farm thinks it held {currencySign}{expected}",
  "ventures.whatTheStatementSaid": "What the statement said",
  "ventures.readHint": "The closing balance on the bank's own statement",
  "ventures.difference": "Difference: {currencySign}{difference}",
  "ventures.whatYouFoundOut": "What you found out",
  "ventures.whatYouFoundOutHint":
    "Where it does not agree and you have found out why — a charge, a transfer that had not cleared",
  "ventures.bankAgrees": "The bank agrees",
  "ventures.alreadyChecked": "Read before as {currencySign}{read}",
  "ventures.checkedAgainst":
    "You read this month against {currencySign}{expected}, which is not what the farm believes now",
  "ventures.bankDiffers": "Recorded, and {currencySign}{difference} apart",
  "ventures.bankDisagrees": "The bank did not agree for {month}",
  "ventures.bankStale": "Something moved in {month}; read the statement again",
  "ventures.bankUnreadSince": "Nobody has read the statement since {month}",
  "ventures.bankStraight": "Straight with the bank to {month}",
  "ventures.bankNeverChecked": "Not checked with the bank",
  "ventures.advance": "Put your own money in",
  "ventures.advanceHint":
    "Your own money into {venture} so the animals keep eating. Interest-free, never a charge against them, and back at cost before any capital returns.",
  "ventures.advanced": "The advance is recorded",
  "ventures.advanceEarnsNothing":
    "It earns nothing and costs the venture nothing; it comes back first, at what you put in",
  "ventures.owedToYou": "Owed to you",
  /** Keep money the Farm takes ahead of the feed and medicine it is for (ADR 0040). */
  "ventures.earlierKeep.act": "Months before the app",
  "ventures.earlierKeep.hint":
    "{venture}: what went on feed and medicine in each month before it was in the app. It falls on this venture's own animals alone, by the days each was here.",
  "ventures.earlierKeep.onlyPaper":
    "Leave out feed and medicine already recorded in the app, or it is counted twice. Take every animal in first.",
  "ventures.earlierKeep.feed": "Feed",
  "ventures.earlierKeep.medicine": "Medicine and treatment",
  "ventures.earlierKeep.paid": "The venture has already paid the farm",
  "ventures.earlierKeep.reimbursedHere":
    "This month was reimbursed in the app. Anything added here goes on the next month's reimbursement.",
  "ventures.earlierKeep.noneStood":
    "None of the venture's animals were here in {months}. If any are still to be taken in, do that first.",
  "ventures.earlierKeep.save": "Save",
  "ventures.earlierKeep.saved": "The earlier months are written down",
  "ventures.prepay.act": "Take feed and medicine money ahead",
  "ventures.prepay.hint":
    "Money from {venture}'s account to the farm's, ahead of the feed and medicine its animals will need.",
  "ventures.prepay.rule":
    "It stays the venture's money until it is used: not the farm's income, and not a cost. Each month's cost is taken from it first, and what is left goes back before the settlement.",
  "ventures.prepay.mostLeft": "Left to keep its animals with",
  "ventures.prepay.lastMonth": "Last month's cost",
  "ventures.prepay.lately": "A month on average, of the latest {count}",
  "ventures.keep.title": "Keep month by month",
  "ventures.keep.hint":
    "Each month's feed, medicine and other costs of this venture's animals, which the venture repays the farm. Other is the vet, their share of the herd costs and selling trips. Judge a prepayment by the averages.",
  "ventures.keep.month": "Month",
  "ventures.keep.head": "Head (average)",
  "ventures.keep.other": "Other",
  "ventures.keep.total": "Total",
  "ventures.keep.perHead": "Per head",
  "ventures.keep.paid": "Repaid",
  "ventures.keep.soFar": "So far",
  "ventures.keep.beforeTheApp": "Before the app",
  "ventures.keep.waitsForPrices": "Price to come",
  "ventures.keep.owed": "{amount} owed",
  "ventures.keep.paidBefore": "Paid before the app",
  "ventures.keep.reimbursed": "Reimbursed",
  "ventures.keep.lately": "A month, over the last {count}",
  "ventures.keep.whole": "A month, over all {count}",
  "ventures.keep.perHeadIs": "{amount} a head a month",
  "ventures.prepay.held": "Held ahead by the farm",
  "ventures.prepay.heldOver": "Held ahead by the farm, above what it is owed",
  "ventures.prepay.tooMuch":
    "More than the venture has left to keep its animals with",
  "ventures.prepay.done": "The money ahead is written",
  "ventures.prepayBack.act": "Send the money ahead back",
  "ventures.prepayBack.hint":
    "What the farm holds of {venture}'s money and will not need, from the farm's account to the venture's.",
  "ventures.prepayBack.tooMuch": "More than the farm holds",
  "ventures.prepayBack.done": "The money sent back is written",
  "ventures.prepay.takenFirst": "Taken from what the farm holds ahead",
  "ventures.prepay.nothingToSend":
    "The farm already holds all of this ahead: nothing is sent, and the month is taken from it.",
  "ventures.runningLow": "The running budget is low",
  "ventures.reimburse": "Reimburse the month",
  /** Not "consumed" any more: a lorry to the livestock market is on this now, and a lorry is not eaten. */
  "ventures.reimburseHint":
    "What {venture}'s animals cost of what the farm paid for, moved from the venture account to the farm's.",
  "ventures.reimbursed": "The month is reimbursed",
  "ventures.whichMonth": "Which month",
  "ventures.feed": "Feed",
  "ventures.medicine": "Medicine",
  "ventures.vet": "Vet",
  /** The lorry that took a Venture's animals to the livestock market. Its own line on the month, because the Farm
   *  pays it and the Venture pays the Farm back — a Buying Trip came out of the Buying Float instead. */
  "ventures.sellingTrips": "Selling trips",
  "ventures.herdCosts": "Share of herd costs",
  "ventures.thatMonth": "That month",
  "ventures.carriedFromBefore": "Carried from months before",
  "ventures.toBeSent": "To be sent",
  "ventures.keepTooLittle":
    "This venture has {left} left to keep its animals with, and {sent} is to be sent. Put in an advance of your own first, or write down a payment that has come in. Until then the month stays owed.",
  "ventures.owedTheFarm": "Owed the farm",
  "ventures.toCarry":
    "{amount} more of months already repaid, to go with the next reimbursement",
  "ventures.toCarryBack":
    "{amount} less of months already repaid, to come off the next reimbursement",
  "ventures.sellInternally": "Move an animal between purses",
  "ventures.internalSaleHint":
    "An animal sold between the farm's herd and a venture, priced at her latest weigh-in times a rate you enter.",
  "ventures.soldInternally":
    "Sold for {currencySign}{price}, and she has changed hands",
  "ventures.whichAnimal": "Which animal",
  "ventures.movableDetail": "{pen} · {purse} · {weight} kg on {date}",
  "ventures.noneMovable":
    "No animal can move right now: only a bought fattening animal that has been weighed, is still here and is not yet ready for sale",
  "ventures.choosePurse": "Choose who takes her on",
  "ventures.toPurse": "Who takes her on",
  "ventures.toPurseHint":
    "Only a venture that is buying or fattening may take one on",
  "ventures.rate": "Rate per kg",
  "ventures.rateHint": "Live weight, as the day's market gives it",
  "ventures.total": "Total",
  /** Said before she fills the form, not after the farm refuses it: a price is struck off a weight, so
   *  one animal nobody has weighed stops the whole buy-back. */
  "ventures.weighThemFirst":
    "Put {tags} on the scale first — a price is struck off her weight, and the farm strikes none it cannot defend.",
  "ventures.weighThemAgain":
    "{tags} last weighed more than {days, plural, one {# day} other {# days}} ago — weigh again before pricing; she has eaten since.",
  "ventures.weighedOnDay": "weighed {day}",
  "ventures.weighAgainFirst": "weighing too old — weigh first",
  "ventures.neverWeighed": "Never weighed",
  "ventures.soldOn": "Sold on",
  "ventures.priceFromWeight":
    "{weight} kg at that rate · {currencySign}{price}",
  "ventures.whereTheRateCameFrom": "Where the rate came from",
  "ventures.whereTheRateCameFromHint":
    "The livestock market that morning, a buyer's offer, the last sale — an investor asking years later is owed a reason",
  "ventures.countFloat": "Count the float home",
  "ventures.countFloatHint":
    "What went out, against the animals it bought, the outing's own costs and the cash coming back.",
  "ventures.floatCounted": "The float is counted",
  "ventures.floatSum":
    "{currencySign}{went} went out · {currencySign}{bought} in animals and costs · {currencySign}{back} should come back",
  "ventures.cashBack": "Cash brought back",
  "ventures.floatWhy": "Why it does not balance",
  "ventures.floatShort":
    "{amount} short of what should be back: say why, and it is counted home short",
  "ventures.floatOver":
    "{amount} more spent than the float held: say why, and it is counted home over",
  "ventures.cashBackHint": "What is left of the float, going into the bank",
  "ventures.depositedOn": "Deposited on",
  "ventures.slip": "Deposit slip",
  "ventures.openFloat": "Out at the livestock market",
  "ventures.floatHint":
    "Money for the livestock market, out of the {currencySign}{cattle} the cattle budget is holding. The rest of the account keeps the animals.",
  "ventures.floatMore": "Send more",
  "ventures.floatMoreSent": "More is sent on the outing",
  "ventures.floatAlreadyOn": "its float is out: send more",
  "ventures.floatSoFar":
    "This venture's float on the outing: given {given}, bought {bought}, left {left}. What you send now is added to it.",
  "ventures.floatDrawn": "The float is drawn",
  "ventures.floatTrip": "Which outing",
  "ventures.floatTripHint":
    "One float per venture per outing, and more sent on it if it runs short. The farm and other ventures may send theirs on the same lorry; the outing is counted home once, for all of them.",
  "ventures.carriedBy": "Who carries it to the livestock market",
  "ventures.floatMost": "At most {currencySign}{cattle}",
  "ventures.outOfTheAccount": "Out of the account · paid out",
  /** What a Venture has paid the Farm back for what its animals consumed. Left off a Venture that has
   *  never had a month, rather than shown as a zero. */
  "ventures.reimbursedSoFar": "Paid back to the farm",
  "ventures.herdMargin": "The herd's margin",
  "ventures.herdCostOfGain": "Each kilogram they put on",
  "ventures.noAnimalsYet": "No animals on this venture yet",
  "ventures.budgetsHeld": "Of that, cattle and running",
  "ventures.tab.running": "Running",
  "ventures.col.venture": "Venture",
  "ventures.col.unitsSigned": "Units signed",
  "ventures.col.people": "Investors",
  "ventures.col.animals": "Animals",
  "ventures.stages": "Stages of the venture",
  "ventures.page.back": "All ventures",
  "ventures.page.notFound": "No venture here by that address",
  "ventures.page.tab.overview": "Overview",
  "ventures.page.tab.investors": "Investors and agreements",
  "ventures.page.tab.animals": "Animals",
  "ventures.page.raising": "Raising the capital",
  "ventures.page.raised": "{held} in",
  "ventures.page.signedSoFar": "{signed} signed for",
  "ventures.page.floorAndTarget": "Floor {floor} · Target {target}",
  "ventures.page.money": "The money",
  "ventures.page.terms": "The terms",
  /** The Venture Account's bank details, as the Owner writes them and as a signed Investor is told them. */
  "ventures.account.title": "Venture account",
  "ventures.account.hint":
    "Where an investor who has signed is told to pay, on their own agreement in the portal — never beside the venture itself.",
  "ventures.account.none":
    "Not written yet. A signed investor is told the farm will say where to pay.",
  "ventures.account.write": "Write the account",
  "ventures.account.change": "Change the account",
  "ventures.account.saved": "The venture account is written",
  "ventures.account.sheetHint":
    "Every change is kept in the trail with what it said before. Check each digit: this is where the investors' money goes.",
  "ventures.account.bank": "Bank",
  "ventures.account.branch": "Branch",
  "ventures.account.name": "Account name",
  "ventures.account.number": "Account number",
  "ventures.account.routing": "Routing number",
  "ventures.portal.title": "In the investor portal",
  "ventures.portal.shown":
    "Every invited investor who is not retired sees this venture, its terms and your words.",
  "ventures.portal.notShown": "Invited investors do not see this venture.",
  "ventures.portal.noWords": "No words of yours on it.",
  "ventures.portal.show": "Show in the portal",
  "ventures.portal.changeWords": "Change the words",
  "ventures.portal.takeOut": "Take out of the portal",
  "ventures.portal.words": "Your words on it",
  "ventures.portal.wordsHint":
    "Say what it is for, such as “Qurbani bulls for Eid”. Never a return, a price to come or a comparison with another venture: on a screen an investor reads, that is a promise.",
  "ventures.portal.showHint":
    "Every invited investor who is not retired will see its terms, the split the farm signs on and these words. Never who has signed or how many units are left.",
  "ventures.portal.pastDecideBy":
    "Its decide-by day has passed, so it can no longer be shown.",
  "ventures.portal.nowShown": "Shown in the portal",
  "ventures.portal.wordsSaved": "Words saved",
  "ventures.portal.takenOut": "Taken out of the portal",
  "ventures.requests.title": "Requests to join",
  "ventures.requests.hint":
    "Asked through the investor portal. A request binds nobody and holds no units: only a signed agreement does.",
  "ventures.requests.none": "Nobody has asked to join through the portal",
  "ventures.requests.signed": "Signed",
  "ventures.requests.waiting": "Asked for and waiting",
  "ventures.requests.target": "Raising",
  "ventures.requests.floor": "Floor",
  "ventures.requests.unitsAndMoney":
    "{units, plural, one {# unit} other {# units}} · {amount}",
  "ventures.requests.col.when": "Asked",
  "ventures.requests.col.note": "Note",
  "ventures.requests.history": "What they did",
  "ventures.requests.kind.made":
    "Asked for {units, plural, one {# unit} other {# units}}",
  "ventures.requests.kind.changed":
    "Changed to {units, plural, one {# unit} other {# units}}",
  "ventures.requests.kind.withdrawn": "Withdrew",
  "ventures.requests.state.waiting": "Waiting for your answer",
  "ventures.requests.state.come_and_sign": "Come and sign",
  "ventures.requests.state.not_this_time": "Not this time",
  "ventures.requests.state.withdrawn": "Withdrawn",
  "ventures.requests.state.signed": "Signed",
  "ventures.requests.state.closed": "Closed",
  "ventures.requests.promised": "Promised, not yet signed",
  "ventures.requests.comeAndSign": "Come and sign",
  "ventures.requests.notThisTime": "Not this time",
  "ventures.requests.answer.units": "Units the farm will sign",
  "ventures.requests.answer.askedFor":
    "They asked for {units, plural, one {# unit} other {# units}}.",
  "ventures.requests.answer.canPromise":
    "You can still say yes to {units, plural, one {# unit} other {# units}}.",
  "ventures.requests.answer.countAfter":
    "Signing them would make the investor count {count}, of the {cap} the farm may have.",
  "ventures.requests.answer.atTheCap":
    "Signing them would make the investor count {count}, and the farm may have {cap} at a time. You can still say yes, but signing is refused beyond the Cap.",
  "ventures.requests.answer.line": "A line to the investor, if you like",
  "ventures.requests.answer.lineHint":
    "They read it on their page in the portal. Nothing is sent to them.",
  "ventures.requests.answer.done": "Answered",
  "ventures.requests.answer.pastDecideBy":
    "Its decide-by day has passed: no new yes can be given",
  "ventures.requests.answer.nothingLeft": "No units are left to promise",
  "ventures.requests.answer.saidYes":
    "Come and sign: {units, plural, one {# unit} other {# units}}",
  "ventures.requests.closed.venture_buying": "Closed when buying started",
  "ventures.requests.closed.venture_canceled":
    "Closed when the venture was called off",
  "ventures.requests.closed.taken_out_of_portal":
    "Closed when it was taken out of the portal",
  "ventures.requests.closed.investor_retired":
    "Closed when the investor was retired",
  "ventures.page.cattleLeft": "Left to buy cattle with",
  "ventures.page.runningLeft": "Left to keep them with",
  "ventures.page.cattleBudget": "Cattle budget",
  "ventures.page.runningBudget": "Running budget",
  "ventures.page.spent": "Spent",
  "ventures.page.paidOut": "Paid out",
  "ventures.page.ofTarget": "of a {target} target",
  "ventures.page.toTheFloor": "Still to reach the floor",
  "ventures.page.floorMet": "Reached",
  "ventures.page.floorMetBySigning": "Reached by signatures",
  /** A Venture paid by the month, on its Overview: every investor's payments at once. */
  "ventures.page.payments": "Investors' payments",
  "ventures.page.eachInvestor": "Each investor",
  /** Under a Floor met by signatures: the buying waits on every signed Cattle Part as well. */
  "ventures.page.cattlePartsStillToCome":
    "{amount} of cattle parts still to come; buying may start without it",
  "ventures.page.signedOfTheFloor": "{signed} signed for, of a {floor} floor",
  "ventures.page.unitsOf": "{taken} / {units}",
  "ventures.page.people": "Units · {people} people",
  "ventures.page.animalsStanding": "Animals it keeps",
  "ventures.page.nobodySigned": "Nobody has signed this venture yet",
  "ventures.page.split": "Split",
  "ventures.page.splitIs": "{investors}% · Farm {farm}%",
  "ventures.page.paidOfOwed": "Paid / owed",
  "ventures.page.paper": "The paper",
  "ventures.page.payout": "Payout",
  "ventures.page.paperKept": "Photo kept",
  "ventures.page.paperMissing": "No photo yet",
  "ventures.page.standing": "Still here",
  "ventures.page.sold": "Sold",
  "ventures.page.gone": "Died or culled",
  "ventures.page.tag": "Tag",
  "ventures.page.whereSheIs": "Where she is",
  "ventures.page.weight": "Weight, then → now",
  "ventures.page.dailyGain": "Daily gain",
  "ventures.page.bought": "Bought for",
  "ventures.page.fetched": "Sold for",
  "ventures.page.margin": "Margin",
  "ventures.page.noMoney": "No money has moved through this venture yet",
  "ventures.page.showing": "Which movements",
  "ventures.page.showAll": "Everything",
  "ventures.page.showIn": "Money in",
  "ventures.page.showOut": "Money out",
  "ventures.page.on": "On",
  "ventures.page.what": "What",
  "ventures.page.reference": "Reference",
  "ventures.page.in": "In",
  "ventures.page.out": "Out",
  "ventures.page.after": "Held after",
  "ventures.page.total": "Altogether",
  "ventures.figure.running": "Ventures running",
  "ventures.figure.held": "Capital held",
  "ventures.figure.balance": "In the accounts",
  "ventures.figure.needsYou": "Needs you",
  "ventures.noneRunning": "No venture is running",
  "ventures.noneNeedYou": "No venture needs you today",
  "ventures.noneNeedYouHint":
    "Tap the figure again to see every venture by where it stands.",
  "ventures.noneSettled": "No venture has settled yet",
  "ventures.noneCalledOff": "No venture has been called off",
  "ventures.noneRunningHint":
    "Open one with “New venture”: it stays here while it raises money, buys, fattens and sells.",
  "ventures.noneSettledHint":
    "A venture comes here once its settlement is approved and the last payout has gone.",
  "ventures.noneCalledOffHint":
    "A venture that missed its floor, or was called off before buying, ends here with every {currencyOne} refunded.",
  "ventures.moreFor": "More for {venture}",
  "ventures.callOff": "Call it off",
  "ventures.callOffHint":
    "Nothing is bought and {venture} ends here. Every {currencyOne} goes back, each with the reference of the transfer that sent it.",
  "ventures.callOffReason": "Why it is being called off",
  "ventures.calledOff":
    "The venture is called off, and the money is on its way back",
  "ventures.refundedOn": "Sent back on",
  "ventures.nothingToSendBack":
    "No money came in, so there is nothing to send back",
  "investors.title": "Investors",
  "investors.subtitle": "The people whose money is in the farm's ventures",
  "investors.record": "Record an investor",
  "investors.recordHint":
    "Written down once and used for every venture they join",
  "investors.recorded": "The investor is recorded",
  "investors.name": "Name",
  "investors.phone": "Phone",
  "investors.address": "Address",
  "portal.email.notSent": "The email did not go — try again in a minute.",
  "portal.email.justNow":
    "A code was sent just now — you can ask again shortly.",
  "portal.email.tooMany":
    "Too many wrong codes — try again in fifteen minutes.",
  "portal.email.wrongCode": "That is not the code we sent, or it has run out.",
  "portal.email.farmSendsNone":
    "The farm does not send email yet; until it does, codes go to your phone only.",
  "portal.email.none":
    "The farm has no email for you; tell the farm if you want to give one.",
  "portal.email.notDone": "Your email is not confirmed yet",
  "portal.email.done": "Your email is confirmed",
  "portal.email.confirm": "Confirm",
  "portal.email.code": "The code in the email",
  "portal.email.sent":
    "The code went to {email}. Enter it within {minutes, plural, one {# minute} other {# minutes}}; if it has not come, look in the spam folder.",
  "portal.email.sendAgain": "Send again",
  "portal.email.send": "Send the code",
  "portal.email.confirmHint":
    "The farm sends a code to {email}. Once you enter it here, the codes for agreeing to papers in the portal go to this email as well as to your phone.",
  "portal.email.confirmTitle": "Confirm your email",
  "portal.email.notConfirmed": "Not confirmed yet",
  "portal.email.confirmed": "Confirmed",
  "investors.nid": "NID number",
  "investors.bank": "Bank account",
  "investors.bankHint":
    "How they are paid: the farm pays investors by bank, never by hand",
  "investors.nominee": "Nominee",
  "investors.relation.wife": "Wife",
  "investors.relation.husband": "Husband",
  "investors.relation.son": "Son",
  "investors.relation.daughter": "Daughter",
  "investors.relation.father": "Father",
  "investors.relation.mother": "Mother",
  "investors.relation.brother": "Brother",
  "investors.relation.sister": "Sister",
  "investors.relation.other": "Someone else",
  "investors.section.who": "Who they are",
  "investors.kind.question": "Who is joining",
  "investors.kind.person": "A person",
  "investors.kind.organization": "An organization",
  "investors.section.organization": "The organization",
  "investors.organizationName": "Organization's name",
  "investors.tradeLicense": "Trade license number",
  "investors.rjscNumber": "RJSC registration number",
  "investors.tin": "TIN",
  "investors.section.signatory": "Its signatory",
  "investors.signatoryHint":
    "The one person who signs its papers and signs in to the portal for it",
  "investors.signatoryName": "Signatory's name",
  "investors.signatoryRole": "Their role",
  "investors.signatoryRolePlaceholder":
    "Managing director, proprietor, partner",
  "investors.signatoryPhone": "Signatory's mobile",
  "investors.signatoryNid": "Signatory's NID number",
  "investors.authority": "The paper that names them",
  "investors.authorityPlaceholder": "Board resolution, letter of authority",
  "investors.authorityOn": "Dated",
  "investors.signatoryIs": "Signed for by {name}",
  "investors.changeSignatory": "Change signatory",
  "investors.changeSignatoryTitle": "A new signatory for {name}",
  "investors.changeSignatoryHint":
    "For a different person. {name}'s portal sign-in and consent end now; the new signatory signs a consent before you invite them. What the organization signed before stands. To correct the same person's details, use Edit.",
  "investors.section.newSignatory": "The new signatory",
  "investors.signatoryChanged": "The signatory is changed",
  "investors.authorityDated": "{paper}, dated {day}",
  "investors.section.money": "Where their money goes",
  "investors.noVentures": "Not in any venture yet.",
  "investors.bankPlaceholder": "Account name, account number, bank and branch",
  "investors.copyAccount": "Copy",
  "investors.copied": "Copied",
  "investors.edit": "Edit",
  "investors.detailsForm": "Print a blank form",
  "investors.detailsFormTitle": "Investor details form",
  "investors.detailsFormHint":
    "Fill it in with them at the first meeting, from their NID and bank papers; then record them from the sheet, part by part, in the same order. Nothing is signed on it.",
  "erasure.section": "Erase their data",
  "erasure.hint":
    "For when they ask in writing for what the farm holds on them to be erased. You have thirty days to answer.",
  "erasure.erase": "Erase",
  "erasure.title": "Erase {name}'s data?",
  "erasure.keepsNothing":
    "They signed no agreement, so everything goes: their name, mobile, NID, bank account, papers and photographs. Only the days they asked and it was done are kept.",
  "erasure.keepsSigned":
    "Their email, portal sign-in, photographs and messages go. Their agreements, the money under them and who they are on them stay until {day}, as the law asks.",
  "erasure.forGood": "This cannot be undone",
  "erasure.forGoodWhy":
    "If they also want a copy of their data, make it first.",
  "erasure.askedOn": "The day they asked",
  "erasure.askedHow": "How they asked",
  "erasure.stillIn":
    "Their money is in a venture still running, so this cannot be done yet. Write and tell them so. You can take their portal access away now if they ask.",
  "erasure.done": "Erased",
  "erasure.answerTitle": "The answer to send them",
  "erasure.answerHint":
    "What was erased, what is kept and why. Print it, sign it and send it.",
  "erasure.answerOnce": "Print it before you close it",
  "erasure.answerOnceWhy":
    "It is made only this once. Keep a signed copy with their letter.",
  "erasure.made": "Data erased",
  "erasure.madeHint":
    "Everybody who asked to be erased, and when it was done. The law asks the farm to be able to show this.",
  "erasure.nobody": "Nothing of them is kept",
  "erasure.askedLine": "Asked {day}, {how}",
  "erasure.doneOn": "Done",
  "erasure.restUntil": "Agreements kept until {day}",
  "investors.applications.pastLinks": "Links never used",
  "investors.dataCopy": "Their data held by the farm",
  "investors.dataCopyTitle": "What the farm holds about {name}",
  "investors.dataCopyHint":
    "Everything the farm holds about them, nothing masked, with the points of «আপনার তথ্য» first. When they ask in writing for a copy, print this and hand it to them; it is due within 30 days.",
  "investors.dataCopyNoticeUnwritten":
    "The points of «আপনার তথ্য» are this paper's first page, and they still need facts the farm has not written down. Write them under \"Who keeps the farm's records\" on the Agreement templates page and make it again.",
  "investors.editTitle": "Put {name}'s record right",
  "investors.editHint":
    "Change what has changed; the audit trail keeps what it said before",
  "investors.save": "Save the changes",
  "investors.updated": "The changes are saved",
  "investors.retire": "Retire",
  "investors.retireTitle": "Retire {name}?",
  "investors.retireWhy":
    "They come off the people the farm may sign for a venture. Nothing about them is deleted — their agreements, payouts and statements are kept — and they can be restored.",
  "investors.retiredToast": "Retired",
  "investors.retired": "Retired",
  "investors.retiredOn": "Retired on {day}",
  "investors.restore": "Restore",
  "investors.restored": "Restored",
  "investors.stillIn":
    "Their money is in a venture still running, so they cannot be retired until it settles or is called off.",
  "investors.nomineeIs": "Nominee: {name}",
  "investors.nomineesAre": "{name} and {more} more",
  "investors.relationInWords": "Their relation, in words",
  "investors.holds": "{units, plural, one {# unit} other {# units}}",
  "investors.none": "No investor is recorded yet",
  "investors.nearingTheCap":
    "{standing, plural, one {# investor} other {# investors}} of the {cap} the farm may have",
  "investors.capWhy":
    "Twenty people in one business for gain is a company. The farm counts everyone in a venture that has not settled or been called off, and will not take one more.",
  "investors.inARun": "In a running venture",
  "investors.ofTheCap": "{standing} of {cap}",
  "investors.capHint":
    "The investor Cap, a farm setting: twenty people in one business for gain is a company",
  "investors.unitsHeld": "Units held",
  "investors.thisMonth": "Monthly sums this month",
  "investors.sumsTitle": "This month's monthly sums",
  "investors.sumsHint":
    "Who to ring about their monthly sums, across every venture paid by the month: missed first, then late, then due. The farm sends them nothing; the ringing is yours.",
  "investors.sumsMissed": "Missed",
  "investors.sumsLate": "Late",
  "investors.sumsDue": "Due",
  "investors.sumsDueOn": "due on {day}",
  "investors.sumsBehindFor":
    "behind {days, plural, one {# day} other {# days}}, since {day}",
  "investors.sumsCattlePart": "{amount} of the cattle part not yet in",
  "investors.recordedCount": "Names on file",
  "investors.search": "Search a name or a phone",
  "investors.noneFound": "Nobody here by that name",
  "investors.page.onFile": "On file",
  "investors.page.back": "All investors",
  "investors.page.notFound": "No investor here by that address",
  "investors.page.tab.overview": "Overview",
  "investors.page.tab.agreements": "Agreements",
  "investors.page.tab.money": "Money",
  "investors.requests.hint":
    "Every venture they asked to join through the portal, the newest first, and where each stands.",
  "investors.page.heldNow": "Capital held now",
  "investors.page.onPapers":
    "{count, plural, one {On # agreement} other {On # agreements}}",
  "investors.page.inRunning": "In the ventures still running",
  "investors.page.profit": "Their share of the profit",
  "investors.page.fromSettled":
    "{count, plural, one {From # settled Venture} other {From # settled Ventures}}",
  "investors.page.noneSettled": "No venture settled yet",
  "investors.page.agreementsHint":
    "Every paper they signed, the latest first, with the terms in force today. Capital is taken and payouts are made from the venture's page.",
  "investors.page.venture": "Venture",
  "investors.page.signed": "Signed",
  "investors.page.capitalHeld": "Held / promised",
  "investors.page.amendedOn": "Amended {day}",
  "investors.page.acknowledged": "They said they had it",
  "investors.page.paidNotSaid": "Paid, not yet acknowledged",
  "investors.page.notPaidYet": "Not paid yet",
  "investors.page.moneyHint":
    "Every {currencyOne} of theirs that moved: capital in, capital sent back, and payouts.",
  "investors.page.noMoney": "None of their money has moved yet",
  "investors.page.toTheFarm": "In",
  "investors.page.toThem": "Back to them",
  "portal.recordHint": "Their way in to read their own Ventures and papers.",
  "investors.notGiven": "Not given",
  "audit.title": "Audit log",
  "audit.when": "When",
  "audit.who": "Who",
  "audit.entity": "Record",
  "audit.action": "Action",
  "audit.reason.writtenUpLate": "Written up late",
  "audit.reason.writtenDirectly": "Written directly",
  "audit.reason.directEntry": "Made for direct entry",
  "audit.reason.feedingWrittenDirectly": "Feeding written directly",
  "audit.reason.milkingWrittenDirectly": "Milking written directly",
  "audit.reason": "Reason",
  "audit.calledOffBy.animal_left": "Called off: the animal left the farm",
  "audit.calledOffBy.observation_withdrawn":
    "Called off: what the round saw was taken back",
  "audit.calledOffBy.diagnosed": "Called off: the vet has made a diagnosis",
  "audit.calledOffBy.heat_withdrawn": "Called off: the heat was taken back",
  "audit.calledOffBy.attempt_no_longer_standing":
    "Called off: the service it followed no longer stands",
  "audit.calledOffBy.calving_no_longer_expected":
    "Called off: her calving is no longer expected",
  "audit.calledOffBy.report_withdrawn": "Called off: the report was withdrawn",
  "audit.calledOffBy.course_stopped": "Called off: the vet stopped the course",
  "audit.calledOffBy.exit_voided": "Called off: the owner voided her leaving",
  "audit.calledOffBy.version_published":
    "Called off: a new version moved its time",
  "audit.calledOffBy.sop_retired": "Called off: the procedure was retired",
  "audit.calledOffBy.released": "Called off: he is out of quarantine",
  "audit.calledOffBy.excused": "Called off: the vet excused the dose",
  "audit.calledOffBy.license_retired":
    "Called off: the farm no longer holds the license",
  "audit.calledOffBy.renewal_not_due":
    "Called off: its expiry was put right, and it is not due for renewal yet",
  "audit.calledOffBy.held_for_sale":
    "Held: ready for sale — owed again if the animal goes back to fattening",
  "audit.raisedAgainBy.calving_expected_again":
    "Raised again: her calving is expected again",
  "audit.before": "Before",
  "audit.after": "After",
  "audit.filterEntity": "Record type",
  "audit.filterFrom": "From",
  "audit.filterTo": "To",
  "audit.all": "All",
  "audit.empty": "Nothing recorded for this filter",
  "audit.mineSubtitle":
    "Everything you have recorded on the farm, newest first, and why anything was put right.",
  "audit.subtitle":
    "Every change the farm has made: who made it, in which Role, and why.",
  "audit.allRecords": "Every kind of record",
  "audit.filterWho": "Who",
  "audit.everybody": "Everybody",
  "audit.clearFilters": "Clear filters",
  "audit.details": "Details",
  "audit.changedFields": "What changed",
  "audit.noFields": "No single field to show — the whole record is below.",
  "auditField.state": "State",
  "auditField.assignedTo": "Assigned to",
  "auditField.claimedBy": "Claimed by",
  "auditField.claimedAt": "Claimed at",
  "auditField.completedAt": "Completed at",
  "auditField.status": "Status",
  "auditField.animalId": "Animal",
  "auditField.destination": "Where the milk went",
  "auditField.skipReason": "Reason skipped",
  "auditField.outOfRange": "Out of range",
  "auditField.evidence": "What was recorded",
  "auditField.effect": "What it wrote",
  "auditField.stepId": "Step",
  "auditField.slots": "Work checked for",
  "audit.raised.onSchedule":
    "{count, plural, one {# piece of work} other {# pieces of work}} due on the Playbook's schedule",
  "audit.raised.byWhatHappened":
    "{count, plural, one {# piece of work} other {# pieces of work}} raised by something that happened to an animal",
  "audit.raised.forTheRenewal": "The registration's renewal coming due",
  "audit.raised.checked": "The farm checked for the day's work",
  "audit.raised.byHand": "Raised by hand",
  "auditField.raised": "Work raised",
  "auditField.byTheSchedule": "On the schedule",
  "auditField.byWhatHappened": "By what happened",
  "auditField.forTheRenewal": "For the renewal",
  "auditField.penId": "Pen",
  "auditField.penIds": "Pens",
  "auditField.id": "Id",
  "auditField.definitionId": "Procedure",
  "auditField.money": "Money",
  "auditField.recordedAt": "Recorded at",
  "auditField.farmId": "Farm",
  "auditField.recordedByRole": "Recorded as",
  "auditField.recordedBy": "Recorded by",
  "auditField.side": "Side",
  "auditField.tagNumber": "Tag number",
  "auditField.sex": "Sex",
  "auditField.source": "Source",
  "auditField.breed": "Breed",
  "auditField.aliases": "Old marks",
  "auditField.officialTag": "Official tag",
  "auditField.birthDate": "Birth date",
  "auditField.lactationNumber": "Lactation",
  "auditField.lactationStartedAt": "Lactation started",
  "auditField.expectedCalvingAt": "Expected calving",
  "auditField.milkWithdrawalUntil": "Milk held until",
  "auditField.meatWithdrawalUntil": "Meat held until",
  "auditField.milkWithdrawalFromDoses": "Milk held by the doses until",
  "auditField.meatWithdrawalFromDoses": "Meat held by the doses until",
  "auditField.withdrawalShortenedAt": "Withdrawal shortened on",
  "auditField.withdrawalShortenedReason": "Why the withdrawal was shortened",
  "auditField.photoUpdatedAt": "Photo changed",
  "auditField.stateChangedAt": "State changed at",
  "auditField.amountMoney": "Amount (Tk)",
  "auditField.approval": "Approval",
  "auditField.approvedBy": "Approved by",
  "auditField.approvedAt": "Approved at",
  "auditField.note": "Note",
  "auditField.perYear": "Rate a year",
  "auditField.fromDay": "Holds from",
  "auditField.untilDay": "Last day",
  "auditField.earlierKeep": "Months before the app",
  "auditField.feedMoney": "Feed cost",
  "auditField.medicineMoney": "Medicine cost",
  "auditField.openedOn": "Opened",
  "auditField.movedOn": "Day moved",
  "auditField.counterpartyId": "With",
  "auditField.priceMoney": "Price (Tk)",
  "auditField.kind": "Kind",
  "auditField.receivedOn": "Received on",
  "auditField.quantity": "Quantity",
  "auditField.feedItemId": "Feed item",
  "auditField.dispatchedAt": "Dispatched at",
  "auditField.deliveryNote": "Delivery note",
  "auditField.liters": "Liters",
  "auditField.pricePerLiterMoney": "Price per liter (Tk)",
  "auditField.fatPercent": "Fat %",
  "auditField.snfPercent": "SNF %",
  "auditField.buyerId": "Buyer",
  "auditField.buyerName": "Buyer's name",
  "auditField.buyerAddress": "Buyer's address",
  "auditField.name": "Name",
  "auditField.nameBn": "Name (Bangla)",
  "auditField.nameEn": "Name (English)",
  "auditField.intake": "Intake",
  "auditField.rationId": "Ration",
  "auditField.language": "Language",
  "auditField.wageMonth": "Wage month",
  "auditField.categoryId": "Category",
  "auditField.paymentMethod": "Paid by",
  "auditField.direction": "In or out",
  "auditField.receiptKeptAt": "Receipt photo",
  "auditField.occurredAt": "Day",
  "auditField.version": "Version",
  "auditField.versionId": "Version",
  "auditField.roles": "Roles",
  "auditField.trainedAt": "Trained on",
  "auditField.userId": "Person",
  "auditField.milkWithdrawalDays": "Milk withdrawal days",
  "auditField.meatWithdrawalDays": "Meat withdrawal days",
  "auditField.number": "Number",
  "auditField.items": "Items",
  "auditField.registrationNumber": "Registration number",
  "auditField.shedId": "Shed",
  "auditField.lowStockAt": "Running-low level",
  "auditField.unit": "Unit",
  "auditField.email": "Email",
  "auditField.doses": "Doses",
  "auditField.days": "Days",
  "auditField.productId": "Product",
  "auditField.route": "Route",
  "auditField.times": "Times",
  "auditField.dose": "Dose",
  "auditField.visitUntil": "Visit ends",
  "auditField.disease": "Disease",
  "auditField.diseaseEn": "Disease (English)",
  "auditField.observationId": "Observation",
  "auditField.buyer": "Buyer",
  "auditField.driver": "Driver",
  "auditField.vehicle": "Vehicle",
  "auditField.soldAt": "Sold at",
  "auditField.weightKg": "Weight (kg)",
  "auditField.vetId": "Vet",
  "auditField.vaccine": "Vaccine",
  "auditField.retiredAt": "Retired on",
  "auditField.emailConfirmedAt": "Email confirmed",
  "auditField.phone": "Phone",
  "auditField.address": "Address",
  "auditField.nid": "NID number",
  "auditField.bankAccount": "Bank account",
  "auditField.tradeLicense": "Trade license number",
  "auditField.rjscNumber": "RJSC registration number",
  "auditField.tin": "TIN",
  "auditField.authority": "The paper that names the signatory",
  "auditField.authorityOn": "That paper's date",
  "auditField.signatoryName": "Signatory",
  "auditField.signatoryNid": "Signatory's NID number",
  "auditField.signatoryRole": "Signatory's role",
  "auditField.nominee": "Nominee",
  "auditField.nomineePhone": "Nominee's phone",
  "auditField.nomineeRelation": "Nominee's relation",
  "auditField.invitedAt": "Invited",
  "auditField.acceptedAt": "First signed in",
  "auditField.revokedAt": "Access taken away",
  "auditField.revokedWhy": "Why it was taken away",
  "auditField.codeExpiresAt": "Code good until",
  "auditField.signedOn": "Day signed",
  "auditField.nominationHow": "Which paper",
  "auditField.erased": "Erased",
  "auditField.askedOn": "The day they asked",
  "auditField.askedHow": "How they asked",
  "auditField.scope": "How much went",
  "auditField.keptUntil": "The rest kept until",
  "auditField.erasedAt": "Erased on",
  "auditField.investorId": "Investor",
  "auditField.nominees": "Nominees",
  "auditField.photoKeptAt": "Photo of the signed paper",
  "auditField.withdrawnOn": "Day withdrawn",
  "auditField.withdrawnHow": "How it was withdrawn",
  "auditField.visitedOn": "Visited on",
  "auditField.pinSet": "PIN set",
  "auditField.from": "From",
  "auditField.to": "To",
  "auditField.format": "Format",
  "auditField.report": "Paper",
  "audit.field": "Field",
  "audit.wholeRecord": "The whole record, before and after",
  "audit.action.create": "Created",
  "audit.action.update": "Changed",
  "audit.action.correct": "Corrected",
  "audit.action.export": "Exported",
  "audit.action.login": "Signed in",
  "audit.entity.user": "Person",
  "audit.entity.sop_instance": "Playbook work",
  "audit.entity.animal": "Animal",
  "audit.entity.animal_feed_plan": "Animal feeding plan",
  "audit.entity.step_completion": "Step recorded",
  "audit.entity.report": "Report",
  "audit.entity.money_event": "Money entry",
  "audit.entity.sale": "Sale",
  "audit.entity.mortality": "Death or cull",
  "audit.entity.sync_entry": "Phone entry",
  "audit.entity.sync_batch": "Phone batch",
  "audit.entity.sop_proposal": "Playbook proposal",
  "audit.entity.shed_phone": "Shed phone",
  "audit.entity.feed_item": "Feed item",
  "audit.entity.diagnosis": "Diagnosis",
  "audit.entity.alert": "Alert",
  "audit.entity.sop": "Playbook entry",
  "audit.entity.sop_version": "Playbook version",
  "audit.entity.paper_template": "Agreement template",
  "audit.entity.paper_template_version": "Agreement template version",
  "audit.entity.agreement_offer": "Agreement offered in the app",
  "audit.entity.investment_agreement": "Investment agreement",
  "audit.entity.amendment_offer": "Amendment offered in the app",
  "audit.entity.nomination_offer": "মনোনয়নপত্র offered in the app",
  "audit.entity.venture": "Venture",
  "audit.entity.receivable_payment": "Receivable payment",
  "audit.entity.stated_receivable": "Buyer's receivable",
  "audit.entity.receivable_write_off": "Receivable written off",
  "audit.entity.buying_trip": "Buying outing",
  "audit.entity.selling_trip": "Selling day",
  "audit.entity.venture_movement": "Venture money",
  "audit.entity.wage_draw": "Wages drawn",
  "audit.entity.observation": "Observation",
  "audit.entity.audit_event": "Trail entry",
  "audit.entity.stock_low": "Low stock",
  "audit.entity.scheduler_state": "The day's turn",
  "audit.entity.backup_run": "Backup",
  "audit.entity.lot": "Medicine lot",
  "audit.entity.treatment": "Treatment",
  "audit.entity.request_to_join": "Request to join",
  "audit.entity.application_link": "Application link",
  "audit.entity.data_erasure": "Data erased",
  "audit.entity.investor_application": "Application",
  "audit.entity.pay_in_note": "Pay-in note",
  "audit.entity.password_guess": "Wrong passwords",
  "audit.entity.receivable": "Receivable",
  "audit.entity.missing": "Missing animal",
  "audit.entity.farm_day": "Farm day",
  "audit.entity.intake": "Intake",
  "audit.entity.monthly_sum": "Monthly sum",
  "audit.entity.eid": "Eid-ul-Adha",
  "audit.entity.portal_consent": "Portal consent",
  "audit.entity.investor_access": "Portal access",
  "audit.entity.breed": "Breed",
  "audit.entity.handover": "Cash handover",
  "audit.entity.farm_account": "Farm account",
  "audit.entity.farm_account_check": "Bank check",
  "audit.entity.closed_month": "Closed month",
  "audit.entity.needs_review": "Needs review",
  "audit.entity.excused_dose": "Dose excused",
  "audit.entity.venture_settlement": "Settlement",
  "audit.entity.venture_plan": "Venture plan",
  "audit.entity.internal_sale": "Internal sale",
  "audit.entity.venture_bank_check": "Venture bank check",
  "audit.entity.vet_case": "Vet case",
  "audit.entity.store": "Store",
  "audit.entity.push_subscription": "Notifications",
  "audit.entity.pen": "Pen",
  "audit.entity.cover": "Cover",
  "audit.entity.shed": "Shed",
  "audit.entity.money_category": "Money category",
  "audit.entity.drug_product": "Medicine",
  "audit.entity.dispatch": "Milk dispatch",
  "audit.entity.buyer_statement": "Buyer statement",
  "audit.entity.sop_training": "Training",
  "audit.entity.registration_certificate": "Registration certificate",
  "audit.entity.license": "License",
  "audit.entity.license_certificate": "License certificate",
  "audit.entity.restore_drill": "Restore drill",
  "audit.entity.notifiable_disease": "Notifiable disease",
  "audit.entity.feed_in": "Feed arrival",
  "audit.entity.feed_carriage": "Feed carriage",
  "audit.entity.feed_making": "Feed made on the farm",
  "audit.entity.dls_report": "DLS report",
  "audit.entity.abortion": "Abortion",
  "audit.entity.withdrawal": "Withdrawal",
  "audit.entity.weigh_in": "Weigh-in",
  "audit.entity.vet_fee": "Vet fee",
  "audit.entity.ration": "Ration",
  "audit.entity.prescription": "Prescription",
  "audit.entity.medicine_purchase": "Medicine purchase",
  "audit.entity.repeat_breeder_answer": "Repeat breeder decision",
  "audit.entity.ready_set_aside": "Set aside from sale",
  "audit.entity.investor": "Investor",
  "audit.entity.nomination": "Nomination",
  "audit.entity.bank_rate": "Bank rate",
  "audit.entity.financial_year_change": "Change of financial year",
  "audit.entity.invite": "Invite",
  "audit.entity.farm": "Farm",
  "audit.system": "System",
  "digest.sopRetired":
    "{count, plural, one {# procedure} other {# procedures}} retired",
  "digest.sopRestored":
    "{count, plural, one {# procedure} other {# procedures}} restored",
  "digest.sopProposed":
    "{count, plural, one {# proposal} other {# proposals}} waiting",
  "digest.registrationRenewal": "The registration is due for renewal",
  "digest.licenseRenewal": "A license is due for renewal",
  "digest.restoreDrillOverdue": "The restore drill is overdue",
  "digest.dayNotTurning": "The farm's schedule has stopped",
  "digest.backupOverdue": "The farm is not being copied",
  "digest.serverFailing": "The server is failing",
  "digest.workMissed":
    "{count, plural, one {# piece} other {# pieces}} of work went late while the farm was not turning",
  "push.takenBackTitle": "Taken back",
  "digest.takenBack":
    "{count, plural, one {# mistake taken back} other {# mistakes taken back}}",
  "digest.proposalAnswered":
    "{count, plural, one {# proposal answered} other {# proposals answered}}",
  "push.workMissedTitle": "Work went late while the farm was down",
  "push.workMissedBody":
    "{count, plural, one {# piece} other {# pieces}} of work — see the overdue list",
  "digest.monthlyCopyFailed": "The monthly copy failed",
  "digest.passwordGuessed": "Somebody guessed at {who}'s password",
  "digest.notifiable": "{count} to report",
  "digest.entryRejected":
    "{count, plural, one {# entry} other {# entries}} not taken",
  "push.entryRejectedTitle": "An entry was not taken",
  "push.entryRejectedBody": "Some of what you sent could not be recorded",
  "digest.withdrawalChanged":
    "{count, plural, one {# withdrawal} other {# withdrawals}} changed",
  "digest.receivableOverdue":
    "{count, plural, one {# receivable} other {# receivables}} gone past the day",
  "digest.creditAfterWriteOff":
    "{count, plural, one {# buyer} other {# buyers}} the farm wrote off took credit again",
  "digest.lowStock":
    "{count, plural, one {# feed} other {# feeds}} running low",
  "digest.investorStatementDue":
    "{count, plural, one {# venture owes its investors a statement} other {# ventures owe their investors a statement}}",
  "digest.reimbursementDue":
    "{count, plural, one {# venture owes the farm a month's reimbursement} other {# ventures owe the farm a month's reimbursement}}",
  "digest.moneyAwaiting":
    "{count, plural, one {# Money Event} other {# Money Events}} awaiting your approval",
  "digest.monthlySumMissed":
    "{count, plural, one {# investor} other {# investors}} behind on their monthly sums",
  "push.payInNoteSentTitle": "An investor says they have paid",
  "push.applicationSentTitle": "An application to read",
  "digest.applicationSent":
    "{count, plural, one {# application} other {# applications}} waiting for your answer",
  "push.offerAgreedTitle": "An investor agreed in the app",
  "digest.offerAgreed":
    "{count, plural, one {# agreement} other {# agreements}} agreed in the app to approve",
  "digest.payInNoteSent":
    "{count, plural, one {# pay-in note} other {# pay-in notes}} to check against the bank",
  "digest.lotExpiring":
    "{count, plural, one {# lot} other {# lots}} expiring soon",
  "digest.lotExpired":
    "{count, plural, one {# expired lot} other {# expired lots}} still in the store",
  "digest.medicineLowStock":
    "{count, plural, one {# medicine} other {# medicines}} running low",
  "digest.expiredDoseGiven":
    "{count, plural, one {# dose} other {# doses}} given from expired lots",
  "push.expiredDoseTitle": "Expired medicine given",
  "push.expiredDoseBody": "{tag} was given medicine from an expired lot",
  "digest.joinRequested":
    "{count, plural, one {# request to join a venture} other {# requests to join a venture}} waiting for your answer",
  "push.withdrawalEndingTitle": "A milk withdrawal is ending",
  "push.notifiableDiagnosisTitle": "A disease to report to DLS",
  "push.withdrawalChangedTitle": "A withdrawal has changed",
  "push.withdrawalChangedBody": "{tag} — see the farm app",
  "digest.withdrawalEnding": "{count} coming off withdrawal",
  "digest.overdue": "{count} late",
  "digest.escalated": "{count} escalated",
  "digest.sentBack": "{count} sent back",
  "digest.needsReview": "{count} needing review",
  "digest.sopPublished":
    "{count, plural, one {# new version} other {# new versions}}",
  "push.digestTitle": "Today on the farm",
  "push.overdueTitle": "Work is late",
  "push.dayNotTurningTitle": "The farm's schedule has stopped",
  "push.dayNotTurningBody":
    "Work may not be raised and notices may not go. Open the app to see.",
  "push.backupOverdueTitle": "The farm is not being copied",
  "push.backupOverdueBody":
    "No copy has succeeded in over a day and a half. Open Backups to see why.",
  "push.serverFailingTitle": "The server is failing",
  "push.serverFailingBody":
    "It has dropped calls for the last hour; the phones are keeping their work. Open Backups to see.",
  "push.monthlyCopyFailedTitle": "The monthly copy failed",
  "push.monthlyCopyFailedBody":
    "The copy kept for years did not succeed. Open Backups to see why.",
  "push.passwordGuessedTitle": "Somebody is guessing a password",
  "push.passwordGuessedBody":
    "Many wrong passwords for {who}. The account is slowed to one try a minute.",
  "push.escalatedTitle": "Still not done",
  "push.sentBackTitle": "Sent back to you",
  "push.enable": "Tell me on this device",
  "push.enabled": "This device will be told",
  "push.blocked": "This device has notifications turned off",
  "push.unavailable": "This device cannot be told",
  "push.stop": "Stop telling this device",
  "push.title": "Being told",
  "push.why":
    "Late work and escalations reach you here, even when the app is closed.",
  "push.notTold": "This device is not told",
  "audit.entity.eid_announcement": "Eid day announced",
  "returns.col.costBack": "Cost → back",
  "returns.col.share": "On every {currencySign}100",
  "returns.col.what": "Season or venture",
  "returns.col.head": "Head",
  "returns.col.result": "Result",
  "returns.subtitle":
    "What the money in the farm's cattle made, against what went in and how long it was out. Yours alone.",
  "returns.chartTitle": "A year's rate, finished seasons and ventures",
  "returns.chartHint":
    "What every {currencySign}100 made, scaled simply to a year, for each season and venture whose last animal has gone and whose money was out long enough, the oldest first.",
  "returns.finishedTitle": "Finished",
  "returns.finishedHint":
    "Each season of the farm's own cattle and each venture whose last animal has gone — settled, or its settlement still to come — worked as a settlement is: what the animals fetched, less what they cost to take on and everything charged to them, the ones that died among them.",
  "returns.nothingFinished":
    "Nothing has finished yet. A season is finished when its last animal has gone.",
  "returns.season": "Season",
  "returns.venture": "Venture",
  "returns.eidSeason": "Eid-ul-Adha {year}",
  "returns.windowSeason": "{start} – {end}",
  "returns.head": "{count, plural, one {# head} other {# head}}",
  "returns.died": "{count, plural, one {# died} other {# died}}",
  "returns.lostHead": "{count, plural, one {# lost} other {# lost}}",
  "returns.made": "made {amount}",
  "returns.lost": "lost {amount}",
  "returns.onCostGain": "{amount} made on every {currencySign}100 spent",
  "returns.onCostLoss": "{amount} lost on every {currencySign}100 spent",
  "returns.onCapitalGain":
    "{amount} made on every {currencySign}100 of capital",
  "returns.onCapitalLoss":
    "{amount} lost on every {currencySign}100 of capital",
  "returns.days":
    "each {currencyOne} out {days, plural, one {# day} other {# days}} on average",
  "returns.perYearGain":
    "{rate} a year on every {currencySign}100, as the share scaled",
  "returns.perYearLoss":
    "{rate} lost a year on every {currencySign}100, as the share scaled",
  "returns.underFloor":
    "fewer than {floor, plural, one {# day} other {# days}} — no rate a year",
  "returns.working": "How it was worked",
  "returns.workingText":
    "Cost {cost}, back {back}. Each {currencyOne} is counted from the day it was spent to the day its animal left: {days, plural, one {# day} other {# days}} on average.",
  "returns.workingYear":
    "{share} × 365 ÷ {days} = {rate}, simple, never compounded.",
  "returns.capitalTitle": "On the investors' capital",
  "returns.capitalHint":
    "Their share of the profit over all their capital, from the day it reached the venture account to the day it went back, the days it waited among them.",
  "returns.farmsShare": "The farm's share, for its work: {amount}",
  "returns.settlementToCome": "Settlement to come",
  "returns.settlementToComeHint":
    "Its last animal has gone, so this is its result, worked as its settlement will be. The investors' return on their capital, and the farm's share, come once the settlement is paid out.",
  "returns.sinceSettlementLess":
    "Less than at its settlement by {amount} — a cost or a correction that came after it. See its settlement adjustments.",
  "returns.sinceSettlementMore":
    "More than at its settlement by {amount} — a correction that came after it. See its settlement adjustments.",
  "returns.openVenture": "Open the venture",
  "returns.tab.fattening": "Fattening",
  "returns.tab.prices": "Prices",
  "returns.bankLine": "The bank's rate a year: {rate} — {note}",
  "returns.bankMark":
    "Marked: the bank's rate on the day that money first went in",
  "returns.bankTitle": "The bank rate",
  "returns.bankHint":
    "A bank's rate a year, before its tax, as the bank quotes it: set beside each finished rate a year, as it stood on the day that money first went in. Yours alone, and never shown to an investor.",
  "returns.bankNone":
    "No rate typed yet. Until you type one, nothing is set beside the returns.",
  "returns.bankFrom": "From {day}",
  "returns.bankInForce": "In force",
  "returns.bankSet": "Type a rate",
  "returns.bankAtMost": "No more than {most}",
  "returns.bankPerYear": "Rate a year, on every {currencySign}100",
  "returns.bankNote": "What it is",
  "returns.bankNoteHint":
    "The bank, the account, and provisional or final — e.g. IBBL 12-month mudaraba, final 2025",
  "returns.bankFromDay": "Holds from",
  "returns.bankFromDayHint":
    "Today, or an earlier day to set last year's rate beside last year's season. A rate put right is typed again from the same day.",
  "returns.bankSaved": "Rate saved",
  "returns.stillGoingTitle": "Still going",
  "returns.stillGoingHint":
    "At today's price: what the animals gone brought back, and those standing valued as their prices a kilo value them — an estimate, never a result, and never put a year.",
  "returns.todayRangeGain":
    "At today's price, {low} to {high} made on every {currencySign}100 spent",
  "returns.todayRangeLoss":
    "At today's price, {least} to {most} lost on every {currencySign}100 spent",
  "returns.todayRangeMixed":
    "At today's price, from {loss} lost to {gain} made on every {currencySign}100 spent",
  "returns.estimate": "An estimate, not a result",
  "returns.goneMade": "Gone: made {amount}",
  "returns.goneLost": "Gone: lost {amount}",
  "returns.standingWorth":
    "Standing: {cost} spent on them, worth {low} to {high} today",
  "returns.daysSoFar":
    "{days, plural, one {# day} other {# days}} so far · a year's rate once the last has gone",
  "returns.gapsTitle":
    "{count, plural, one {# animal left out} other {# animals left out}}, not valued today",
  "returns.gap.no_price": "No price a kilo set",
  "returns.gap.no_weight": "Never weighed",
  "returns.fix.no_price": "Set the price",
  "returns.fix.no_weight": "Open her page",
  "returns.missingTitle":
    "{count, plural, one {# animal is} other {# animals are}} left out of the figures below, with nothing to value them at today",
  "returns.missingHint":
    "Each is left out whole, what she cost and what she is worth, so the want of a price never reads as a loss.",
  "returns.panelTitle": "What it returns",
  "returns.panelHint":
    "Worked as its settlement is: what its cattle fetched against what they cost to take on and everything charged to them.",
  "returns.seeAll": "All seasons and ventures",
  "returns.gap.not_priced": "Crossed from dairy, not priced yet",
  "returns.fix.not_priced": "Enter the price",
  "returns.crossingsTitle": "Crossings from dairy",
  "returns.crossingsHint":
    "An animal walked across from dairy joins her season at her weight that day times a rate a kilo you set. Until you do, she is named and counted nowhere, and her season is not a result. A price may be put right by pricing her again while she is on the farm.",
  "returns.crossingsNone": "No crossing waits on a price.",
  "returns.crossingLine": "{tag}, crossed {day}",
  "returns.crossingWeighed": "weighed {kg} kg by that day",
  "returns.crossingUnweighed": "not weighed yet — weigh her first",
  "returns.priceIt": "Price her",
  "returns.priceAgain": "Price again",
  "returns.crossingPriced": "priced {price}, {rate} a kilo",
  "returns.priceTitle": "Price the crossing",
  "returns.rate": "Rate a kilo",
  "returns.rateNote": "Where the rate came from",
  "returns.priceWorks": "{kg} kg × {rate} = {price}",
  "returns.priceSaved": "Price saved",
  "returns.openBy": "Open it out by",
  "returns.by.livestockMarket": "Livestock market",
  "returns.by.trader": "Trader",
  "returns.by.breed": "Breed",
  "returns.by.band": "Buying weight",
  "returns.by.animal": "Each animal",
  "returns.none.livestockMarket": "Farm gate",
  "returns.none.trader": "No trader written",
  "returns.none.breed": "No breed written",
  "returns.none.band": "In no weight band",
  "returns.joined.crossed": "Crossed from dairy",
  "returns.joined.bought_from_venture": "Bought from a venture",
  "returns.left.sold": "sold",
  "returns.came.intake": "bought in",
  "returns.came.crossed": "crossed from dairy",
  "returns.came.bought_from_venture": "bought from a venture",
  "returns.cameLeft": "{came}, {left}",
  "returns.breakdownFailed": "This could not be opened out just now.",
  "returns.left.culled": "culled",
  "returns.left.died": "died",
  "returns.left.lost": "written off as lost",
  "returns.left.sold_to_venture": "sold to a venture",
  "returns.costBack": "{cost} → {back}",
  "returns.breakdownNone": "Nothing to show this way.",
  "returns.acrossTitle": "Across every season",
  "returns.acrossHint":
    "Every finished season read together: which livestock market, trader, breed or buying weight has returned best over the years. The farm's own seasons only — a venture is worked in its settlement.",
  "returns.acrossNote":
    "Each line pools its animals from every finished season, the dead in, and says how many seasons it drew from. A share only, never a rate a year. A line seen in one season is a small one: judge it by its head.",
  "returns.seasonsCount": "{count, plural, one {# season} other {# seasons}}",
  "returns.breakdownNote":
    "Each line is the season's own sum for its animals, the dead in. A share only: a rate a year on a few animals leads the eye astray.",
  "returns.tab.dairy": "Dairy",
  "returns.gap.no_entry_price":
    "Bought, or here before the books — not priced yet",
  "returns.gap.no_head_price": "No head price set for their kind",
  "returns.gap.no_milk_price":
    "Milk in a month before any dispatch had a price",
  "returns.fix.no_entry_price": "Enter the price",
  "returns.fix.no_head_price": "Set the head price",
  "returns.fix.no_milk_price": "Record a dispatch",
  "returns.herdNowTitle": "The herd now",
  "returns.herdNowHint":
    "Every dairy animal still here at her kind's head price, low and high, with her milk so far — an estimate, never put a year.",
  "returns.herdNowHead":
    "{count, plural, one {# dairy animal here} other {# dairy animals here}}",
  "returns.goneTitle": "Gone from the herd",
  "returns.goneHint":
    "Each dairy animal's whole stay: from her birth here at nothing or from the price you entered, her milk at each month's dispatch price, and what she went for. Her calves are their own, shown beneath her.",
  "returns.dairyNone": "No dairy animal has gone yet.",
  "returns.left.crossed": "crossed to fattening",
  "returns.leftOn": "{how} on {day}",
  "returns.cameBorn": "Bred here, counted from her birth at nothing",
  "returns.camePriced": "Counted from your price, from {day}",
  "returns.cameUnpriced": "Not priced yet",
  "returns.dairyCost": "Cost {amount}",
  "returns.dairyMilk":
    "Milk to Bulk: {liters, plural, one {# liter} other {# liters}}, {amount}",
  "returns.dairyEnd": "Went for {amount}",
  "returns.milkEarlier":
    "{months}: no dispatch that month, so her milk went at the latest earlier month's price",
  "returns.calvesTitle": "Her calves",
  "returns.headPricesTitle": "Head prices",
  "returns.headPricesHint":
    "What a dairy animal still here counts at, low and high, by what she is: a cow is sold by the head, not the kilo.",
  "returns.headPriceNone": "Not set",
  "returns.headPriceRange": "{low} to {high}",
  "returns.setHeadPrice": "Set",
  "returns.headPriceTitle": "Head price: {kind}",
  "returns.low": "Low",
  "returns.high": "High",
  "returns.headPriceSaved": "Head price saved",
  "returns.toPriceTitle": "Dairy animals to price",
  "returns.toPriceHint":
    "A dairy animal bought, or here before the farm kept its books, is counted from a price you enter, with where it came from. One bred here needs none.",
  "returns.toPriceNone": "Every dairy animal that needs a price has one.",
  "returns.toPriceLine": "{tag} · {state} · on the books from {day}",
  "returns.entryPriceTitle": "Price {tag}",
  "returns.entryPrice": "Her price",
  "returns.asOf": "Counted from",
  "returns.entryPriceNote": "Where the price came from",
  "returns.entryPriceSaved": "Price saved",
  "returns.entryPriceAgain": "Put her price right",
  "returns.dairyPanelTitle": "What she has returned",
  "returns.soFar": "Return so far",
  "returns.noFigure": "No figure yet",
  "returns.worthToday": "worth {low} to {high} today",
  "returns.herdMilk": "Milk to Bulk so far: {amount}, already back",
  "audit.entity.fattening_joining": "Joining a season",
  "audit.entity.dairy_entry_price": "Dairy animal's price",
  "audit.entity.head_price": "Head price",
  "returns.switch.title": "Return on capital for investors",
  "returns.switch.show": "Show their Return on capital",
  "returns.switch.hide": "Hide their Return on capital",
  "returns.switch.shownHint":
    "Investors in a settled venture see what every {currencySign}100 of their capital made, over its days, under their payout — in the portal and on their settlement statement. Never a rate a year.",
  "returns.switch.hiddenHint":
    "Hidden until the lawyer and the Shariah scholar have seen how it is worded. You can read it in the Portal Preview meanwhile.",
  "returns.switch.confirmTitle": "Show investors their Return on capital?",
  "returns.switch.confirmWhy":
    "Only once the lawyer and the Shariah scholar have seen the wording: what every {currencySign}100 of their capital made over the venture's days, under their payout. Never a rate a year, never across ventures, never beside an offer.",
  "returns.switch.shownDone": "Investors now see their Return on capital",
  "returns.switch.hiddenDone": "Return on capital is hidden from investors",
  "portal.onCapitalGain":
    "{amount} made on every {currencySign}100 of your capital, over {days, plural, one {# day} other {# days}}",
  "portal.onCapitalLoss":
    "{amount} lost on every {currencySign}100 of your capital, over {days, plural, one {# day} other {# days}}",
  "returns.leftOut":
    "Wages, sheds, equipment, dung and what the money would have earned elsewhere are not in these figures, so they read higher than a published study's on the same animals.",
  "years.pageWhy":
    "The year the farm's books are kept by, as its accountant closes them. The monthly report and the money page read their years from here. When the law moves the year, record the change: years that have ended keep their length.",
  "years.oddLength":
    "{name} ({months, plural, one {# month} other {# months}})",
  "years.firstStarts":
    "Before any change, the farm's years began in {month}, as its server was set up.",
  "years.yearsTitle": "The years",
  "years.yearsHint":
    "Last year, this year and the years ahead. A year that is not twelve months is a transition year, and its figures are not comparable with a full year's.",
  "years.col.year": "Year",
  "years.col.runs": "Runs",
  "years.col.months": "Months",
  "years.runs": "{from} to {to}",
  "years.lastYear": "Last year",
  "years.thisYear": "This year",
  "years.transition": "Transition year",
  "years.changesTitle": "Changes",
  "years.changesHint":
    "Each change of the farm's year, with why. Only the latest can be withdrawn, and only while the years it changes have not ended.",
  "years.noChanges":
    "No change recorded. The farm's years run as its server was set up.",
  "years.changeSaid":
    "{name}: {from} to {to}, then the next year begins in {newFrom}.",
  "years.recordedBy": "Recorded by {name}, {date}",
  "years.withdrawnBy": "Withdrawn by {name}, {date}: {reason}",
  "years.inForce": "In force",
  "years.withdrawnBadge": "Withdrawn",
  "years.record": "Record a change",
  "years.recordWhy":
    "For when the law moves the farm's year. The year you pick runs short or long, up to the month the new years begin.",
  "years.changingFrom": "The year that changes",
  "years.newFrom": "The next year begins in",
  "years.reason": "Why",
  "years.reasonHint":
    "The law or notice the farm's books follow. An accountant must say why a year is not twelve months.",
  "years.preview": "{name} will run from {from} to {to}.",
  "years.save": "Record the change",
  "years.recorded": "Change recorded",
  "years.withdraw": "Withdraw",
  "years.withdrawTitle": "Withdraw this change?",
  "years.withdrawWhy":
    "The years from it will run as they did before it. Say why it is withdrawn.",
  "years.withdrawn": "Change withdrawn",
  "years.refused.notAYear":
    "Pick a year that begins under the years in force, after the last change.",
  "years.refused.changesNothing":
    "The next year begins in the same month of the year, so nothing would change.",
  "years.refused.tooLong":
    "The changing year must run from one month to under two years.",
  "years.refused.endedYear":
    "That would change a year that has ended. Years that have ended keep their length.",
  "years.refused.notTheLast": "Only the latest change can be withdrawn.",
  "templates.signingClause":
    "The signing clause: without it, a consent signed on this wording lets nobody agree in the portal",
  "templates.pageTitle": "Agreement templates",
  "templates.open": "Open the Agreement templates",
  "templates.pageHint":
    "The wording of the papers an Investor signs. Each starts as OpenFarm's standard wording for your lawyer to read; changing it publishes a new version, and every paper already signed keeps the wording it was signed in.",
  "templates.none": "No templates yet",
  "templates.kind.investment_agreement": "Investment Agreement",
  "templates.kind.master_agreement": "Master Agreement",
  "templates.kind.venture_schedule": "Venture Schedule",
  "templates.kind.agreement_amendment": "Amendment",
  "templates.kind.portal_consent": "Portal Consent",
  "templates.kind.privacy_notice": "Privacy notice «আপনার তথ্য»",
  "templates.kind.nomination": "মনোনয়নপত্র (Nomination)",
  "templates.kindHint.portal_consent":
    "Signed on paper in front of the Owner before any portal code is given: showing an Investor their record online, keeping it abroad, and holding their NID, bank and nominee details for it.",
  "templates.kindHint.privacy_notice":
    "What the farm keeps about an Investor, why, where, for how long, and how to ask. Handed over at signing, on the back of the Welcome Letter, and a page of the portal.",
  "templates.kindHint.nomination":
    "Signed in front of the Owner to change an Investor's Nominees: every Nominee in full, with the share each collects for the heirs and a minor's Receiver. The latest governs all their Agreements.",
  "templates.keepers.title": "Who keeps the farm's records",
  "templates.keepers.hint":
    "The privacy notice names them. Write them in once they are chosen; until then the notice says what is missing.",
  "templates.keepers.dataHost": "Who runs the server",
  "templates.keepers.backupStore": "Who keeps the nightly backup",
  "templates.keepers.backupCountry": "The country the backup is kept in",
  "templates.keepers.save": "Save",
  "templates.keepers.saved": "Saved",
  "templates.missing":
    "This paper still needs: {facts}. Write them down before it is handed to anybody.",
  "templates.kindHint.investment_agreement":
    "One stamped agreement for each Investor in each Venture. Printed from the Venture when an Investor signs.",
  "templates.kindHint.master_agreement":
    "One stamped agreement per Investor, setting the terms every Venture they join shares.",
  "templates.kindHint.venture_schedule":
    "A short schedule for each Venture an Investor joins under their Master Agreement: Units, capital, split and window.",
  "templates.kindHint.agreement_amendment":
    "One paper moving a Venture's split or target window, signed by every Investor in it. Printed from the Venture's amend sheet.",
  "templates.notInUse":
    "Not in use: every Venture is signed with its own Investment Agreement",
  "templates.versionOn": "Version {number} · {day}",
  "templates.approvedBy": "Approved by {lawyer} on {day}",
  "templates.notApproved": "Not yet approved by a lawyer",
  "templates.approvedLine":
    "Wording version {number}, approved by {lawyer} on {day}. This note is not printed.",
  "templates.notApprovedLine":
    "Wording version {number} has not been approved by a lawyer yet. Have it checked before anyone signs. This note is not printed.",
  "templates.read": "Read",
  "templates.change": "Change the wording",
  "templates.recordApproval": "Record a lawyer's approval",
  "templates.recordApprovalHint":
    "Write down who approved version {number} of the {kind}, and the day they did. It is kept on that version for good.",
  "templates.lawyer": "Lawyer",
  "templates.approvedOn": "Approved on",
  "templates.approvalRecorded": "Approval recorded",
  "templates.earlier":
    "{count, plural, one {# earlier version} other {# earlier versions}}",
  "templates.preview": "Preview",
  "templates.previewHint":
    "The farm's own details are filled in; every other fact is named in square brackets where it will go.",
  "templates.published": "Published version {number}",
  "templates.editorHint":
    "Publishing makes this the wording papers are printed and signed in from now. Papers already signed keep theirs.",
  "templates.startFromStandard": "Start from the standard wording",
  "templates.opening": "Title and opening",
  "templates.openingHint":
    "What the paper is called, and the lines before its first part.",
  "templates.titleField": "Title",
  "templates.preamble": "Opening",
  "templates.english": "English (optional)",
  "templates.fields": "Facts this paper can say",
  "templates.fieldsHint":
    "Tap one to copy it, then paste it where the fact goes. The farm fills it in when the paper is printed.",
  "templates.fieldCopied": "Copied {field}. Paste it where the fact goes.",
  "templates.fieldNotCopied":
    "Could not copy. Type {field} where the fact goes.",
  "templates.part.parties": "The parties",
  "templates.part.facts": "Facts",
  "templates.part.clauses": "Clauses",
  "templates.part.stamp": "Stamp or e-challan",
  "templates.part.signatures": "Signatures",
  "templates.partHint.parties":
    "What the two parties are called. Who they are is written from what the farm holds.",
  "templates.partHint.facts": "The paper's facts, one line each.",
  "templates.partHint.clauses":
    "Numbered terms, each in Bangla with the English beside it.",
  "templates.partHint.stamp":
    "A box for the stamp paper's serial or the e-challan's number, its value and its date.",
  "templates.partHint.signatures":
    "Where both parties sign, and their witnesses.",
  "templates.partNumber": "Part {number} · {part}",
  "templates.partAt": "Part {number}",
  "templates.heading": "Heading",
  "templates.firstParty": "The Farm's side",
  "templates.secondParty": "The Investor's side",
  "templates.partiesHint":
    "The part before a dash is how each side signs, as in First party — Mudarib.",
  "templates.factLabel": "What it is",
  "templates.only.by_the_month": "printed only on a Venture paid by the month",
  "templates.only.farm_capital":
    "printed only where the Farm holds Units with its own money",
  "templates.only.a_person": "printed only for an investor who is a person",
  "templates.only.an_organization": "printed only for an organization",
  "templates.factValue": "What it says (Bangla, facts in braces)",
  "templates.lineNumber": "Line {number}",
  "templates.addLine": "Add a line",
  "templates.withNote": "A note under the facts",
  "templates.note": "Note",
  "templates.noteHint": "Why this version, in your own words. Kept with it.",
  "templates.clauseNumber": "Clause {number}",
  "templates.nomineeLines": "Lines under the nominee",
  "templates.nomineeLinesHint":
    "Printed under each Investor who has Nominees, right after the table of them. A line that does not fit everybody is printed every time, and struck through by hand where it does not apply.",
  "templates.receiverLine": "Line for a minor's Receiver",
  "templates.receiverLineHint":
    "Printed once under an Investor for each Nominee under eighteen, and only for them, for the Receiver to sign. It may name {fields}.",
  "templates.noNomineeLine": "Line when there is no Nominee",
  "templates.noNomineeLineHint":
    "Printed under an Investor who names nobody, in place of the table and the lines. Leave both empty to print nothing.",
  "templates.addClause": "Add a clause",
  "templates.stampHint":
    "The stamp box's blanks are the farm's own and are the same on every paper.",
  "templates.witnesses": "Witnesses",
  "templates.signaturesHint":
    "Who signs is written from the parties. Each witness writes a name and signs.",
  "templates.moveUp": "Move {what} up",
  "templates.moveDown": "Move {what} down",
  "templates.remove": "Remove {what}",
  "templates.addPart": "Add a part",
  "templates.add": "Add",
  "templates.publish": "Publish",
  "templates.cannotPublish": "This wording cannot be published yet",
  "templates.refused.alreadyReviewed":
    "A lawyer's approval is already written on this version.",
  "templates.refused.reviewedInTheFuture":
    "A lawyer cannot have approved it on a day still to come.",
  "templates.problem.titleMissing": "The title needs its Bangla.",
  "templates.problem.textMissing":
    "{where}: something is left empty in Bangla.",
  "templates.problem.unknownField":
    "{where}: {field} is not a fact this paper has.",
  "templates.problem.noClauses": "{where} has no clauses.",
  "templates.problem.partTwice": "{where}: the paper already has {part}.",
  "templates.problem.partMissing": "The paper needs {part}.",
  "templates.problem.partNotHere": "{where}: this kind of paper has no {part}.",
  "templates.problem.witnesses": "{where}: witnesses are from none to four.",
  "push.animalMissingTitle": "Animal not found",
  "push.animalMissingBody":
    "{tag} was not found in {pen}. Walk the farm, and mark {tag} found when you find it.",
  "digest.animalMissing":
    "{count, plural, one {# animal} other {# animals}} not found on the round",
  "digest.medicineShort":
    "{count, plural, one {# medicine count} other {# medicine counts}} came up short",
  "digest.stillHereAfterEid":
    "{count, plural, one {# Eid has} other {# Eids have}} animals still here after Qurbani",
  "digest.soldUnderCost":
    "{count, plural, one {# animal was} other {# animals were}} sold under her cost or the market",
  "digest.enteredTwice":
    "{count, plural, one {# entry was} other {# entries were}} entered a second time on purpose",
  "digest.cashShort":
    "{count, plural, one {# cash count} other {# cash counts}} came up short",
  "digest.arrivalWeightShort":
    "{count, plural, one {# bought animal} other {# bought animals}} weighed under what {count, plural, one {it was} other {they were}} bought at",
  "digest.largeShrink":
    "{count, plural, one {# animal} other {# animals}} lost more weight than allowed on the way to sale",
  "push.mortalityRecordedTitle": "An animal has gone",
  "digest.mortalityRecorded":
    "{count, plural, one {# animal} other {# animals}} died or {count, plural, one {was} other {were}} culled",
  "digest.mortalityUndiagnosed":
    "{count, plural, one {# animal} other {# animals}} died or {count, plural, one {was} other {were}} culled with no diagnosis",
  "digest.storeShortfall":
    "{count, plural, one {# store count} other {# store counts}} came up short",
  "push.unwellUrgentTitle": "An animal needs seeing to now",
  "digest.unwellUrgent":
    "{count, plural, one {# animal} other {# animals}} seen unwell with something that could not wait",
  "push.penSoresSeenTitle": "Sores in one pen",
  "push.penSoresSeenBody":
    "{animals, plural, one {# animal} other {# animals}} in {pen} with sores on the mouth or feet. Ring the vet, and keep the pen apart.",
  "digest.penSoresSeen":
    "{count, plural, one {# pen} other {# pens}} with several animals seen with sores",
  "digest.milkUnaccounted": "Milk not accounted for this week",
  "digest.settingsChanged":
    "{count, plural, one {# change} other {# changes}} to the farm's settings",
  "digest.feedPriceJump":
    "{count, plural, one {# feed} other {# feeds}} bought dearer than last time",
  "push.doseNotPrescribedTitle": "A dose without a prescription",
  "push.doseNotPrescribedBody":
    "{tag}: {product}, {advice}. Check her withdrawal days.",
  "digest.doseNotPrescribed":
    "{count, plural, one {# dose was} other {# doses were}} given without a prescription",
  "push.headCountDiffersTitle": "Head count does not match",
  "push.headCountDiffersBody":
    "{pen}: {counted} counted, {expected} on the register. Walk the pen and count again.",
  "digest.headCountDiffers":
    "{count, plural, one {# pen's count} other {# pens' counts}} did not match the register",
  "portal.documents.statements": "Letters and statements",
  "portal.documents.agreements": "Signed agreements and amendments",
  "portal.documents.nominations": "Nomination history",
  "portal.documents.agreement": "Investment agreement",
  "portal.documents.amendment": "Agreement amendment",
  "portal.documents.nomination": "Nomination paper",
  "portal.documents.current": "Current",
  "portal.documents.previous": "Previous",
  "portal.documents.signedOn": "Signed on {day}",
  "portal.documents.recordedOn": "Recorded on {day}",
  "portal.documents.inApp": "Agreed in the app",
  "portal.documents.photo": "Photo of the signed paper",
  "portal.documents.inAgreement":
    "These nominees were named in the agreement. Open it to see the signed record.",
  "portal.documents.carriedOver":
    "Carried over from an earlier record; no signed nomination paper is on file.",
  "portal.documents.missing":
    "No saved copy is on file. Ask the farm to keep a photo of the signed paper.",
  "portal.documents.changed":
    "This saved document could not be verified. Please contact the farm.",
  "portal.documents.printPdf": "Print / save PDF",
  "portal.documents.pdfHint":
    "To keep a PDF, choose Save as PDF in the print dialog.",
  "portal.documents.originalInApp":
    "The exact document you agreed to in the app, kept with your agreement and the farm’s approval.",
  "portal.documents.agreedAt": "You agreed: {at}",
  "portal.documents.approvedAt": "Farm approved: {at}",
  "portal.documents.emptyAgreements": "No agreements on file yet",
  "portal.documents.emptyNominations": "No nomination on file yet",
  "portal.documents.emptyHint":
    "Once recorded by the farm, your documents will appear here.",
  "payments.title": "Payment allocation",
  "payments.hint":
    "Confirmed bank receipts cover your Cattle Part first, then Monthly Sums oldest first. The original schedule stays the same.",
  "payments.cattle": "Cattle Part",
  "payments.monthly": "Monthly sums",
  "payments.monthlyTotal": "Total paid towards monthly sums",
  "payments.includesPaidEarly":
    "Includes {amount} paid early for months to come",
  "payments.balance": "Still to pay on this Agreement",
  "payments.paid": "Paid",
  "payments.left": "Remaining",
  "payments.schedule": "Original payment schedule",
  "payments.preview": "This receipt will cover",
  "payments.previewHint":
    "Verify the bank receipt before recording. Money after this agreement’s cattle part stays in the running budget; it never covers someone else’s unpaid cattle part.",
  "portal.pay.early":
    "You may pay early, up to {amount} remaining on this Agreement. Record the actual bank transfer date and reference.",
  "portal.pay.ahead":
    "You may pay ahead of the schedule, up to what is still to pay on this Agreement.",
  "portal.pay.aheadTell":
    "Then tell the farm the transfer’s date and reference below.",
  "portal.pay.cattleDeadline":
    "Your Cattle Part must be received before buying starts. Decision date:",
  "payments.dueOn": "Due on",
  /** The Owner's breakdown of one Investor's payments on a Venture paid by the month. */
  "payments.amount": "Amount",
  "payments.standing": "Standing",
  "payments.beforeBuying": "Before buying starts",
  "payments.stillToCome": "{amount} still to come",
  "payments.allIn": "All in",
  "payments.cattleStillToCome": "Cattle parts still to come",
  "payments.balanceAll": "Still to pay on every agreement",
  "payments.dueNow": "Owed now",
  "payments.ofWhichMissed": "{amount} of it missed",
  "payments.next": "Next sum",
  "payments.noneNext": "None left",
  "payments.state.paid": "Paid",
  "payments.state.paid_early": "Paid early",
  "payments.state.coming": "Coming",
  "payments.state.due": "Due",
  "payments.state.late": "Late",
  "payments.state.missed": "Missed",
} as const;
