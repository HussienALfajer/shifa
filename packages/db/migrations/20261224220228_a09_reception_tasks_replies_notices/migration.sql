CREATE TABLE "message_reply" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"kind" text NOT NULL,
	"branch_id" uuid NOT NULL,
	"appointment_id" uuid NOT NULL,
	"message_id" uuid,
	"subject_at" timestamp with time zone NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"outcome" text,
	"handled_by" uuid,
	"handled_at" timestamp with time zone,
	"command_id" uuid,
	CONSTRAINT "message_reply_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "message_reply_kind_check" CHECK ("kind" in ('cancel_request', 'unclear', 'late')),
	CONSTRAINT "message_reply_outcome_check" CHECK ("outcome" in ('cancelled', 'confirmed', 'kept', 'seen', 'moved', 'arrived', 'ended')),
	CONSTRAINT "message_reply_handled_check" CHECK (("outcome" is null) = ("handled_at" is null) and ("handled_by" is null or "outcome" is not null))
);
--> statement-breakpoint
CREATE TABLE "notice" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"kind" text NOT NULL,
	"branch_id" uuid,
	"reply_id" uuid,
	"at" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"soonest_at" timestamp with time zone,
	CONSTRAINT "notice_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "notice_kind_check" CHECK ("kind" in ('cancel_request', 'unclear_reply', 'late_reply', 'tasks_due', 'whatsapp_paused', 'whatsapp_unlinked', 'whatsapp_unseen')),
	CONSTRAINT "notice_count_check" CHECK ("count" > 0),
	CONSTRAINT "notice_subject_check" CHECK (case when "kind" like 'whatsapp%' then "branch_id" is null and "reply_id" is null
        when "kind" = 'tasks_due' then "branch_id" is not null and "reply_id" is null
        else "branch_id" is not null and "reply_id" is not null end)
);
--> statement-breakpoint
CREATE TABLE "notice_read" (
	"tenant_id" uuid,
	"notice_id" uuid,
	"member_id" uuid,
	"read_at" timestamp with time zone NOT NULL,
	CONSTRAINT "notice_read_pkey" PRIMARY KEY("tenant_id","notice_id","member_id")
);
--> statement-breakpoint
ALTER TABLE "message" ADD COLUMN "command_id" uuid;--> statement-breakpoint
ALTER TABLE "message_task" ADD COLUMN "taken_by" uuid;--> statement-breakpoint
ALTER TABLE "message_task" ADD COLUMN "taken_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "message_task" ADD COLUMN "handled_by" uuid;--> statement-breakpoint
ALTER TABLE "message_task" ADD COLUMN "handled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "message_task" ADD COLUMN "way" text;--> statement-breakpoint
ALTER TABLE "message_task" ADD COLUMN "command_id" uuid;--> statement-breakpoint
ALTER TABLE "message_task" ADD COLUMN "noticed_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "message_reply_open_key" ON "message_reply" ("tenant_id","appointment_id","kind") WHERE "outcome" is null;--> statement-breakpoint
CREATE INDEX "message_reply_tenant_id_branch_id_open_idx" ON "message_reply" ("tenant_id","branch_id") WHERE "outcome" is null;--> statement-breakpoint
CREATE INDEX "message_reply_tenant_id_appointment_id_idx" ON "message_reply" ("tenant_id","appointment_id");--> statement-breakpoint
CREATE INDEX "message_reply_tenant_id_message_id_idx" ON "message_reply" ("tenant_id","message_id");--> statement-breakpoint
CREATE INDEX "message_reply_tenant_id_at_idx" ON "message_reply" ("tenant_id","at");--> statement-breakpoint
CREATE INDEX "notice_tenant_id_at_idx" ON "notice" ("tenant_id","at");--> statement-breakpoint
CREATE INDEX "notice_tenant_id_reply_id_idx" ON "notice" ("tenant_id","reply_id");--> statement-breakpoint
CREATE INDEX "notice_read_tenant_id_member_id_idx" ON "notice_read" ("tenant_id","member_id");--> statement-breakpoint
CREATE INDEX "message_tenant_id_command_id_idx" ON "message" ("tenant_id","command_id") WHERE "command_id" is not null;--> statement-breakpoint
CREATE INDEX "message_tenant_id_visit_id_idx" ON "message" ("tenant_id","visit_id") WHERE "visit_id" is not null;--> statement-breakpoint
ALTER TABLE "message_reply" ADD CONSTRAINT "message_reply_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "message_reply" ADD CONSTRAINT "message_reply_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message_reply" ADD CONSTRAINT "message_reply_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message_reply" ADD CONSTRAINT "message_reply_message_fk" FOREIGN KEY ("tenant_id","message_id") REFERENCES "message"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message_reply" ADD CONSTRAINT "message_reply_handled_by_fk" FOREIGN KEY ("tenant_id","handled_by") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "notice" ADD CONSTRAINT "notice_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "notice" ADD CONSTRAINT "notice_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "notice" ADD CONSTRAINT "notice_reply_fk" FOREIGN KEY ("tenant_id","reply_id") REFERENCES "message_reply"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "notice_read" ADD CONSTRAINT "notice_read_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "notice_read" ADD CONSTRAINT "notice_read_notice_fk" FOREIGN KEY ("tenant_id","notice_id") REFERENCES "notice"("tenant_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "notice_read" ADD CONSTRAINT "notice_read_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message_task" ADD CONSTRAINT "message_task_taken_by_fk" FOREIGN KEY ("tenant_id","taken_by") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message_task" ADD CONSTRAINT "message_task_handled_by_fk" FOREIGN KEY ("tenant_id","handled_by") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message_task" ADD CONSTRAINT "message_task_taken_check" CHECK (("taken_by" is null) = ("taken_at" is null) and ("handled_by" is null) = ("handled_at" is null));--> statement-breakpoint
ALTER TABLE "message_task" ADD CONSTRAINT "message_task_way_check" CHECK ("way" in ('whatsapp', 'call') and ("way" is null or "state" = 'done'));--> statement-breakpoint
ALTER TABLE "appointment_event" DROP CONSTRAINT "appointment_event_by_check", ADD CONSTRAINT "appointment_event_by_check" CHECK ("by" is not null or "kind" = 'no_show'
        or ("kind" = 'confirmed' and coalesce("data" ->> 'actor', '') = 'patient'));--> statement-breakpoint
ALTER TABLE "message" DROP CONSTRAINT "message_reason_check", ADD CONSTRAINT "message_reason_check" CHECK ("reason" in ('no_opt_in', 'opted_out', 'failed', 'maybe_sent', 'whatsapp_stopped', 'too_late', 'no_reply', 'changed', 'expired', 'event_off', 'replaced', 'settled', 'clinic_suspended', 'told_at_booking', 'dismissed'));