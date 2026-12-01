DROP INDEX "money_event_source_uidx";--> statement-breakpoint
CREATE UNIQUE INDEX "money_event_source_uidx" ON "money_event" ("source","source_id",coalesce("purse_venture_id", ''));--> statement-breakpoint
DROP INDEX "venture_movement_float_uidx";--> statement-breakpoint
CREATE UNIQUE INDEX "venture_movement_float_uidx" ON "venture_movement" ("buying_trip_id","venture_id") WHERE "kind" = 'float_out';