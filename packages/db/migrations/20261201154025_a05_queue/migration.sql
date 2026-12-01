CREATE TABLE "member_device" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"member_id" uuid NOT NULL,
	"label" text NOT NULL,
	"session_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "member_device_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "member_device_label_check" CHECK (char_length("label") between 1 and 40)
);
--> statement-breakpoint
CREATE TABLE "queue_command" (
	"tenant_id" uuid,
	"id" uuid,
	"kind" text NOT NULL,
	"target_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"device_id" uuid,
	"device_time" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_command_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "queue_command_kind_check" CHECK ("kind" in ('arrive', 'no_show'))
);
--> statement-breakpoint
CREATE TABLE "queue_entry" (
	"tenant_id" uuid,
	"appointment_id" uuid,
	"queue_id" uuid NOT NULL,
	"ticket_number" integer,
	"arrived_at" timestamp with time zone,
	"manual_position" integer,
	"emergency_reason" text,
	"no_show_by" text,
	"no_show_at" timestamp with time zone,
	"device_id" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_entry_pkey" PRIMARY KEY("tenant_id","appointment_id"),
	CONSTRAINT "queue_entry_ticket_number_check" CHECK ("ticket_number" is null or "ticket_number" >= 1),
	CONSTRAINT "queue_entry_no_show_check" CHECK (("no_show_by" is null) = ("no_show_at" is null)
        and ("no_show_by" is null or "no_show_by" in ('manual', 'system'))),
	CONSTRAINT "queue_entry_emergency_reason_check" CHECK ("emergency_reason" is null
        or "emergency_reason" in ('pain', 'trauma', 'bleeding', 'other'))
);
--> statement-breakpoint
CREATE TABLE "queue_occurrence" (
	"tenant_id" uuid,
	"id" uuid,
	"member_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"queue_date" date NOT NULL,
	"shift_start" integer NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_occurrence_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "queue_occurrence_shift_start_check" CHECK ("shift_start" between 0 and 1439),
	CONSTRAINT "queue_occurrence_version_check" CHECK ("version" >= 0),
	CONSTRAINT "queue_occurrence_ends_at_check" CHECK ("ends_at" > "starts_at")
);
--> statement-breakpoint
ALTER TABLE "appointment_event" ADD COLUMN "device_id" uuid;--> statement-breakpoint
ALTER TABLE "appointment_event" ADD COLUMN "device_time" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "appointment_event" ALTER COLUMN "by" DROP NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "member_device_label_key" ON "member_device" ("tenant_id","label") WHERE "revoked_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "member_device_session_key" ON "member_device" ("tenant_id","session_id") WHERE "session_id" is not null;--> statement-breakpoint
CREATE INDEX "member_device_tenant_id_member_id_idx" ON "member_device" ("tenant_id","member_id");--> statement-breakpoint
CREATE INDEX "queue_command_tenant_id_created_at_idx" ON "queue_command" ("tenant_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "queue_entry_ticket_key" ON "queue_entry" ("tenant_id","queue_id","ticket_number") WHERE "ticket_number" is not null;--> statement-breakpoint
CREATE INDEX "queue_entry_tenant_id_queue_id_idx" ON "queue_entry" ("tenant_id","queue_id");--> statement-breakpoint
CREATE UNIQUE INDEX "queue_occurrence_occurrence_key" ON "queue_occurrence" ("tenant_id","member_id","branch_id","queue_date","shift_start");--> statement-breakpoint
CREATE INDEX "queue_occurrence_tenant_id_branch_id_queue_date_idx" ON "queue_occurrence" ("tenant_id","branch_id","queue_date");--> statement-breakpoint
ALTER TABLE "appointment_event" ADD CONSTRAINT "appointment_event_device_fk" FOREIGN KEY ("tenant_id","device_id") REFERENCES "member_device"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "member_device" ADD CONSTRAINT "member_device_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "member_device" ADD CONSTRAINT "member_device_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_command" ADD CONSTRAINT "queue_command_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_command" ADD CONSTRAINT "queue_command_device_fk" FOREIGN KEY ("tenant_id","device_id") REFERENCES "member_device"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_occurrence_fk" FOREIGN KEY ("tenant_id","queue_id") REFERENCES "queue_occurrence"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_device_fk" FOREIGN KEY ("tenant_id","device_id") REFERENCES "member_device"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_occurrence" ADD CONSTRAINT "queue_occurrence_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_occurrence" ADD CONSTRAINT "queue_occurrence_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_occurrence" ADD CONSTRAINT "queue_occurrence_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment_event" ADD CONSTRAINT "appointment_event_by_check" CHECK ("by" is not null or "kind" = 'no_show');--> statement-breakpoint
ALTER TABLE "appointment" DROP CONSTRAINT "appointment_status_check", ADD CONSTRAINT "appointment_status_check" CHECK ("status" in ('booked', 'confirmed', 'waiting', 'in_room', 'done', 'no_show', 'cancelled'));--> statement-breakpoint
ALTER TABLE "appointment" DROP CONSTRAINT "appointment_source_check", ADD CONSTRAINT "appointment_source_check" CHECK ("source" in ('phone', 'in_person', 'walk_in'));--> statement-breakpoint
ALTER TABLE "appointment_event" DROP CONSTRAINT "appointment_event_kind_check", ADD CONSTRAINT "appointment_event_kind_check" CHECK ("kind" in ('created', 'rescheduled', 'confirmed', 'cancelled', 'moved_chart', 'arrived', 'called', 'recalled', 'done', 'done_undone', 'back_to_waiting', 'no_show', 'no_show_undone', 'emergency', 'moved_in_queue'));