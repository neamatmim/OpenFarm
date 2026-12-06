-- A phone may hold a Pen's day of feed and one of its milkings, written without the Playbook with no signal, and send them behind (direct_feeding, direct_milking).
ALTER TABLE "sync_entry" DROP CONSTRAINT "sync_entry_kind_known";--> statement-breakpoint
ALTER TABLE "sync_entry" ADD CONSTRAINT "sync_entry_kind_known" CHECK ("kind" IN ('instance_claim', 'step_completion', 'completion_photo', 'instance_complete', 'animal_move', 'observation', 'step_correction', 'animal_photo', 'direct_feeding', 'direct_milking'));
