CREATE TABLE "dental_app_answer" (
	"tenant_id" uuid,
	"answer_id" uuid,
	"plan_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"command_id" uuid NOT NULL,
	"body" text NOT NULL,
	"lock" text NOT NULL,
	"handled_at" timestamp with time zone,
	"handled_by" uuid,
	"handled_command_id" uuid,
	CONSTRAINT "dental_app_answer_pkey" PRIMARY KEY("tenant_id","answer_id"),
	CONSTRAINT "dental_app_answer_tenant_id_account_id_command_id_key" UNIQUE("tenant_id","account_id","command_id"),
	CONSTRAINT "dental_app_answer_check" CHECK ("body" ~ '^[0-9a-f]{64}$' and "lock" in ('off', 'proven') and num_nulls("handled_at", "handled_by", "handled_command_id") in (0, 3))
);
--> statement-breakpoint
CREATE TABLE "dental_item_booking" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"plan_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"appointment_id" uuid NOT NULL,
	"booked_by" uuid NOT NULL,
	"booked_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dental_item_booking_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_item_booking_tenant_id_appointment_id_item_id_key" UNIQUE("tenant_id","appointment_id","item_id")
);
--> statement-breakpoint
ALTER TABLE "appointment" ADD COLUMN "duration_minutes" integer;--> statement-breakpoint
ALTER TABLE "patient_release" ADD COLUMN "plan_id" uuid;--> statement-breakpoint
ALTER TABLE "patient_release_version" ADD COLUMN "offer_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "patient_release_tenant_id_plan_id_key" ON "patient_release" ("tenant_id","plan_id") WHERE "plan_id" is not null;--> statement-breakpoint
CREATE INDEX "dental_app_answer_tenant_id_plan_id_idx" ON "dental_app_answer" ("tenant_id","plan_id");--> statement-breakpoint
CREATE INDEX "dental_app_answer_tenant_id_waiting_idx" ON "dental_app_answer" ("tenant_id","plan_id") WHERE "handled_at" is null;--> statement-breakpoint
CREATE INDEX "dental_item_booking_tenant_id_plan_id_idx" ON "dental_item_booking" ("tenant_id","plan_id");--> statement-breakpoint
ALTER TABLE "patient_release" ADD CONSTRAINT "patient_release_plan_fk" FOREIGN KEY ("tenant_id","plan_id") REFERENCES "dental_plan"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "patient_release_version" ADD CONSTRAINT "patient_release_version_offer_fk" FOREIGN KEY ("tenant_id","offer_id") REFERENCES "dental_offer"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_app_answer" ADD CONSTRAINT "dental_app_answer_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_app_answer" ADD CONSTRAINT "dental_app_answer_answer_fk" FOREIGN KEY ("tenant_id","answer_id") REFERENCES "dental_answer"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_app_answer" ADD CONSTRAINT "dental_app_answer_plan_fk" FOREIGN KEY ("tenant_id","plan_id") REFERENCES "dental_plan"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_item_booking" ADD CONSTRAINT "dental_item_booking_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_item_booking" ADD CONSTRAINT "dental_item_booking_item_fk" FOREIGN KEY ("tenant_id","item_id") REFERENCES "dental_plan_item"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_item_booking" ADD CONSTRAINT "dental_item_booking_plan_fk" FOREIGN KEY ("tenant_id","plan_id") REFERENCES "dental_plan"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_item_booking" ADD CONSTRAINT "dental_item_booking_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_duration_check" CHECK ("duration_minutes" is null or "duration_minutes" between 5 and 480);--> statement-breakpoint
ALTER TABLE "patient_release_version" ADD CONSTRAINT "patient_release_version_offer_check" CHECK ("offer_id" is null or ("state" = 'shown' and "mouth" is null and "found" is null));--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add', 'attachment_add', 'clinic_drug_add', 'prescription_add', 'prescription_save', 'prescription_issue', 'document_cancel', 'document_recover', 'rx_template_add', 'report_add', 'report_issue', 'bundle_add', 'bundle_copy', 'bundle_apply', 'follow_up_plan', 'release_document', 'release_attachment', 'release_summary', 'release_withdraw', 'teeth_write', 'teeth_issue', 'release_teeth', 'dental_plan', 'release_plan'));--> statement-breakpoint
ALTER TABLE "patient_release" DROP CONSTRAINT "patient_release_subject_check", ADD CONSTRAINT "patient_release_subject_check" CHECK ("subject" in ('document', 'attachment', 'summary', 'teeth', 'plan') and ("subject" = 'document') = ("document_id" is not null) and ("subject" = 'attachment') = ("attachment_id" is not null) and ("subject" = 'summary') = ("visit_id" is not null) and ("subject" = 'teeth') = ("patient_id" is not null) and ("subject" = 'plan') = ("plan_id" is not null));