import type { ReactNode } from "react";
import { useState } from "react";

import { AdvanceSheet } from "@/components/ventures/advance-sheet";
import { AmendSheet } from "@/components/ventures/amend-sheet";
import { BankCheckSheet } from "@/components/ventures/bank-check-sheet";
import { BuyWhatIsLeftSheet } from "@/components/ventures/buy-what-is-left-sheet";
import { BuyingDoneSheet } from "@/components/ventures/buying-done-sheet";
import { CallOffSheet } from "@/components/ventures/call-off-sheet";
import { ChangeTermsSheet } from "@/components/ventures/change-terms-sheet";
import { CountFloatSheet } from "@/components/ventures/count-float-sheet";
import { DrawFloatSheet } from "@/components/ventures/draw-float-sheet";
import { EarlierKeepSheet } from "@/components/ventures/earlier-keep-sheet";
import {
  PrepaymentBackSheet,
  PrepaymentSheet,
} from "@/components/ventures/prepayment-sheet";
import { ReimburseSheet } from "@/components/ventures/reimburse-sheet";
import { SettlementSheet } from "@/components/ventures/settlement-sheet";
import { SignAgreementSheet } from "@/components/ventures/sign-agreement-sheet";
import { StartBuyingSheet } from "@/components/ventures/start-buying-sheet";
import { TakeCapitalSheet } from "@/components/ventures/take-capital-sheet";
import type { VentureActs } from "@/components/ventures/venture-card";
import type { Venture } from "@/lib/ventures";

/**
 * The acts that open a sheet about one Venture, which is every one of them. Taken from `VentureActs` rather than listed
 * again, so a new act is a compiler error here until it is given a sheet.
 */
type ActOnOneVenture = keyof VentureActs;

/**
 * Everything that can be done to one Venture, and the sheets it is done in — one of them, the list and a
 * Venture's own page both, so a button on either opens the same sheet with the same rules.
 *
 * One slot for what is staged, because one sheet is open at a time: fifteen separate slots could each hold a
 * Venture at once, and neither page has a meaning for two — nor for a sheet holding last week's Venture behind
 * the one on show, which is what a slot nobody cleared amounted to.
 *
 * Capital is the one act that may be staged on one Investor's paper as well as the Venture: taken from his row.
 */
export const useVentureActs = (): { acts: VentureActs; sheets: ReactNode } => {
  const [staged, setStaged] = useState<{
    act: ActOnOneVenture;
    venture: Venture;
    agreementId?: string;
    month?: string;
  } | null>(null);
  const opens = (act: ActOnOneVenture) => (venture: Venture) =>
    setStaged({ act, venture });
  const acts: VentureActs = {
    sign: opens("sign"),
    takeCapital: (venture, agreementId) =>
      setStaged({ act: "takeCapital", venture, agreementId }),
    callOff: opens("callOff"),
    drawFloat: opens("drawFloat"),
    countFloat: opens("countFloat"),
    reimburse: (venture, month) =>
      setStaged({ act: "reimburse", venture, month }),
    buyWhatIsLeft: opens("buyWhatIsLeft"),
    settle: opens("settle"),
    advance: opens("advance"),
    prepay: opens("prepay"),
    prepayBack: opens("prepayBack"),
    earlierKeep: opens("earlierKeep"),
    checkTheBank: opens("checkTheBank"),
    amend: opens("amend"),
    changeTerms: opens("changeTerms"),
    // Nothing undoes either, so each is asked about first, with what it closes.
    startBuying: opens("startBuying"),
    startFattening: opens("startFattening"),
  };
  /** The Venture a sheet is showing, which is a Venture only while that sheet is the one on show. */
  const stagedOn = (act: ActOnOneVenture): Venture | null =>
    staged?.act === act ? staged.venture : null;
  /** Closing is the sheets' only say over what is staged; opening is the buttons'. */
  const closes = (wanted: boolean) => {
    if (!wanted) {
      setStaged(null);
    }
  };
  /** Everything a sheet about one Venture is given. */
  const staging = (act: ActOnOneVenture) => ({
    onOpenChange: closes,
    open: staged?.act === act,
    venture: stagedOn(act),
  });
  const sheets = (
    <>
      <TakeCapitalSheet
        {...staging("takeCapital")}
        agreementId={
          staged?.act === "takeCapital" ? (staged.agreementId ?? null) : null
        }
      />
      <BankCheckSheet {...staging("checkTheBank")} />
      <AdvanceSheet {...staging("advance")} />
      <PrepaymentSheet {...staging("prepay")} />
      <PrepaymentBackSheet {...staging("prepayBack")} />
      <EarlierKeepSheet {...staging("earlierKeep")} />
      <ReimburseSheet
        {...staging("reimburse")}
        onMonth={staged?.act === "reimburse" ? staged.month : undefined}
      />
      <SettlementSheet {...staging("settle")} />
      <BuyWhatIsLeftSheet {...staging("buyWhatIsLeft")} />
      <CountFloatSheet {...staging("countFloat")} />
      <DrawFloatSheet {...staging("drawFloat")} />
      <CallOffSheet {...staging("callOff")} />
      <AmendSheet {...staging("amend")} />
      <ChangeTermsSheet {...staging("changeTerms")} />
      <SignAgreementSheet {...staging("sign")} />
      <StartBuyingSheet {...staging("startBuying")} />
      <BuyingDoneSheet {...staging("startFattening")} />
    </>
  );
  return { acts, sheets };
};
