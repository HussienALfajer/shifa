CREATE TABLE "consent_text" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"kind" text NOT NULL,
	"seq" integer NOT NULL,
	"version" integer,
	"title" text,
	"parts" jsonb,
	"statement" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "consent_text_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "consent_text_tenant_id_kind_seq_key" UNIQUE("tenant_id","kind","seq"),
	CONSTRAINT "consent_text_tenant_id_kind_version_key" UNIQUE("tenant_id","kind","version"),
	CONSTRAINT "consent_text_check" CHECK ("kind" in ('general', 'extraction', 'root_canal', 'implant', 'orthodontics', 'whitening') and "seq" >= 1 and ("version" is null or "version" between 1 and "seq") and num_nulls("version", "title", "parts", "statement") in (0, 4)),
	CONSTRAINT "consent_text_words_check" CHECK (("title" is null or (char_length("title") between 1 and 120 and "title" = btrim("title"))) and ("statement" is null or (char_length("statement") between 1 and 1000 and "statement" = btrim("statement"))) and ("parts" is null or (jsonb_typeof("parts") = 'object' and octet_length("parts"::text) <= 65536)))
);
--> statement-breakpoint
CREATE TABLE "dental_consent" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"patient_id" uuid NOT NULL,
	"from_patient_id" uuid,
	"branch_id" uuid NOT NULL,
	"dentist_member_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"state" text DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"words" jsonb,
	"text_id" uuid,
	"line" text,
	"hand_over_id" uuid,
	"left_at" timestamp with time zone,
	"present_member_id" uuid,
	"signer_name" text,
	"signer_relation" text,
	"signer_reason" text,
	"signed_at" timestamp with time zone,
	"signed_on" date,
	"signature_file_id" uuid,
	"photo_id" uuid,
	"document_id" uuid,
	"said_on" date,
	"said_at" timestamp with time zone,
	"said_by" uuid,
	"said_reason" text,
	"cancelled_on" date,
	"cancelled_at" timestamp with time zone,
	"cancelled_by" uuid,
	"cancel_reason" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dental_consent_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_consent_tenant_id_document_id_key" UNIQUE("tenant_id","document_id"),
	CONSTRAINT "dental_consent_tenant_id_signature_file_id_key" UNIQUE("tenant_id","signature_file_id"),
	CONSTRAINT "dental_consent_tenant_id_hand_over_id_key" UNIQUE("tenant_id","hand_over_id"),
	CONSTRAINT "dental_consent_check" CHECK ("kind" in ('general', 'extraction', 'root_canal', 'implant', 'orthodontics', 'whitening') and "state" in ('draft', 'with_patient', 'signed', 'on_paper', 'refused', 'withdrawn', 'cancelled') and "version" >= 1 and ("line" is null or (char_length("line") between 1 and 500 and "line" = btrim("line"))) and ("words" is null or (jsonb_typeof("words") = 'object' and octet_length("words"::text) <= 65536)) and ("text_id" is null or "words" is not null)),
	CONSTRAINT "dental_consent_signer_check" CHECK (("signer_name" is null or (char_length("signer_name") between 1 and 120 and "signer_name" = btrim("signer_name"))) and ("signer_relation" is null or ("signer_name" is not null and "signer_relation" in ('father', 'mother', 'guardian', 'spouse', 'child', 'sibling', 'relative'))) and ("signer_reason" is null or ("signer_relation" is not null and "signer_reason" in ('cannot_write', 'cannot_see', 'too_ill', 'cannot_decide'))) and ("signature_file_id" is null or "signer_name" is not null)),
	CONSTRAINT "dental_consent_acts_check" CHECK (num_nulls("signed_at", "signed_on", "present_member_id") in (0, 2, 3) and ("signed_at" is null) = ("signed_on" is null) and num_nulls("said_on", "said_at", "said_by") in (0, 3) and ("said_reason" is null or ("said_at" is not null and char_length("said_reason") between 1 and 500 and "said_reason" = btrim("said_reason"))) and num_nulls("cancelled_on", "cancelled_at", "cancelled_by", "cancel_reason") in (0, 4) and ("cancel_reason" is null or (char_length("cancel_reason") between 1 and 500 and "cancel_reason" = btrim("cancel_reason")))),
	CONSTRAINT "dental_consent_state_check" CHECK (("cancelled_at" is not null) = ("state" = 'cancelled') and case "state" when 'draft' then num_nonnulls("signed_at", "said_at", "document_id", "signature_file_id", "photo_id") = 0 when 'with_patient' then num_nonnulls("signed_at", "said_at", "document_id", "signature_file_id", "photo_id") = 0 and num_nulls("hand_over_id", "present_member_id", "words") = 0 when 'signed' then num_nulls("signed_at", "document_id", "signature_file_id", "words") = 0 and num_nonnulls("said_at", "photo_id") = 0 when 'on_paper' then num_nulls("signed_at", "document_id", "photo_id") = 0 and num_nonnulls("said_at", "signature_file_id") = 0 when 'refused' then "said_at" is not null and num_nonnulls("signed_at", "photo_id") = 0 and ("document_id" is null) = ("signature_file_id" is null) when 'withdrawn' then num_nulls("signed_at", "said_at", "document_id") = 0 and num_nonnulls("signature_file_id", "photo_id") = 1 else true end)
);
--> statement-breakpoint
CREATE TABLE "dental_consent_item" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"consent_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"plan_item_id" uuid,
	"record_ids" uuid[] NOT NULL,
	"name" text NOT NULL,
	"teeth" integer[] NOT NULL,
	"area" text,
	"kind" text,
	CONSTRAINT "dental_consent_item_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_consent_item_check" CHECK ("position" between 0 and 99 and char_length("name") between 1 and 200 and "name" = btrim("name") and cardinality("teeth") <= 52 and cardinality("record_ids") <= 52 and ("plan_item_id" is not null or cardinality("record_ids") > 0) and ("area" is null or "area" in ('mouth', 'upper', 'lower', 'q1', 'q2', 'q3', 'q4')) and ("kind" is null or "kind" in ('general', 'extraction', 'root_canal', 'implant', 'orthodontics', 'whitening')))
);
--> statement-breakpoint
CREATE TABLE "dental_done_consent" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"done_id" uuid NOT NULL,
	"command_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"word" text NOT NULL,
	"consent_id" uuid,
	"consent_on" date,
	"went_on" boolean NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dental_done_consent_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_done_consent_tenant_id_done_id_command_id_key" UNIQUE("tenant_id","done_id","command_id"),
	CONSTRAINT "dental_done_consent_check" CHECK ("kind" in ('general', 'extraction', 'root_canal', 'implant', 'orthodontics', 'whitening') and "word" in ('none', 'refused', 'withdrawn', 'old', 'signed') and ("word" = 'none') = ("consent_id" is null) and ("consent_id" is null) = ("consent_on" is null))
);
--> statement-breakpoint
ALTER TABLE "clinical_list_review" DROP CONSTRAINT "clinical_list_review_list_key_version_key";--> statement-breakpoint
ALTER TABLE "session" ADD COLUMN "with_patient_id" uuid;--> statement-breakpoint
ALTER TABLE "session" ADD COLUMN "with_patient_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "clinical_list_review_list_key_version_key" ON "clinical_list_review" ("list_key","version") WHERE "list_key" <> 'consent_texts';--> statement-breakpoint
CREATE UNIQUE INDEX "clinical_list_review_list_key_version_reviewer_role_key" ON "clinical_list_review" ("list_key","version","reviewer_role") WHERE "list_key" = 'consent_texts';--> statement-breakpoint
CREATE INDEX "dental_consent_tenant_id_patient_id_idx" ON "dental_consent" ("tenant_id","patient_id");--> statement-breakpoint
CREATE INDEX "dental_consent_tenant_id_text_id_idx" ON "dental_consent" ("tenant_id","text_id");--> statement-breakpoint
CREATE UNIQUE INDEX "dental_consent_tenant_id_photo_id_key" ON "dental_consent" ("tenant_id","photo_id") WHERE "state" <> 'cancelled';--> statement-breakpoint
CREATE UNIQUE INDEX "dental_consent_item_tenant_id_consent_id_position_key" ON "dental_consent_item" ("tenant_id","consent_id","position");--> statement-breakpoint
CREATE INDEX "dental_done_consent_tenant_id_consent_id_idx" ON "dental_done_consent" ("tenant_id","consent_id");--> statement-breakpoint
ALTER TABLE "consent_text" ADD CONSTRAINT "consent_text_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_consent" ADD CONSTRAINT "dental_consent_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_consent" ADD CONSTRAINT "dental_consent_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_consent" ADD CONSTRAINT "dental_consent_from_patient_fk" FOREIGN KEY ("tenant_id","from_patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_consent" ADD CONSTRAINT "dental_consent_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_consent" ADD CONSTRAINT "dental_consent_dentist_fk" FOREIGN KEY ("tenant_id","dentist_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_consent" ADD CONSTRAINT "dental_consent_present_fk" FOREIGN KEY ("tenant_id","present_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_consent" ADD CONSTRAINT "dental_consent_text_fk" FOREIGN KEY ("tenant_id","text_id") REFERENCES "consent_text"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_consent" ADD CONSTRAINT "dental_consent_signature_fk" FOREIGN KEY ("tenant_id","signature_file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_consent" ADD CONSTRAINT "dental_consent_photo_fk" FOREIGN KEY ("tenant_id","photo_id") REFERENCES "attachment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_consent" ADD CONSTRAINT "dental_consent_document_fk" FOREIGN KEY ("tenant_id","document_id") REFERENCES "clinical_document"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_consent_item" ADD CONSTRAINT "dental_consent_item_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_consent_item" ADD CONSTRAINT "dental_consent_item_consent_fk" FOREIGN KEY ("tenant_id","consent_id") REFERENCES "dental_consent"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_done_consent" ADD CONSTRAINT "dental_done_consent_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_done_consent" ADD CONSTRAINT "dental_done_consent_done_fk" FOREIGN KEY ("tenant_id","done_id") REFERENCES "dental_done"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_done_consent" ADD CONSTRAINT "dental_done_consent_consent_fk" FOREIGN KEY ("tenant_id","consent_id") REFERENCES "dental_consent"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add', 'attachment_add', 'clinic_drug_add', 'prescription_add', 'prescription_save', 'prescription_issue', 'document_cancel', 'document_recover', 'rx_template_add', 'report_add', 'report_issue', 'bundle_add', 'bundle_copy', 'bundle_apply', 'follow_up_plan', 'release_document', 'release_attachment', 'release_summary', 'release_withdraw', 'teeth_write', 'teeth_issue', 'release_teeth', 'dental_plan', 'release_plan', 'dental_consent', 'consent_text'));--> statement-breakpoint
ALTER TABLE "clinical_list_change" DROP CONSTRAINT "clinical_list_change_list_key_check", ADD CONSTRAINT "clinical_list_change_list_key_check" CHECK ("list_key" in ('diagnoses', 'allergens', 'phrases', 'vital_ranges', 'drugs', 'rx_templates', 'report_wording', 'dental_diagnoses', 'consent_texts'));--> statement-breakpoint
ALTER TABLE "clinical_list_review" DROP CONSTRAINT "clinical_list_review_list_key_check", ADD CONSTRAINT "clinical_list_review_list_key_check" CHECK ("list_key" in ('diagnoses', 'allergens', 'phrases', 'vital_ranges', 'drugs', 'rx_templates', 'report_wording', 'dental_diagnoses', 'consent_texts'));--> statement-breakpoint
ALTER TABLE "stored_file" DROP CONSTRAINT "stored_file_check", ADD CONSTRAINT "stored_file_check" CHECK ("purpose" in ('attachment', 'expense_photo', 'logo', 'signature', 'stamp', 'document', 'report', 'plan_signature', 'consent_signature') and "mime" in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') and ("mime" <> 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or "purpose" = 'report') and "size" between 1 and 20971520);--> statement-breakpoint
ALTER TABLE "clinical_list_review" DROP CONSTRAINT "clinical_list_review_reviewer_role_check", ADD CONSTRAINT "clinical_list_review_reviewer_role_check" CHECK (case when "list_key" = 'consent_texts' then "reviewer_role" is not null and "reviewer_role" in ('dentist', 'lawyer') when "reviewer_role" is null then "list_key" not in ('drugs', 'rx_templates', 'report_wording') else "reviewer_role" in ('pharmacist', 'doctor') end);--> statement-breakpoint
ALTER TABLE "clinical_document" DROP CONSTRAINT "clinical_document_check", ADD CONSTRAINT "clinical_document_check" CHECK ("kind" in ('prescription', 'sick_leave', 'medical_report', 'referral', 'dental_chart', 'dental_offer', 'dental_consent') and "state" in ('issued', 'cancelled') and "year" between 2000 and 2999 and "sequence" between 1 and 999999 and "version" >= 1 and "replaces_document_id" is distinct from "id" and ("kind" <> 'prescription' or "visit_id" is not null) and ("kind" <> 'dental_offer' or ("state" = 'issued' and "replaces_document_id" is null)) and ("kind" <> 'dental_consent' or "replaces_document_id" is null));--> statement-breakpoint
ALTER TABLE "clinical_document" DROP CONSTRAINT "clinical_document_signing_check", ADD CONSTRAINT "clinical_document_signing_check" CHECK ("signing" in ('hand', 'image') and case "kind" when 'dental_consent' then "signing" = 'hand' else ("signing" = 'image') = ("signature_file_id" is not null) end and ("signing" = 'image' or "stamp_file_id" is null) and ("signature_file_id" is null) = ("signature_clean" is null) and ("stamp_file_id" is null) = ("stamp_clean" is null));--> statement-breakpoint
ALTER TABLE "document_counter" DROP CONSTRAINT "document_counter_check", ADD CONSTRAINT "document_counter_check" CHECK ("kind" in ('prescription', 'sick_leave', 'medical_report', 'referral', 'dental_chart', 'dental_offer', 'dental_consent') and "year" between 2000 and 2999 and "last" between 1 and 999999);