CREATE TABLE "patient_app_setup" (
	"tenant_id" uuid PRIMARY KEY,
	"prescription" boolean NOT NULL,
	"sick_leave" boolean NOT NULL,
	"medical_report" boolean NOT NULL,
	"referral" boolean NOT NULL,
	"near_default" integer NOT NULL,
	"self_check_in" boolean NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"last_command_id" uuid,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_app_setup_check" CHECK ("near_default" in (2, 3, 5, 10) and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "patient_release" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"subject" text NOT NULL,
	"document_id" uuid,
	"attachment_id" uuid,
	"visit_id" uuid,
	"state" text NOT NULL,
	"how" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"by" uuid NOT NULL,
	"checked_at" timestamp with time zone,
	CONSTRAINT "patient_release_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "patient_release_check" CHECK ("state" in ('hidden', 'shown', 'withdrawn') and "how" in ('by_itself', 'by_doctor') and "version" >= 1 and ("subject" = 'document' or "how" = 'by_doctor') and ("checked_at" is null or ("subject" = 'summary' and "state" = 'shown'))),
	CONSTRAINT "patient_release_subject_check" CHECK ("subject" in ('document', 'attachment', 'summary') and ("subject" = 'document') = ("document_id" is not null) and ("subject" = 'attachment') = ("attachment_id" is not null) and ("subject" = 'summary') = ("visit_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "patient_release_version" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"release_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"state" text NOT NULL,
	"how" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"by" uuid NOT NULL,
	"found" text,
	"todo" text,
	"follow_up" text,
	CONSTRAINT "patient_release_version_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "patient_release_version_check" CHECK ("state" in ('hidden', 'shown', 'withdrawn') and "how" in ('by_itself', 'by_doctor') and "version" >= 1),
	CONSTRAINT "patient_release_version_text_check" CHECK (num_nulls("found", "todo", "follow_up") in (0, 3) and ("found" is null or char_length("found") + char_length("todo") + char_length("follow_up") between 1 and 1000))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "patient_release_tenant_id_document_id_key" ON "patient_release" ("tenant_id","document_id") WHERE "document_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "patient_release_tenant_id_attachment_id_key" ON "patient_release" ("tenant_id","attachment_id") WHERE "attachment_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "patient_release_tenant_id_visit_id_key" ON "patient_release" ("tenant_id","visit_id") WHERE "visit_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "patient_release_version_tenant_id_release_id_version_key" ON "patient_release_version" ("tenant_id","release_id","version");--> statement-breakpoint
ALTER TABLE "patient_app_setup" ADD CONSTRAINT "patient_app_setup_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "patient_release" ADD CONSTRAINT "patient_release_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "patient_release" ADD CONSTRAINT "patient_release_document_fk" FOREIGN KEY ("tenant_id","document_id") REFERENCES "clinical_document"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "patient_release" ADD CONSTRAINT "patient_release_attachment_fk" FOREIGN KEY ("tenant_id","attachment_id") REFERENCES "attachment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "patient_release" ADD CONSTRAINT "patient_release_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "patient_release_version" ADD CONSTRAINT "patient_release_version_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "patient_release_version" ADD CONSTRAINT "patient_release_version_release_fk" FOREIGN KEY ("tenant_id","release_id") REFERENCES "patient_release"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add', 'attachment_add', 'clinic_drug_add', 'prescription_add', 'prescription_save', 'prescription_issue', 'document_cancel', 'document_recover', 'rx_template_add', 'report_add', 'report_issue', 'bundle_add', 'bundle_copy', 'bundle_apply', 'follow_up_plan', 'release_document', 'release_attachment', 'release_summary', 'release_withdraw'));