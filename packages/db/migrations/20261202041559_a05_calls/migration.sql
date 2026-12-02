CREATE TABLE "queue_call" (
	"tenant_id" uuid,
	"id" uuid,
	"queue_id" uuid NOT NULL,
	"appointment_id" uuid NOT NULL,
	"ticket_number" integer NOT NULL,
	"room_id" uuid,
	"kind" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"called_by" uuid NOT NULL,
	"device_id" uuid,
	"done_appointment_id" uuid,
	"version_after" integer NOT NULL,
	"undone_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_call_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "queue_call_kind_check" CHECK ("kind" in ('call', 'recall')),
	CONSTRAINT "queue_call_ticket_number_check" CHECK ("ticket_number" >= 1),
	CONSTRAINT "queue_call_version_after_check" CHECK ("version_after" >= 1),
	CONSTRAINT "queue_call_recall_check" CHECK ("kind" = 'call' or ("done_appointment_id" is null and "undone_at" is null))
);
--> statement-breakpoint
CREATE TABLE "queue_delay" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"queue_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"minutes" integer,
	"reason" text,
	"recorded_by" uuid NOT NULL,
	"device_id" uuid,
	"at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_delay_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "queue_delay_kind_check" CHECK ("kind" in ('minutes', 'started', 'cleared')),
	CONSTRAINT "queue_delay_minutes_check" CHECK (("kind" = 'minutes') = ("minutes" is not null)
        and ("minutes" is null or "minutes" between 5 and 180)),
	CONSTRAINT "queue_delay_reason_check" CHECK ("reason" is null or "reason" in ('late_start', 'emergency_case', 'long_procedure', 'other'))
);
--> statement-breakpoint
CREATE TABLE "queue_doctor_room" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"member_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"room_date" date NOT NULL,
	"room_id" uuid,
	"set_by" uuid NOT NULL,
	"set_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "queue_doctor_room_pkey" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "queue_entry" ADD COLUMN "called_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "queue_entry" ADD COLUMN "in_room_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "queue_entry" ADD COLUMN "done_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "queue_entry" ADD COLUMN "recall_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX "queue_call_tenant_id_queue_id_at_idx" ON "queue_call" ("tenant_id","queue_id","at");--> statement-breakpoint
CREATE INDEX "queue_delay_tenant_id_queue_id_at_idx" ON "queue_delay" ("tenant_id","queue_id","at");--> statement-breakpoint
CREATE UNIQUE INDEX "queue_doctor_room_member_branch_date_key" ON "queue_doctor_room" ("tenant_id","member_id","branch_id","room_date");--> statement-breakpoint
CREATE INDEX "queue_doctor_room_tenant_id_branch_id_room_date_idx" ON "queue_doctor_room" ("tenant_id","branch_id","room_date");--> statement-breakpoint
ALTER TABLE "queue_call" ADD CONSTRAINT "queue_call_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_call" ADD CONSTRAINT "queue_call_occurrence_fk" FOREIGN KEY ("tenant_id","queue_id") REFERENCES "queue_occurrence"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_call" ADD CONSTRAINT "queue_call_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_call" ADD CONSTRAINT "queue_call_done_appointment_fk" FOREIGN KEY ("tenant_id","done_appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_call" ADD CONSTRAINT "queue_call_room_fk" FOREIGN KEY ("tenant_id","room_id") REFERENCES "room"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_call" ADD CONSTRAINT "queue_call_device_fk" FOREIGN KEY ("tenant_id","device_id") REFERENCES "member_device"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_delay" ADD CONSTRAINT "queue_delay_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_delay" ADD CONSTRAINT "queue_delay_occurrence_fk" FOREIGN KEY ("tenant_id","queue_id") REFERENCES "queue_occurrence"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_delay" ADD CONSTRAINT "queue_delay_device_fk" FOREIGN KEY ("tenant_id","device_id") REFERENCES "member_device"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_doctor_room" ADD CONSTRAINT "queue_doctor_room_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "queue_doctor_room" ADD CONSTRAINT "queue_doctor_room_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_doctor_room" ADD CONSTRAINT "queue_doctor_room_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_doctor_room" ADD CONSTRAINT "queue_doctor_room_room_fk" FOREIGN KEY ("tenant_id","room_id") REFERENCES "room"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_recall_count_check" CHECK ("recall_count" >= 0);--> statement-breakpoint
ALTER TABLE "queue_command" DROP CONSTRAINT "queue_command_kind_check", ADD CONSTRAINT "queue_command_kind_check" CHECK ("kind" in ('arrive', 'no_show', 'emergency', 'move', 'walk_in', 'next', 'recall', 'call', 'undo', 'back_to_waiting', 'reopen', 'delay', 'room'));