CREATE TABLE "attachment" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"patient_id" uuid NOT NULL,
	"from_patient_id" uuid,
	"file_id" uuid NOT NULL,
	"type" text NOT NULL,
	"paper_date" date NOT NULL,
	"visit_id" uuid,
	"after_signing" boolean NOT NULL,
	"uploader_member_id" uuid NOT NULL,
	"uploaded_at" timestamp with time zone NOT NULL,
	"hidden_at" timestamp with time zone,
	"hidden_by_member_id" uuid,
	"hidden_reason" text,
	"hidden_note" text,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"updated_by" uuid NOT NULL,
	CONSTRAINT "attachment_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "attachment_tenant_id_file_id_key" UNIQUE("tenant_id","file_id"),
	CONSTRAINT "attachment_check" CHECK ("type" in ('lab_result', 'outside_report', 'film_photo', 'photo', 'other') and "version" >= 1 and ("visit_id" is not null or not "after_signing")),
	CONSTRAINT "attachment_hidden_check" CHECK (("hidden_at" is null) = ("hidden_by_member_id" is null) and ("hidden_at" is null) = ("hidden_reason" is null) and ("hidden_reason" is null or "hidden_reason" in ('other_patient', 'duplicate', 'unreadable', 'other')) and ("hidden_note" is null or ("hidden_reason" is not null and char_length("hidden_note") between 1 and 200)) and ("hidden_reason" is distinct from 'other' or "hidden_note" is not null))
);
--> statement-breakpoint
CREATE TABLE "cash_movement_photo" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"movement_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	"attached_by" uuid NOT NULL,
	"attached_at" timestamp with time zone NOT NULL,
	CONSTRAINT "cash_movement_photo_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "cash_movement_photo_tenant_id_file_id_key" UNIQUE("tenant_id","file_id")
);
--> statement-breakpoint
CREATE INDEX "attachment_tenant_id_patient_id_uploaded_at_idx" ON "attachment" ("tenant_id","patient_id","uploaded_at");--> statement-breakpoint
CREATE INDEX "attachment_tenant_id_visit_id_idx" ON "attachment" ("tenant_id","visit_id");--> statement-breakpoint
CREATE INDEX "cash_movement_photo_tenant_id_movement_id_idx" ON "cash_movement_photo" ("tenant_id","movement_id");--> statement-breakpoint
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_from_patient_fk" FOREIGN KEY ("tenant_id","from_patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_file_fk" FOREIGN KEY ("tenant_id","file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_uploader_fk" FOREIGN KEY ("tenant_id","uploader_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_hidden_by_fk" FOREIGN KEY ("tenant_id","hidden_by_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "cash_movement_photo" ADD CONSTRAINT "cash_movement_photo_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "cash_movement_photo" ADD CONSTRAINT "cash_movement_photo_movement_fk" FOREIGN KEY ("tenant_id","movement_id") REFERENCES "cash_movement"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "cash_movement_photo" ADD CONSTRAINT "cash_movement_photo_file_fk" FOREIGN KEY ("tenant_id","file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add', 'attachment_add'));