CREATE TABLE "clinical_document" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"patient_id" uuid NOT NULL,
	"from_patient_id" uuid,
	"visit_id" uuid,
	"branch_id" uuid NOT NULL,
	"doctor_member_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"year" integer NOT NULL,
	"sequence" integer NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	"issued_by" uuid NOT NULL,
	"content" jsonb NOT NULL,
	"signing" text NOT NULL,
	"signature_file_id" uuid,
	"signature_clean" boolean,
	"stamp_file_id" uuid,
	"stamp_clean" boolean,
	"logo_file_id" uuid,
	"replaces_document_id" uuid,
	"state" text DEFAULT 'issued' NOT NULL,
	"cancelled_at" timestamp with time zone,
	"cancelled_by" uuid,
	"cancel_reason" text,
	"cancel_note" text,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "clinical_document_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "clinical_document_check" CHECK ("kind" in ('prescription', 'sick_leave', 'medical_report', 'referral') and "state" in ('issued', 'cancelled') and "year" between 2000 and 2999 and "sequence" between 1 and 999999 and "version" >= 1 and "replaces_document_id" is distinct from "id" and ("kind" <> 'prescription' or "visit_id" is not null)),
	CONSTRAINT "clinical_document_content_check" CHECK (jsonb_typeof("content") = 'object' and octet_length("content"::text) <= 131072),
	CONSTRAINT "clinical_document_signing_check" CHECK ("signing" in ('hand', 'image') and ("signing" = 'image') = ("signature_file_id" is not null) and ("signing" = 'image' or "stamp_file_id" is null) and ("signature_file_id" is null) = ("signature_clean" is null) and ("stamp_file_id" is null) = ("stamp_clean" is null)),
	CONSTRAINT "clinical_document_cancelled_check" CHECK (("state" = 'cancelled') = ("cancelled_at" is not null) and num_nulls("cancelled_at", "cancelled_by", "cancel_reason") in (0, 3) and ("cancel_reason" is null or "cancel_reason" in ('wrong_content', 'wrong_dates', 'wrong_patient', 'other')) and ("cancel_note" is null or ("cancel_reason" is not null and char_length("cancel_note") between 1 and 200)) and ("cancel_reason" is distinct from 'other' or "cancel_note" is not null))
);
--> statement-breakpoint
CREATE TABLE "document_counter" (
	"tenant_id" uuid,
	"kind" text,
	"year" integer,
	"last" integer NOT NULL,
	CONSTRAINT "document_counter_pkey" PRIMARY KEY("tenant_id","kind","year"),
	CONSTRAINT "document_counter_check" CHECK ("kind" in ('prescription', 'sick_leave', 'medical_report', 'referral') and "year" between 2000 and 2999 and "last" between 1 and 999999)
);
--> statement-breakpoint
CREATE TABLE "prescription" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"state" text DEFAULT 'draft' NOT NULL,
	"advice" text,
	"replaces_document_id" uuid,
	"document_id" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"created_by" uuid NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"updated_by" uuid NOT NULL,
	CONSTRAINT "prescription_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "prescription_check" CHECK ("state" in ('draft', 'issued') and ("state" = 'issued') = ("document_id" is not null) and ("advice" is null or char_length("advice") between 1 and 500) and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "prescription_line" (
	"tenant_id" uuid,
	"prescription_id" uuid,
	"id" uuid,
	"position" integer NOT NULL,
	"drug_id" text,
	"clinic_drug_id" uuid,
	"free_name" text,
	"free_instruction" text,
	"amount" numeric(9,3),
	"unit" text,
	"frequency" text,
	"frequency_value" integer,
	"as_needed" boolean DEFAULT false NOT NULL,
	"timing" text,
	"duration_unit" text,
	"duration_count" integer,
	"quantity" integer,
	"quantity_computed" boolean DEFAULT false NOT NULL,
	"note" text,
	"ack_reason" text,
	"ack_at" timestamp with time zone,
	"ack_by" uuid,
	"ack_item_ids" uuid[],
	CONSTRAINT "prescription_line_pkey" PRIMARY KEY("tenant_id","prescription_id","id"),
	CONSTRAINT "prescription_line_drug_check" CHECK ("position" between 1 and 15 and num_nonnulls("drug_id", "clinic_drug_id", "free_name") = 1 and ("drug_id" is null or "drug_id" ~ '^[a-z0-9-]{1,100}$') and ("free_name" is null) = ("free_instruction" is null) and ("free_name" is null or (char_length("free_name") between 1 and 120 and char_length("free_instruction") between 1 and 300))),
	CONSTRAINT "prescription_line_dose_check" CHECK (("amount" is null or "amount" > 0) and ("unit" is null or "unit" in ('tablet', 'capsule', 'ml', 'drop', 'puff', 'spray', 'sachet', 'suppository', 'application', 'injection', 'mg', 'iu')) and ("timing" is null or "timing" in ('before', 'with', 'after', 'bedtime', 'none')) and (case when "frequency" is null or "frequency" = 'once' then "frequency_value" is null when "frequency" = 'perDay' then "frequency_value" is not null and "frequency_value" between 1 and 6 when "frequency" = 'everyHours' then "frequency_value" is not null and "frequency_value" between 1 and 72 else false end) and (case when "duration_unit" is null or "duration_unit" = 'ongoing' then "duration_count" is null when "duration_unit" in ('day', 'week', 'month') then "duration_count" is not null and "duration_count" between 1 and 365 else false end)),
	CONSTRAINT "prescription_line_free_check" CHECK ("free_name" is null or (num_nonnulls("amount", "unit", "frequency", "timing", "duration_unit", "quantity") = 0 and not "as_needed" and not "quantity_computed")),
	CONSTRAINT "prescription_line_text_check" CHECK (("quantity" is null or "quantity" between 1 and 9999) and ("note" is null or char_length("note") between 1 and 200)),
	CONSTRAINT "prescription_line_ack_check" CHECK (num_nulls("ack_reason", "ack_at", "ack_by", "ack_item_ids") in (0, 4) and ("ack_reason" is null or (char_length("ack_reason") between 1 and 200 and cardinality("ack_item_ids") between 1 and 300)))
);
--> statement-breakpoint
CREATE TABLE "prescription_template" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"member_id" uuid NOT NULL,
	"name" text NOT NULL,
	"match_key" text NOT NULL,
	"lines" jsonb NOT NULL,
	"use_count" integer DEFAULT 0 NOT NULL,
	"last_used_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "prescription_template_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "prescription_template_check" CHECK (char_length("name") between 1 and 80 and char_length("match_key") between 1 and 200 and "version" >= 1 and "use_count" >= 0 and ("use_count" = 0) = ("last_used_at" is null)),
	CONSTRAINT "prescription_template_lines_check" CHECK (jsonb_typeof("lines") = 'array' and jsonb_array_length("lines") between 1 and 15 and octet_length("lines"::text) <= 65536)
);
--> statement-breakpoint
DROP INDEX "audit_event_tenant_id_target_id_at_chart_viewed_idx";--> statement-breakpoint
CREATE INDEX "audit_event_tenant_id_target_id_at_chart_viewed_idx" ON "audit_event" ("tenant_id","target_id","at") WHERE "event" in ('patient.chart_viewed', 'clinical.visit_viewed', 'clinical.chart_viewed', 'clinical.attachment_opened', 'clinical.document_opened');--> statement-breakpoint
CREATE UNIQUE INDEX "clinical_document_tenant_id_kind_year_sequence_key" ON "clinical_document" ("tenant_id","kind","year","sequence");--> statement-breakpoint
CREATE UNIQUE INDEX "clinical_document_tenant_id_replaces_document_id_key" ON "clinical_document" ("tenant_id","replaces_document_id") WHERE "replaces_document_id" is not null;--> statement-breakpoint
CREATE INDEX "clinical_document_tenant_id_patient_id_issued_at_idx" ON "clinical_document" ("tenant_id","patient_id","issued_at");--> statement-breakpoint
CREATE INDEX "clinical_document_tenant_id_visit_id_idx" ON "clinical_document" ("tenant_id","visit_id");--> statement-breakpoint
CREATE INDEX "clinical_document_tenant_id_doctor_member_id_issued_at_idx" ON "clinical_document" ("tenant_id","doctor_member_id","issued_at");--> statement-breakpoint
CREATE INDEX "clinical_document_tenant_id_branch_id_issued_at_idx" ON "clinical_document" ("tenant_id","branch_id","issued_at");--> statement-breakpoint
CREATE INDEX "prescription_tenant_id_visit_id_idx" ON "prescription" ("tenant_id","visit_id");--> statement-breakpoint
CREATE UNIQUE INDEX "prescription_tenant_id_document_id_key" ON "prescription" ("tenant_id","document_id") WHERE "document_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "prescription_tenant_id_replaces_document_id_key" ON "prescription" ("tenant_id","replaces_document_id") WHERE "replaces_document_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "prescription_line_tenant_id_prescription_id_position_key" ON "prescription_line" ("tenant_id","prescription_id","position");--> statement-breakpoint
CREATE INDEX "prescription_line_tenant_id_clinic_drug_id_idx" ON "prescription_line" ("tenant_id","clinic_drug_id") WHERE "clinic_drug_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "prescription_template_tenant_id_member_id_match_key_key" ON "prescription_template" ("tenant_id","member_id","match_key");--> statement-breakpoint
ALTER TABLE "clinical_document" ADD CONSTRAINT "clinical_document_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "clinical_document" ADD CONSTRAINT "clinical_document_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_document" ADD CONSTRAINT "clinical_document_from_patient_fk" FOREIGN KEY ("tenant_id","from_patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_document" ADD CONSTRAINT "clinical_document_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_document" ADD CONSTRAINT "clinical_document_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_document" ADD CONSTRAINT "clinical_document_doctor_fk" FOREIGN KEY ("tenant_id","doctor_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_document" ADD CONSTRAINT "clinical_document_signature_fk" FOREIGN KEY ("tenant_id","signature_file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_document" ADD CONSTRAINT "clinical_document_stamp_fk" FOREIGN KEY ("tenant_id","stamp_file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_document" ADD CONSTRAINT "clinical_document_logo_fk" FOREIGN KEY ("tenant_id","logo_file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_document" ADD CONSTRAINT "clinical_document_replaces_fk" FOREIGN KEY ("tenant_id","replaces_document_id") REFERENCES "clinical_document"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "document_counter" ADD CONSTRAINT "document_counter_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "prescription" ADD CONSTRAINT "prescription_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "prescription" ADD CONSTRAINT "prescription_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "prescription" ADD CONSTRAINT "prescription_document_fk" FOREIGN KEY ("tenant_id","document_id") REFERENCES "clinical_document"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "prescription" ADD CONSTRAINT "prescription_replaces_fk" FOREIGN KEY ("tenant_id","replaces_document_id") REFERENCES "clinical_document"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "prescription_line" ADD CONSTRAINT "prescription_line_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "prescription_line" ADD CONSTRAINT "prescription_line_prescription_fk" FOREIGN KEY ("tenant_id","prescription_id") REFERENCES "prescription"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "prescription_line" ADD CONSTRAINT "prescription_line_clinic_drug_fk" FOREIGN KEY ("tenant_id","clinic_drug_id") REFERENCES "clinic_drug"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "prescription_template" ADD CONSTRAINT "prescription_template_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "prescription_template" ADD CONSTRAINT "prescription_template_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add', 'attachment_add', 'clinic_drug_add', 'prescription_add', 'prescription_save', 'prescription_issue', 'document_cancel', 'rx_template_add'));