CREATE TABLE "appointment" (
	"tenant_id" uuid,
	"id" uuid,
	"patient_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"type_id" uuid NOT NULL,
	"room_id" uuid,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"buffer_until" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'booked' NOT NULL,
	"source" text NOT NULL,
	"note" text,
	"overbooked" boolean DEFAULT false NOT NULL,
	"queue_date" date,
	"queue_shift_start" integer,
	"queue_number" integer,
	"queue_expected_at" timestamp with time zone,
	"create_hash" text NOT NULL,
	"created_by" uuid NOT NULL,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointment_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "appointment_ends_at_check" CHECK ("ends_at" > "starts_at"),
	CONSTRAINT "appointment_buffer_until_check" CHECK ("buffer_until" >= "ends_at"),
	CONSTRAINT "appointment_status_check" CHECK ("status" in ('booked', 'confirmed', 'cancelled')),
	CONSTRAINT "appointment_source_check" CHECK ("source" in ('phone', 'in_person')),
	CONSTRAINT "appointment_note_check" CHECK ("note" is null or char_length("note") between 1 and 200),
	CONSTRAINT "appointment_queue_check" CHECK (("queue_date" is null and "queue_shift_start" is null and "queue_number" is null
          and "queue_expected_at" is null)
        or ("queue_date" is not null and "queue_shift_start" between 0 and 1439
          and "queue_number" >= 1 and "queue_expected_at" is not null and "room_id" is null)),
	CONSTRAINT "appointment_updated_at_check" CHECK ("updated_at" >= "created_at")
);
--> statement-breakpoint
CREATE TABLE "appointment_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tenant_id" uuid NOT NULL,
	"appointment_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"by" uuid NOT NULL,
	"data" jsonb NOT NULL,
	CONSTRAINT "appointment_event_kind_check" CHECK ("kind" in ('created')),
	CONSTRAINT "appointment_event_data_check" CHECK (octet_length("data"::text) <= 1024)
);
--> statement-breakpoint
CREATE TABLE "appointment_queue_counter" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tenant_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"queue_date" date NOT NULL,
	"shift_start" integer NOT NULL,
	"last_number" integer NOT NULL,
	CONSTRAINT "appointment_queue_counter_occurrence_key" UNIQUE("tenant_id","member_id","branch_id","queue_date","shift_start"),
	CONSTRAINT "appointment_queue_counter_shift_start_check" CHECK ("shift_start" between 0 and 1439),
	CONSTRAINT "appointment_queue_counter_last_number_check" CHECK ("last_number" >= 1)
);
--> statement-breakpoint
CREATE INDEX "appointment_tenant_id_member_id_starts_at_idx" ON "appointment" ("tenant_id","member_id","starts_at");--> statement-breakpoint
CREATE INDEX "appointment_tenant_id_room_id_starts_at_idx" ON "appointment" ("tenant_id","room_id","starts_at");--> statement-breakpoint
CREATE INDEX "appointment_tenant_id_patient_id_idx" ON "appointment" ("tenant_id","patient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "appointment_queue_number_key" ON "appointment" ("tenant_id","member_id","branch_id","queue_date","queue_shift_start","queue_number") WHERE "queue_number" is not null;--> statement-breakpoint
CREATE INDEX "appointment_event_tenant_id_appointment_id_at_idx" ON "appointment_event" ("tenant_id","appointment_id","at");--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_type_fk" FOREIGN KEY ("tenant_id","type_id") REFERENCES "appointment_type"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_room_fk" FOREIGN KEY ("tenant_id","room_id") REFERENCES "room"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment_event" ADD CONSTRAINT "appointment_event_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "appointment_event" ADD CONSTRAINT "appointment_event_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment_queue_counter" ADD CONSTRAINT "appointment_queue_counter_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "appointment_queue_counter" ADD CONSTRAINT "appointment_queue_counter_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment_queue_counter" ADD CONSTRAINT "appointment_queue_counter_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");