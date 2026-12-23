CREATE TABLE "clinic_drug" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"name" text NOT NULL,
	"strength" text,
	"form" text NOT NULL,
	"trade_name" text,
	"group_key" text,
	"match_key" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"archived_at" timestamp with time zone,
	"added_by" uuid NOT NULL,
	"added_at" timestamp with time zone NOT NULL,
	"updated_by" uuid NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "clinic_drug_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "clinic_drug_check" CHECK (char_length("name") between 1 and 120 and char_length("strength") between 1 and 40 and char_length("trade_name") between 1 and 80 and char_length("match_key") between 1 and 400 and "form" ~ '^[a-z_]{2,20}$' and "group_key" ~ '^[a-z][a-z0-9-]{1,39}$' and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "doctor_drug_favourite" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"member_id" uuid NOT NULL,
	"source" text NOT NULL,
	"drug_id" text,
	"clinic_drug_id" uuid,
	"dose" jsonb,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "doctor_drug_favourite_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "doctor_drug_favourite_drug_check" CHECK (("source" = 'platform' and "drug_id" is not null and "clinic_drug_id" is null and "drug_id" ~ '^[a-z0-9-]{1,100}$') or ("source" = 'clinic' and "drug_id" is null and "clinic_drug_id" is not null)),
	CONSTRAINT "doctor_drug_favourite_dose_check" CHECK ("dose" is null or (jsonb_typeof("dose") = 'object' and octet_length("dose"::text) <= 1024))
);
--> statement-breakpoint
ALTER TABLE "clinical_list_review" ADD COLUMN "reviewer_role" text;--> statement-breakpoint
CREATE UNIQUE INDEX "clinic_drug_tenant_id_match_key_form_key" ON "clinic_drug" ("tenant_id","match_key","form") WHERE "archived_at" is null;--> statement-breakpoint
CREATE INDEX "clinic_drug_tenant_id_added_at_idx" ON "clinic_drug" ("tenant_id","added_at");--> statement-breakpoint
CREATE UNIQUE INDEX "doctor_drug_favourite_tenant_id_member_id_drug_id_key" ON "doctor_drug_favourite" ("tenant_id","member_id","drug_id") WHERE "drug_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "doctor_drug_favourite_tenant_id_member_id_clinic_drug_id_key" ON "doctor_drug_favourite" ("tenant_id","member_id","clinic_drug_id") WHERE "clinic_drug_id" is not null;--> statement-breakpoint
CREATE INDEX "doctor_drug_favourite_tenant_id_clinic_drug_id_idx" ON "doctor_drug_favourite" ("tenant_id","clinic_drug_id");--> statement-breakpoint
ALTER TABLE "clinic_drug" ADD CONSTRAINT "clinic_drug_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "doctor_drug_favourite" ADD CONSTRAINT "doctor_drug_favourite_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "doctor_drug_favourite" ADD CONSTRAINT "doctor_drug_favourite_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_drug_favourite" ADD CONSTRAINT "doctor_drug_favourite_clinic_drug_fk" FOREIGN KEY ("tenant_id","clinic_drug_id") REFERENCES "clinic_drug"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_list_review" ADD CONSTRAINT "clinical_list_review_reviewer_role_check" CHECK (("reviewer_role" is not null and "reviewer_role" in ('pharmacist', 'doctor')) or ("reviewer_role" is null and "list_key" not in ('drugs', 'rx_templates', 'report_wording')));--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add', 'attachment_add', 'clinic_drug_add'));--> statement-breakpoint
ALTER TABLE "clinical_list_change" DROP CONSTRAINT "clinical_list_change_list_key_check", ADD CONSTRAINT "clinical_list_change_list_key_check" CHECK ("list_key" in ('diagnoses', 'allergens', 'phrases', 'vital_ranges', 'drugs', 'rx_templates', 'report_wording'));--> statement-breakpoint
ALTER TABLE "clinical_list_review" DROP CONSTRAINT "clinical_list_review_list_key_check", ADD CONSTRAINT "clinical_list_review_list_key_check" CHECK ("list_key" in ('diagnoses', 'allergens', 'phrases', 'vital_ranges', 'drugs', 'rx_templates', 'report_wording'));