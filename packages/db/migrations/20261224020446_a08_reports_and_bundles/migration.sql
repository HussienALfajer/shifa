CREATE TABLE "plan_bundle" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"member_id" uuid NOT NULL,
	"name" text NOT NULL,
	"match_key" text NOT NULL,
	"shared" boolean NOT NULL,
	"diagnoses" jsonb NOT NULL,
	"lines" jsonb NOT NULL,
	"advice" text,
	"follow_up" text,
	"use_count" integer DEFAULT 0 NOT NULL,
	"last_used_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "plan_bundle_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "plan_bundle_check" CHECK (char_length("name") between 1 and 80 and char_length("match_key") between 1 and 200 and "version" >= 1 and "use_count" >= 0 and ("use_count" = 0) = ("last_used_at" is null)),
	CONSTRAINT "plan_bundle_parts_check" CHECK (jsonb_typeof("diagnoses") = 'array' and jsonb_array_length("diagnoses") <= 10 and octet_length("diagnoses"::text) <= 32768 and jsonb_typeof("lines") = 'array' and jsonb_array_length("lines") <= 15 and octet_length("lines"::text) <= 65536 and ("advice" is null or char_length("advice") between 1 and 2000) and ("follow_up" is null or "follow_up" in ('1w', '2w', '1m', '3m'))),
	CONSTRAINT "plan_bundle_any_check" CHECK (jsonb_array_length("diagnoses") + jsonb_array_length("lines") + num_nonnulls("advice", "follow_up") > 0)
);
--> statement-breakpoint
CREATE TABLE "plan_bundle_application" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"bundle_id" uuid NOT NULL,
	"bundle_name" text NOT NULL,
	"diagnosis_ids" uuid[] NOT NULL,
	"plan_added" text,
	"prescription_id" uuid,
	"prescription_begun" boolean DEFAULT false NOT NULL,
	"lines" jsonb NOT NULL,
	"follow_up" text,
	"follow_up_on" date,
	"applied_at" timestamp with time zone NOT NULL,
	"applied_by" uuid NOT NULL,
	"undone_at" timestamp with time zone,
	"undone_by" uuid,
	CONSTRAINT "plan_bundle_application_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "plan_bundle_application_check" CHECK (char_length("bundle_name") between 1 and 80 and cardinality("diagnosis_ids") <= 10 and jsonb_typeof("lines") = 'array' and jsonb_array_length("lines") <= 15 and (jsonb_array_length("lines") = 0) = ("prescription_id" is null) and ("prescription_id" is not null or not "prescription_begun") and ("plan_added" is null or char_length("plan_added") between 1 and 2010) and ("follow_up" is null) = ("follow_up_on" is null) and ("follow_up" is null or "follow_up" in ('1w', '2w', '1m', '3m')) and ("undone_at" is null) = ("undone_by" is null))
);
--> statement-breakpoint
CREATE TABLE "report_draft" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"member_id" uuid NOT NULL,
	"patient_id" uuid NOT NULL,
	"visit_id" uuid,
	"branch_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"template_url" text NOT NULL,
	"template_version" integer NOT NULL,
	"answers" jsonb NOT NULL,
	"state" text DEFAULT 'draft' NOT NULL,
	"replaces_document_id" uuid,
	"document_id" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"created_by" uuid NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"updated_by" uuid NOT NULL,
	CONSTRAINT "report_draft_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "report_draft_check" CHECK ("kind" in ('sick_leave', 'medical_report', 'referral') and "state" in ('draft', 'issued') and ("state" = 'issued') = ("document_id" is not null) and "template_version" >= 1 and "version" >= 1),
	CONSTRAINT "report_draft_answers_check" CHECK (jsonb_typeof("answers") = 'array' and jsonb_array_length("answers") <= 20 and octet_length("answers"::text) <= 131072)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "plan_bundle_tenant_id_member_id_match_key_key" ON "plan_bundle" ("tenant_id","member_id","match_key");--> statement-breakpoint
CREATE INDEX "plan_bundle_tenant_id_shared_idx" ON "plan_bundle" ("tenant_id") WHERE "shared";--> statement-breakpoint
CREATE INDEX "plan_bundle_application_tenant_id_visit_id_applied_at_idx" ON "plan_bundle_application" ("tenant_id","visit_id","applied_at");--> statement-breakpoint
CREATE INDEX "report_draft_tenant_id_patient_id_member_id_idx" ON "report_draft" ("tenant_id","patient_id","member_id");--> statement-breakpoint
CREATE INDEX "report_draft_tenant_id_visit_id_idx" ON "report_draft" ("tenant_id","visit_id") WHERE "visit_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "report_draft_tenant_id_document_id_key" ON "report_draft" ("tenant_id","document_id") WHERE "document_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "report_draft_tenant_id_replaces_document_id_key" ON "report_draft" ("tenant_id","replaces_document_id") WHERE "replaces_document_id" is not null;--> statement-breakpoint
ALTER TABLE "plan_bundle" ADD CONSTRAINT "plan_bundle_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "plan_bundle" ADD CONSTRAINT "plan_bundle_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "plan_bundle_application" ADD CONSTRAINT "plan_bundle_application_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "plan_bundle_application" ADD CONSTRAINT "plan_bundle_application_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "report_draft" ADD CONSTRAINT "report_draft_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "report_draft" ADD CONSTRAINT "report_draft_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "report_draft" ADD CONSTRAINT "report_draft_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "report_draft" ADD CONSTRAINT "report_draft_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "report_draft" ADD CONSTRAINT "report_draft_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "report_draft" ADD CONSTRAINT "report_draft_document_fk" FOREIGN KEY ("tenant_id","document_id") REFERENCES "clinical_document"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "report_draft" ADD CONSTRAINT "report_draft_replaces_fk" FOREIGN KEY ("tenant_id","replaces_document_id") REFERENCES "clinical_document"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add', 'attachment_add', 'clinic_drug_add', 'prescription_add', 'prescription_save', 'prescription_issue', 'document_cancel', 'document_recover', 'rx_template_add', 'report_add', 'report_issue', 'bundle_add', 'bundle_copy', 'bundle_apply'));--> statement-breakpoint
ALTER TABLE "clinical_document" DROP CONSTRAINT "clinical_document_content_check", ADD CONSTRAINT "clinical_document_content_check" CHECK (jsonb_typeof("content") = 'object' and octet_length("content"::text) <= 524288);