-- More sent on an outing whose Float is still out (ADR 0039): a Venture Movement `float_more`.
ALTER TABLE "venture_movement" DROP CONSTRAINT "venture_movement_kind_known";--> statement-breakpoint
ALTER TABLE "venture_movement" ADD CONSTRAINT "venture_movement_kind_known" CHECK ("kind" IN ('capital_in', 'refund', 'float_out', 'float_back', 'float_more', 'internal_buy', 'internal_sell', 'sale_in', 'payout', 'advance_repaid', 'farm_share', 'farm_loss_in', 'reimbursement', 'advance', 'intake_out', 'made_good'));
