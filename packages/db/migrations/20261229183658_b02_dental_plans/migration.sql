CREATE TABLE "dental_answer" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"plan_id" uuid NOT NULL,
	"offer_id" uuid NOT NULL,
	"answers_version" integer NOT NULL,
	"how" text NOT NULL,
	"recorded_by" uuid NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"guardian_name" text,
	"guardian_relation" text,
	"signature_file_id" uuid,
	CONSTRAINT "dental_answer_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_answer_tenant_id_plan_id_answers_version_key" UNIQUE("tenant_id","plan_id","answers_version"),
	CONSTRAINT "dental_answer_check" CHECK ("answers_version" >= 1 and "how" in ('signed', 'spoken', 'app') and ("how" = 'signed') = ("signature_file_id" is not null) and ("guardian_name" is null) = ("guardian_relation" is null) and ("guardian_name" is null or ((char_length("guardian_name") between 1 and 120 and "guardian_name" = btrim("guardian_name")) and "guardian_relation" in ('father', 'mother', 'guardian'))))
);
--> statement-breakpoint
CREATE TABLE "dental_answer_item" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"answer_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"offer_item_id" uuid NOT NULL,
	"answer" text NOT NULL,
	CONSTRAINT "dental_answer_item_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_answer_item_tenant_id_answer_id_item_id_key" UNIQUE("tenant_id","answer_id","item_id"),
	CONSTRAINT "dental_answer_item_check" CHECK ("answer" in ('yes', 'no', 'open'))
);
--> statement-breakpoint
CREATE TABLE "dental_offer" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"plan_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"document_id" uuid NOT NULL,
	"number" text NOT NULL,
	"valid_until" date NOT NULL,
	"phases" jsonb NOT NULL,
	"discounts" jsonb NOT NULL,
	"discount_reason_code" text,
	"discount_approved_by" uuid,
	"discount_pct" numeric NOT NULL,
	"offered_by" uuid NOT NULL,
	"offered_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dental_offer_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_offer_tenant_id_plan_id_version_key" UNIQUE("tenant_id","plan_id","version"),
	CONSTRAINT "dental_offer_tenant_id_plan_id_id_key" UNIQUE("tenant_id","plan_id","id"),
	CONSTRAINT "dental_offer_tenant_id_document_id_key" UNIQUE("tenant_id","document_id"),
	CONSTRAINT "dental_offer_check" CHECK ("version" >= 1 and "number" ~ '^[0-9]{4}-[0-9]{6}$' and jsonb_typeof("phases") = 'array' and jsonb_array_length("phases") between 1 and 10 and jsonb_typeof("discounts") = 'array' and jsonb_array_length("discounts") <= 3),
	CONSTRAINT "dental_offer_discount_check" CHECK ("discount_pct" between 0 and 100 and ("discount_reason_code" is null) = ("discount_approved_by" is null) and ("discount_reason_code" is null or "discount_reason_code" in ('humanitarian', 'relative_or_staff', 'price_correction', 'other')))
);
--> statement-breakpoint
CREATE TABLE "dental_offer_item" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"plan_id" uuid NOT NULL,
	"offer_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"name" text NOT NULL,
	"plain" text NOT NULL,
	"minutes" integer NOT NULL,
	"lab" boolean NOT NULL,
	"consent_kind" text,
	"per" text NOT NULL,
	"record_ids" uuid[] NOT NULL,
	"teeth" integer[] NOT NULL,
	"area" text,
	"phase" integer NOT NULL,
	"position" integer NOT NULL,
	"count" integer NOT NULL,
	"currency" text NOT NULL,
	"unit_price_minor" bigint NOT NULL,
	"price_source" text NOT NULL,
	"discount_kind" text,
	"discount_value" numeric,
	"discount_minor" bigint NOT NULL,
	"part_minor" bigint NOT NULL,
	"net_minor" bigint NOT NULL,
	"choice_id" uuid,
	"recommended" boolean NOT NULL,
	CONSTRAINT "dental_offer_item_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_offer_item_tenant_id_offer_id_item_id_key" UNIQUE("tenant_id","offer_id","item_id"),
	CONSTRAINT "dental_offer_item_tenant_id_plan_id_item_id_id_key" UNIQUE("tenant_id","plan_id","item_id","id"),
	CONSTRAINT "dental_offer_item_check" CHECK (char_length("name") between 1 and 60 and char_length("plain") <= 300 and "minutes" >= 0 and ("consent_kind" is null or "consent_kind" ~ '^[a-z_]{1,40}$') and "per" in ('tooth', 'unit', 'arch', 'quadrant', 'visit', 'mouth') and cardinality("record_ids") <= 16 and cardinality("teeth") <= 32 and ("area" is null or "area" in ('mouth', 'upper', 'lower', 'q1', 'q2', 'q3', 'q4')) and "phase" between 0 and 9 and "position" >= 0 and "count" between 1 and 50 and "price_source" in ('branch', 'clinic') and ("choice_id" is not null or not "recommended")),
	CONSTRAINT "dental_offer_item_money_check" CHECK ("currency" in ('SYP', 'TRY', 'USD') and "unit_price_minor" between 0 and 999999999999999 and "discount_minor" >= 0 and "part_minor" >= 0 and "net_minor" >= 0 and "net_minor" = "unit_price_minor" * "count" - "discount_minor" - "part_minor" and ("discount_kind" is null) = ("discount_value" is null) and ("discount_kind" is null or ("discount_kind" in ('amount', 'percent') and "discount_value" >= 0)) and ("discount_kind" is not null or "discount_minor" = 0))
);
--> statement-breakpoint
CREATE TABLE "dental_plan" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"patient_id" uuid NOT NULL,
	"from_patient_id" uuid,
	"branch_id" uuid NOT NULL,
	"dentist_member_id" uuid NOT NULL,
	"name" text NOT NULL,
	"draft" jsonb,
	"offered" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"answers_version" integer DEFAULT 0 NOT NULL,
	"stopped_at" timestamp with time zone,
	"stopped_by" uuid,
	"stop_reason" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dental_plan_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_plan_check" CHECK (char_length("name") between 1 and 80 and "name" = btrim("name") and "version" >= 1 and "answers_version" >= 0 and "offered" >= 0 and ("offered" > 0 or "draft" is not null)),
	CONSTRAINT "dental_plan_draft_check" CHECK ("draft" is null or (jsonb_typeof("draft") = 'object' and octet_length("draft"::text) <= 131072)),
	CONSTRAINT "dental_plan_stopped_check" CHECK (num_nulls("stopped_at", "stopped_by", "stop_reason") in (0, 3) and ("stop_reason" is null or (char_length("stop_reason") between 1 and 500 and "stop_reason" = btrim("stop_reason"))) and ("stopped_at" is null or "draft" is null or "offered" = 0))
);
--> statement-breakpoint
CREATE TABLE "dental_plan_item" (
	"tenant_id" uuid,
	"id" uuid,
	"plan_id" uuid NOT NULL,
	"offer_item_id" uuid NOT NULL,
	"answer" text DEFAULT 'open' NOT NULL,
	"phase" integer NOT NULL,
	"position" integer NOT NULL,
	"cancelled_at" timestamp with time zone,
	"cancelled_by" uuid,
	"cancel_reason" text,
	"dropped_at" timestamp with time zone,
	"done_on" date,
	CONSTRAINT "dental_plan_item_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "dental_plan_item_check" CHECK ("answer" in ('yes', 'no', 'open') and "phase" between 0 and 9 and "position" >= 0 and ("done_on" is null or "answer" = 'yes') and ("dropped_at" is null or ("answer" <> 'yes' and "cancelled_at" is null))),
	CONSTRAINT "dental_plan_item_cancelled_check" CHECK (num_nulls("cancelled_at", "cancelled_by", "cancel_reason") in (0, 3) and ("cancel_reason" is null or (char_length("cancel_reason") between 1 and 500 and "cancel_reason" = btrim("cancel_reason"))) and ("cancelled_at" is null or "done_on" is null))
);
--> statement-breakpoint
ALTER TABLE "service" ADD COLUMN "dental" jsonb;--> statement-breakpoint
ALTER TABLE "service" ALTER COLUMN "price_minor" DROP NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "service_tenant_id_ready_key_key" ON "service" ("tenant_id",("dental" ->> 'readyKey')) WHERE "dental" ->> 'readyKey' is not null;--> statement-breakpoint
CREATE INDEX "dental_plan_tenant_id_patient_id_idx" ON "dental_plan" ("tenant_id","patient_id");--> statement-breakpoint
CREATE INDEX "dental_plan_tenant_id_dentist_member_id_created_at_idx" ON "dental_plan" ("tenant_id","dentist_member_id","created_at");--> statement-breakpoint
CREATE INDEX "dental_plan_item_tenant_id_plan_id_idx" ON "dental_plan_item" ("tenant_id","plan_id");--> statement-breakpoint
ALTER TABLE "dental_answer" ADD CONSTRAINT "dental_answer_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_answer" ADD CONSTRAINT "dental_answer_offer_fk" FOREIGN KEY ("tenant_id","plan_id","offer_id") REFERENCES "dental_offer"("tenant_id","plan_id","id");--> statement-breakpoint
ALTER TABLE "dental_answer" ADD CONSTRAINT "dental_answer_signature_fk" FOREIGN KEY ("tenant_id","signature_file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_answer_item" ADD CONSTRAINT "dental_answer_item_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_answer_item" ADD CONSTRAINT "dental_answer_item_answer_fk" FOREIGN KEY ("tenant_id","answer_id") REFERENCES "dental_answer"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_answer_item" ADD CONSTRAINT "dental_answer_item_offer_item_fk" FOREIGN KEY ("tenant_id","plan_id","item_id","offer_item_id") REFERENCES "dental_offer_item"("tenant_id","plan_id","item_id","id");--> statement-breakpoint
ALTER TABLE "dental_offer" ADD CONSTRAINT "dental_offer_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_offer" ADD CONSTRAINT "dental_offer_plan_fk" FOREIGN KEY ("tenant_id","plan_id") REFERENCES "dental_plan"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_offer" ADD CONSTRAINT "dental_offer_document_fk" FOREIGN KEY ("tenant_id","document_id") REFERENCES "clinical_document"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_offer_item" ADD CONSTRAINT "dental_offer_item_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_offer_item" ADD CONSTRAINT "dental_offer_item_offer_fk" FOREIGN KEY ("tenant_id","plan_id","offer_id") REFERENCES "dental_offer"("tenant_id","plan_id","id");--> statement-breakpoint
ALTER TABLE "dental_offer_item" ADD CONSTRAINT "dental_offer_item_service_fk" FOREIGN KEY ("tenant_id","service_id") REFERENCES "service"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_plan" ADD CONSTRAINT "dental_plan_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_plan" ADD CONSTRAINT "dental_plan_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_plan" ADD CONSTRAINT "dental_plan_from_patient_fk" FOREIGN KEY ("tenant_id","from_patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_plan" ADD CONSTRAINT "dental_plan_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_plan" ADD CONSTRAINT "dental_plan_dentist_fk" FOREIGN KEY ("tenant_id","dentist_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_plan_item" ADD CONSTRAINT "dental_plan_item_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "dental_plan_item" ADD CONSTRAINT "dental_plan_item_plan_fk" FOREIGN KEY ("tenant_id","plan_id") REFERENCES "dental_plan"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "dental_plan_item" ADD CONSTRAINT "dental_plan_item_offer_item_fk" FOREIGN KEY ("tenant_id","plan_id","id","offer_item_id") REFERENCES "dental_offer_item"("tenant_id","plan_id","item_id","id");--> statement-breakpoint
ALTER TABLE "service" ADD CONSTRAINT "service_dental_check" CHECK (("price_minor" is not null or "dental" is not null) and ("dental" is null or (jsonb_typeof("dental") = 'object' and octet_length("dental"::text) <= 8192)));--> statement-breakpoint
ALTER TABLE "billing_command" DROP CONSTRAINT "billing_command_kind_check", ADD CONSTRAINT "billing_command_kind_check" CHECK ("kind" in ('invoice_open', 'invoice_issue', 'payment', 'deposit', 'refund', 'expense', 'safe_deposit', 'float_adjustment', 'treatments_pick', 'prices_set'));--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add', 'attachment_add', 'clinic_drug_add', 'prescription_add', 'prescription_save', 'prescription_issue', 'document_cancel', 'document_recover', 'rx_template_add', 'report_add', 'report_issue', 'bundle_add', 'bundle_copy', 'bundle_apply', 'follow_up_plan', 'release_document', 'release_attachment', 'release_summary', 'release_withdraw', 'teeth_write', 'teeth_issue', 'release_teeth', 'dental_plan'));--> statement-breakpoint
ALTER TABLE "stored_file" DROP CONSTRAINT "stored_file_check", ADD CONSTRAINT "stored_file_check" CHECK ("purpose" in ('attachment', 'expense_photo', 'logo', 'signature', 'stamp', 'document', 'report', 'plan_signature') and "mime" in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') and ("mime" <> 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or "purpose" = 'report') and "size" between 1 and 20971520);--> statement-breakpoint
ALTER TABLE "clinical_document" DROP CONSTRAINT "clinical_document_check", ADD CONSTRAINT "clinical_document_check" CHECK ("kind" in ('prescription', 'sick_leave', 'medical_report', 'referral', 'dental_chart', 'dental_offer') and "state" in ('issued', 'cancelled') and "year" between 2000 and 2999 and "sequence" between 1 and 999999 and "version" >= 1 and "replaces_document_id" is distinct from "id" and ("kind" <> 'prescription' or "visit_id" is not null) and ("kind" <> 'dental_offer' or ("state" = 'issued' and "replaces_document_id" is null)));--> statement-breakpoint
ALTER TABLE "document_counter" DROP CONSTRAINT "document_counter_check", ADD CONSTRAINT "document_counter_check" CHECK ("kind" in ('prescription', 'sick_leave', 'medical_report', 'referral', 'dental_chart', 'dental_offer') and "year" between 2000 and 2999 and "last" between 1 and 999999);