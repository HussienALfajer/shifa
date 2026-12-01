CREATE TABLE "queue_setting" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"member_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"walk_in_rule" text NOT NULL,
	"walk_in_n" integer NOT NULL,
	"applies_from" timestamp with time zone NOT NULL,
	"default_room_id" uuid,
	"set_by" uuid NOT NULL,
	"set_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_setting_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "queue_setting_walk_in_check" CHECK ("walk_in_rule" in ('every_n', 'arrival') and "walk_in_n" between 1 and 10)
);
--> statement-breakpoint
ALTER TABLE "queue_entry" ADD COLUMN "emergency_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "queue_entry" ADD COLUMN "manual_after" uuid;--> statement-breakpoint
ALTER TABLE "queue_entry" ADD COLUMN "manual_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "queue_entry" ADD COLUMN "placed_after" uuid;--> statement-breakpoint
ALTER TABLE "queue_occurrence" ADD COLUMN "walk_in_rule" text;--> statement-breakpoint
ALTER TABLE "queue_occurrence" ADD COLUMN "walk_in_n" integer;--> statement-breakpoint
CREATE UNIQUE INDEX "queue_setting_member_branch_applies_from_key" ON "queue_setting" ("tenant_id","member_id","branch_id","applies_from");--> statement-breakpoint
CREATE INDEX "queue_setting_tenant_id_branch_id_idx" ON "queue_setting" ("tenant_id","branch_id");--> statement-breakpoint
ALTER TABLE "queue_setting" ADD CONSTRAINT "queue_setting_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_setting" ADD CONSTRAINT "queue_setting_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_setting" ADD CONSTRAINT "queue_setting_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_setting" ADD CONSTRAINT "queue_setting_room_fk" FOREIGN KEY ("tenant_id","default_room_id") REFERENCES "room"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_emergency_at_check" CHECK (("emergency_reason" is null) = ("emergency_at" is null));--> statement-breakpoint
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_manual_check" CHECK (("manual_after" is null) = ("manual_at" is null));--> statement-breakpoint
ALTER TABLE "queue_occurrence" ADD CONSTRAINT "queue_occurrence_walk_in_check" CHECK (("walk_in_rule" is null) = ("walk_in_n" is null)
        and ("walk_in_rule" is null or "walk_in_rule" in ('every_n', 'arrival'))
        and ("walk_in_n" is null or "walk_in_n" between 1 and 10));--> statement-breakpoint
ALTER TABLE "queue_command" DROP CONSTRAINT "queue_command_kind_check", ADD CONSTRAINT "queue_command_kind_check" CHECK ("kind" in ('arrive', 'no_show', 'emergency', 'move', 'walk_in'));