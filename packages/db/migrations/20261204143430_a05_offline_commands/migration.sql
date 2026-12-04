CREATE TABLE "offline_command" (
	"tenant_id" uuid,
	"id" uuid,
	"device_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"outcome" text NOT NULL,
	"result" jsonb NOT NULL,
	"device_time" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "offline_command_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "offline_command_type_check" CHECK ("type" in ('register_patient', 'add_walk_in', 'arrive', 'no_show', 'undo_no_show', 'next', 'recall', 'call', 'back_to_waiting', 'reopen', 'emergency', 'move', 'delay', 'clear_delay', 'room')),
	CONSTRAINT "offline_command_outcome_check" CHECK ("outcome" in ('applied', 'replayed', 'conflict', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "patient_duplicate_flag" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"patient_id" uuid NOT NULL,
	"candidate_id" uuid NOT NULL,
	"command_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_duplicate_flag_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "patient_duplicate_flag_pair_check" CHECK ("patient_id" <> "candidate_id")
);
--> statement-breakpoint
CREATE INDEX "offline_command_tenant_id_received_at_idx" ON "offline_command" ("tenant_id","received_at");--> statement-breakpoint
CREATE UNIQUE INDEX "patient_duplicate_flag_pair_key" ON "patient_duplicate_flag" ("tenant_id","patient_id","candidate_id");--> statement-breakpoint
CREATE INDEX "patient_duplicate_flag_tenant_id_candidate_id_idx" ON "patient_duplicate_flag" ("tenant_id","candidate_id");--> statement-breakpoint
ALTER TABLE "offline_command" ADD CONSTRAINT "offline_command_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "offline_command" ADD CONSTRAINT "offline_command_device_fk" FOREIGN KEY ("tenant_id","device_id") REFERENCES "member_device"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "patient_duplicate_flag" ADD CONSTRAINT "patient_duplicate_flag_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "patient_duplicate_flag" ADD CONSTRAINT "patient_duplicate_flag_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "patient_duplicate_flag" ADD CONSTRAINT "patient_duplicate_flag_candidate_fk" FOREIGN KEY ("tenant_id","candidate_id") REFERENCES "patient"("tenant_id","id");