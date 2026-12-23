CREATE TABLE "visit_addendum" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"link_id" text,
	"reason" text NOT NULL,
	"other_reason" text,
	"text" text NOT NULL,
	"author_member_id" uuid NOT NULL,
	"written_at" timestamp with time zone NOT NULL,
	CONSTRAINT "visit_addendum_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "visit_addendum_check" CHECK (("link_id" is null or "link_id" ~ '^[a-z][a-z0-9_]{0,63}$') and "reason" in ('correction', 'late_entry', 'result', 'other') and ("reason" = 'other') = ("other_reason" is not null)),
	CONSTRAINT "visit_addendum_text_check" CHECK (char_length("text") between 1 and 2000 and ("other_reason" is null or char_length("other_reason") between 1 and 80))
);
--> statement-breakpoint
CREATE TABLE "visit_addendum_notice" (
	"tenant_id" uuid,
	"addendum_id" uuid,
	"visit_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"seen_at" timestamp with time zone,
	CONSTRAINT "visit_addendum_notice_pkey" PRIMARY KEY("tenant_id","addendum_id")
);
--> statement-breakpoint
CREATE TABLE "visit_condition" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"diagnosis_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"code" text,
	"list_version" text,
	"text" text,
	"laterality" text,
	"certainty" text NOT NULL,
	"status" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "visit_condition_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "visit_condition_named_check" CHECK (case "kind" when 'list' then "code" ~ '^[A-Z][0-9]{2}(\.[0-9])?$' and char_length("list_version") between 1 and 20 and "text" is null when 'free_text' then "code" is null and "list_version" is null and char_length("text") between 1 and 200 else false end is true),
	CONSTRAINT "visit_condition_qualified_check" CHECK (("laterality" is null or "laterality" in ('right', 'left', 'both')) and "certainty" in ('confirmed', 'provisional')),
	CONSTRAINT "visit_condition_check" CHECK ("status" in ('active', 'resolved'))
);
--> statement-breakpoint
CREATE TABLE "visit_observation" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"vital_set_id" uuid NOT NULL,
	"observed" text NOT NULL,
	"code" text NOT NULL,
	"unit" text NOT NULL,
	"definition_version" text NOT NULL,
	"value" numeric(6,1) NOT NULL,
	"mark" text,
	"observed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "visit_observation_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "visit_observation_check" CHECK ("observed" in ('systolic', 'diastolic', 'pulse', 'temperature', 'weight', 'height', 'spo2', 'bmi') and "code" ~ '^[0-9]{1,7}-[0-9]$' and char_length("unit") between 1 and 20 and char_length("definition_version") between 1 and 20 and ("mark" is null or "mark" in ('normal', 'high', 'low', 'unclassified')))
);
--> statement-breakpoint
CREATE TABLE "visit_service" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"invoice_id" uuid NOT NULL,
	"invoice_line_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"name" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_currency" text NOT NULL,
	"unit_price_minor" bigint NOT NULL,
	"added_by_member_id" uuid,
	CONSTRAINT "visit_service_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "visit_service_check" CHECK ("position" >= 0 and "quantity" >= 1 and "unit_price_minor" >= 0 and "unit_currency" in ('SYP', 'TRY', 'USD') and char_length("name") between 1 and 60)
);
--> statement-breakpoint
ALTER TABLE "visit" ADD COLUMN "signed_by" uuid;--> statement-breakpoint
ALTER TABLE "visit" ADD COLUMN "discarded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "visit" ADD COLUMN "discarded_by" uuid;--> statement-breakpoint
DROP INDEX "visit_tenant_id_appointment_id_key";--> statement-breakpoint
CREATE UNIQUE INDEX "visit_tenant_id_appointment_id_key" ON "visit" ("tenant_id","appointment_id") WHERE "appointment_id" is not null and "discarded_at" is null;--> statement-breakpoint
CREATE INDEX "visit_tenant_id_doctor_member_id_drafts_idx" ON "visit" ("tenant_id","doctor_member_id","created_at") WHERE "state" = 'draft' and "discarded_at" is null;--> statement-breakpoint
CREATE INDEX "visit_addendum_tenant_id_visit_id_idx" ON "visit_addendum" ("tenant_id","visit_id");--> statement-breakpoint
CREATE INDEX "visit_addendum_notice_tenant_id_member_id_unseen_idx" ON "visit_addendum_notice" ("tenant_id","member_id") WHERE "seen_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "visit_condition_tenant_id_diagnosis_id_key" ON "visit_condition" ("tenant_id","diagnosis_id");--> statement-breakpoint
CREATE INDEX "visit_condition_tenant_id_visit_id_idx" ON "visit_condition" ("tenant_id","visit_id");--> statement-breakpoint
CREATE INDEX "visit_condition_tenant_id_code_idx" ON "visit_condition" ("tenant_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "visit_observation_tenant_id_vital_set_id_observed_key" ON "visit_observation" ("tenant_id","vital_set_id","observed");--> statement-breakpoint
CREATE INDEX "visit_observation_tenant_id_visit_id_idx" ON "visit_observation" ("tenant_id","visit_id");--> statement-breakpoint
CREATE INDEX "visit_observation_tenant_id_observed_observed_at_idx" ON "visit_observation" ("tenant_id","observed","observed_at");--> statement-breakpoint
CREATE INDEX "visit_service_tenant_id_visit_id_idx" ON "visit_service" ("tenant_id","visit_id");--> statement-breakpoint
ALTER TABLE "visit_addendum" ADD CONSTRAINT "visit_addendum_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit_addendum" ADD CONSTRAINT "visit_addendum_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_addendum" ADD CONSTRAINT "visit_addendum_author_fk" FOREIGN KEY ("tenant_id","author_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_addendum_notice" ADD CONSTRAINT "visit_addendum_notice_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit_addendum_notice" ADD CONSTRAINT "visit_addendum_notice_addendum_fk" FOREIGN KEY ("tenant_id","addendum_id") REFERENCES "visit_addendum"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_addendum_notice" ADD CONSTRAINT "visit_addendum_notice_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_addendum_notice" ADD CONSTRAINT "visit_addendum_notice_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_condition" ADD CONSTRAINT "visit_condition_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit_condition" ADD CONSTRAINT "visit_condition_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_observation" ADD CONSTRAINT "visit_observation_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit_observation" ADD CONSTRAINT "visit_observation_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_observation" ADD CONSTRAINT "visit_observation_vital_set_fk" FOREIGN KEY ("tenant_id","vital_set_id") REFERENCES "vital_set"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_service" ADD CONSTRAINT "visit_service_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit_service" ADD CONSTRAINT "visit_service_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_service" ADD CONSTRAINT "visit_service_added_by_fk" FOREIGN KEY ("tenant_id","added_by_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_discarded_check" CHECK (("discarded_at" is null) = ("discarded_by" is null) and ("discarded_at" is null or "state" = 'draft'));--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used', 'addendum_add'));--> statement-breakpoint
ALTER TABLE "visit" DROP CONSTRAINT "visit_signed_check", ADD CONSTRAINT "visit_signed_check" CHECK (("state" = 'signed') = ("signed_at" is not null) and ("signed_at" is null) = ("signed_by" is null));