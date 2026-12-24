CREATE TABLE "visit_follow_up_plan" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"interval" text,
	"due_on" date,
	"set_by" uuid NOT NULL,
	"set_at" timestamp with time zone NOT NULL,
	CONSTRAINT "visit_follow_up_plan_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "visit_follow_up_plan_check" CHECK (("interval" is null) = ("due_on" is null) and "interval" in ('1w', '2w', '1m', '3m', 'other'))
);
--> statement-breakpoint
CREATE TABLE "message" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"event" text NOT NULL,
	"key" text NOT NULL,
	"patient_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"doctor_member_id" uuid,
	"appointment_id" uuid,
	"visit_id" uuid,
	"delay_id" uuid,
	"subject_at" timestamp with time zone,
	"queue_number" integer,
	"expected_at" timestamp with time zone,
	"due_day" date,
	"wording_version" integer,
	"wording_index" smallint,
	"state" text DEFAULT 'waiting' NOT NULL,
	"channel" text,
	"reason" text,
	"priority" smallint DEFAULT 0 NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"latest_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "message_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "message_event_check" CHECK ("event" in ('booked', 'moved', 'cancelled', 'reminder', 'reminder_soon', 'delay', 'delay_cleared', 'follow_up', 'installment')),
	CONSTRAINT "message_key_check" CHECK (char_length("key") between 1 and 200),
	CONSTRAINT "message_state_check" CHECK ("state" in ('waiting', 'sending', 'sent', 'delivered', 'read', 'failed', 'maybe', 'dropped', 'manual', 'called')),
	CONSTRAINT "message_channel_check" CHECK ("channel" in ('inbox', 'push', 'whatsapp', 'manual', 'call')),
	CONSTRAINT "message_reason_check" CHECK ("reason" in ('no_opt_in', 'opted_out', 'failed', 'maybe_sent', 'whatsapp_stopped', 'too_late', 'no_reply', 'changed', 'expired', 'event_off', 'replaced', 'settled', 'clinic_suspended', 'told_at_booking')),
	CONSTRAINT "message_wording_check" CHECK (("wording_version" is null) = ("wording_index" is null) and "wording_version" >= 0 and "wording_index" between 0 and 4),
	CONSTRAINT "message_subject_check" CHECK (case "event" when 'installment' then "due_day" is not null and "appointment_id" is null
        when 'follow_up' then "due_day" is not null and "visit_id" is not null
        else "appointment_id" is not null and "subject_at" is not null and "doctor_member_id" is not null end)
);
--> statement-breakpoint
CREATE TABLE "message_attempt" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"message_id" uuid NOT NULL,
	"channel" text NOT NULL,
	"state" text NOT NULL,
	"reason" text,
	"phone_e164" text,
	"message_key" text,
	"started_at" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"read_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	CONSTRAINT "message_attempt_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "message_attempt_channel_check" CHECK ("channel" in ('inbox', 'push', 'whatsapp', 'manual', 'call')),
	CONSTRAINT "message_attempt_state_check" CHECK ("state" in ('waiting', 'sent', 'delivered', 'read', 'failed', 'maybe', 'dropped')),
	CONSTRAINT "message_attempt_reason_check" CHECK ("reason" ~ '^[a-z_]{1,40}$'),
	CONSTRAINT "message_attempt_phone_check" CHECK ("phone_e164" ~ '^\+[1-9][0-9]{7,14}$'),
	CONSTRAINT "message_attempt_message_key_check" CHECK ("message_key" ~ '^[0-9A-Za-z_:%/.-]{1,200}$')
);
--> statement-breakpoint
CREATE TABLE "message_event" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"event" text NOT NULL,
	"is_on" boolean NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"command_id" uuid,
	"changed_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "message_event_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "message_event_event_check" CHECK ("event" in ('booked', 'moved', 'cancelled', 'reminder', 'reminder_soon', 'delay', 'delay_cleared', 'follow_up', 'installment')),
	CONSTRAINT "message_event_locked_check" CHECK ("is_on" or "event" not in ('moved', 'cancelled')),
	CONSTRAINT "message_event_version_check" CHECK ("version" >= 0)
);
--> statement-breakpoint
CREATE TABLE "message_task" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"message_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"state" text DEFAULT 'open' NOT NULL,
	"closes_at" timestamp with time zone NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "message_task_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "message_task_reason_check" CHECK ("reason" in ('no_opt_in', 'opted_out', 'failed', 'maybe_sent', 'whatsapp_stopped', 'too_late', 'no_reply')),
	CONSTRAINT "message_task_state_check" CHECK ("state" in ('open', 'done', 'dismissed', 'closed')),
	CONSTRAINT "message_task_version_check" CHECK ("version" > 0)
);
--> statement-breakpoint
CREATE TABLE "message_wording_set" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"event" text NOT NULL,
	"version" integer NOT NULL,
	"items" text[] NOT NULL,
	"command_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "message_wording_set_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "message_wording_set_event_check" CHECK ("event" in ('booked', 'moved', 'cancelled', 'reminder', 'reminder_soon', 'delay', 'delay_cleared', 'follow_up', 'installment')),
	CONSTRAINT "message_wording_set_items_check" CHECK ("version" > 0 and cardinality("items") between 1 and 5 and array_position("items", null) is null and char_length(array_to_string("items", '')) <= 2500)
);
--> statement-breakpoint
ALTER TABLE "installment_plan" ADD COLUMN "reminders_on" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "whatsapp_session" ADD COLUMN "next_send_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "installment_tenant_id_due_date_idx" ON "installment" ("tenant_id","due_date") WHERE "retired_at" is null;--> statement-breakpoint
CREATE INDEX "visit_follow_up_plan_tenant_id_visit_id_set_at_idx" ON "visit_follow_up_plan" ("tenant_id","visit_id","set_at");--> statement-breakpoint
CREATE UNIQUE INDEX "message_tenant_id_key_key" ON "message" ("tenant_id","key");--> statement-breakpoint
CREATE INDEX "message_tenant_id_due_at_waiting_idx" ON "message" ("tenant_id","due_at") WHERE "state" = 'waiting';--> statement-breakpoint
CREATE INDEX "message_tenant_id_updated_at_sending_idx" ON "message" ("tenant_id","updated_at") WHERE "state" = 'sending';--> statement-breakpoint
CREATE INDEX "message_tenant_id_ends_at_idx" ON "message" ("tenant_id","ends_at");--> statement-breakpoint
CREATE INDEX "message_tenant_id_patient_id_created_at_idx" ON "message" ("tenant_id","patient_id","created_at");--> statement-breakpoint
CREATE INDEX "message_tenant_id_appointment_id_idx" ON "message" ("tenant_id","appointment_id");--> statement-breakpoint
CREATE INDEX "message_tenant_id_delay_id_idx" ON "message" ("tenant_id","delay_id");--> statement-breakpoint
CREATE INDEX "message_attempt_tenant_id_message_id_idx" ON "message_attempt" ("tenant_id","message_id");--> statement-breakpoint
CREATE INDEX "message_attempt_tenant_id_message_key_idx" ON "message_attempt" ("tenant_id","message_key");--> statement-breakpoint
CREATE INDEX "message_attempt_tenant_id_channel_started_at_idx" ON "message_attempt" ("tenant_id","channel","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "message_event_tenant_id_event_key" ON "message_event" ("tenant_id","event");--> statement-breakpoint
CREATE UNIQUE INDEX "message_task_tenant_id_message_id_key" ON "message_task" ("tenant_id","message_id");--> statement-breakpoint
CREATE INDEX "message_task_tenant_id_branch_id_closes_at_open_idx" ON "message_task" ("tenant_id","branch_id","closes_at") WHERE "state" = 'open';--> statement-breakpoint
CREATE UNIQUE INDEX "message_wording_set_tenant_id_event_version_key" ON "message_wording_set" ("tenant_id","event","version");--> statement-breakpoint
CREATE UNIQUE INDEX "message_wording_set_tenant_id_command_id_key" ON "message_wording_set" ("tenant_id","command_id");--> statement-breakpoint
ALTER TABLE "visit_follow_up_plan" ADD CONSTRAINT "visit_follow_up_plan_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit_follow_up_plan" ADD CONSTRAINT "visit_follow_up_plan_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_doctor_fk" FOREIGN KEY ("tenant_id","doctor_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_delay_fk" FOREIGN KEY ("tenant_id","delay_id") REFERENCES "queue_delay"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message_attempt" ADD CONSTRAINT "message_attempt_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "message_attempt" ADD CONSTRAINT "message_attempt_message_fk" FOREIGN KEY ("tenant_id","message_id") REFERENCES "message"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message_event" ADD CONSTRAINT "message_event_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "message_task" ADD CONSTRAINT "message_task_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "message_task" ADD CONSTRAINT "message_task_message_fk" FOREIGN KEY ("tenant_id","message_id") REFERENCES "message"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message_task" ADD CONSTRAINT "message_task_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "message_wording_set" ADD CONSTRAINT "message_wording_set_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add', 'attachment_add', 'clinic_drug_add', 'prescription_add', 'prescription_save', 'prescription_issue', 'document_cancel', 'document_recover', 'rx_template_add', 'report_add', 'report_issue', 'bundle_add', 'bundle_copy', 'bundle_apply', 'follow_up_plan'));