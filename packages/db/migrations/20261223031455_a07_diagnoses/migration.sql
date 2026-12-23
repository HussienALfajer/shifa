CREATE TABLE "chart_problem" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"patient_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"code" text,
	"list_version" text,
	"text" text,
	"laterality" text,
	"certainty" text NOT NULL,
	"from_visit_id" uuid NOT NULL,
	"since" date NOT NULL,
	"resolved_on" date,
	"resolved_by" uuid,
	"resolved_at" timestamp with time zone,
	"resolved_note" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chart_problem_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "chart_problem_named_check" CHECK (case "kind" when 'list' then "code" ~ '^[A-Z][0-9]{2}(\.[0-9])?$' and char_length("list_version") between 1 and 20 and "text" is null when 'free_text' then "code" is null and "list_version" is null and char_length("text") between 1 and 200 else false end is true),
	CONSTRAINT "chart_problem_qualified_check" CHECK (("laterality" is null or "laterality" in ('right', 'left', 'both')) and "certainty" in ('confirmed', 'provisional')),
	CONSTRAINT "chart_problem_resolved_check" CHECK (num_nulls("resolved_on", "resolved_by", "resolved_at") in (0, 3) and ("resolved_note" is null or "resolved_on" is not null) and char_length("resolved_note") <= 200 and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "clinical_list_change" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"list_key" text NOT NULL,
	"seq" integer NOT NULL,
	"action" text NOT NULL,
	"version" text NOT NULL,
	"reason" text NOT NULL,
	"changed_by" uuid NOT NULL,
	"changed_by_name" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "clinical_list_change_list_key_seq_key" UNIQUE("list_key","seq"),
	CONSTRAINT "clinical_list_change_list_key_check" CHECK ("list_key" in ('diagnoses', 'allergens', 'phrases', 'vital_ranges')),
	CONSTRAINT "clinical_list_change_action_check" CHECK ("action" in ('enable', 'hide')),
	CONSTRAINT "clinical_list_change_check" CHECK ("seq" >= 1 and char_length("version") between 1 and 20 and char_length("reason") between 10 and 500)
);
--> statement-breakpoint
CREATE TABLE "clinical_list_review" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"list_key" text NOT NULL,
	"version" text NOT NULL,
	"reviewer_name" text NOT NULL,
	"reviewed_on" date NOT NULL,
	"note" text,
	"recorded_by" uuid NOT NULL,
	"recorded_by_name" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "clinical_list_review_list_key_version_key" UNIQUE("list_key","version"),
	CONSTRAINT "clinical_list_review_list_key_check" CHECK ("list_key" in ('diagnoses', 'allergens', 'phrases', 'vital_ranges')),
	CONSTRAINT "clinical_list_review_check" CHECK (char_length("version") between 1 and 20 and char_length("reviewer_name") between 1 and 120 and char_length("note") <= 500)
);
--> statement-breakpoint
CREATE TABLE "doctor_diagnosis_favourite" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"member_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"code" text,
	"list_version" text,
	"text" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doctor_diagnosis_favourite_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "doctor_diagnosis_favourite_named_check" CHECK (case "kind" when 'list' then "code" ~ '^[A-Z][0-9]{2}(\.[0-9])?$' and char_length("list_version") between 1 and 20 and "text" is null when 'free_text' then "code" is null and "list_version" is null and char_length("text") between 1 and 200 else false end is true)
);
--> statement-breakpoint
CREATE TABLE "visit_diagnosis" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"code" text,
	"list_version" text,
	"text" text,
	"laterality" text,
	"certainty" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"added_by" uuid NOT NULL,
	"added_at" timestamp with time zone NOT NULL,
	"saved_by" uuid NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	CONSTRAINT "visit_diagnosis_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "visit_diagnosis_named_check" CHECK (case "kind" when 'list' then "code" ~ '^[A-Z][0-9]{2}(\.[0-9])?$' and char_length("list_version") between 1 and 20 and "text" is null when 'free_text' then "code" is null and "list_version" is null and char_length("text") between 1 and 200 else false end is true),
	CONSTRAINT "visit_diagnosis_qualified_check" CHECK (("laterality" is null or "laterality" in ('right', 'left', 'both')) and "certainty" in ('confirmed', 'provisional')),
	CONSTRAINT "visit_diagnosis_check" CHECK ("status" in ('active', 'resolved') and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "visit_diagnosis_revision" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"diagnosis_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"kind" text NOT NULL,
	"code" text,
	"list_version" text,
	"text" text,
	"laterality" text,
	"certainty" text NOT NULL,
	"status" text NOT NULL,
	"saved_by" uuid NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	"removed" boolean NOT NULL,
	"replaced_by" uuid NOT NULL,
	"replaced_at" timestamp with time zone NOT NULL,
	CONSTRAINT "visit_diagnosis_revision_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "visit_diagnosis_revision_tenant_id_diagnosis_version_key" UNIQUE("tenant_id","diagnosis_id","version"),
	CONSTRAINT "visit_diagnosis_revision_check" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE INDEX "chart_problem_tenant_id_patient_id_idx" ON "chart_problem" ("tenant_id","patient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "doctor_diagnosis_favourite_tenant_id_member_id_code_key" ON "doctor_diagnosis_favourite" ("tenant_id","member_id","code") WHERE "code" is not null;--> statement-breakpoint
CREATE INDEX "doctor_diagnosis_favourite_tenant_id_member_id_idx" ON "doctor_diagnosis_favourite" ("tenant_id","member_id");--> statement-breakpoint
CREATE INDEX "visit_diagnosis_tenant_id_visit_id_idx" ON "visit_diagnosis" ("tenant_id","visit_id");--> statement-breakpoint
CREATE UNIQUE INDEX "visit_diagnosis_tenant_id_visit_id_code_key" ON "visit_diagnosis" ("tenant_id","visit_id","code") WHERE "code" is not null;--> statement-breakpoint
CREATE INDEX "visit_diagnosis_tenant_id_added_by_added_at_idx" ON "visit_diagnosis" ("tenant_id","added_by","added_at");--> statement-breakpoint
CREATE INDEX "visit_diagnosis_revision_tenant_id_visit_id_idx" ON "visit_diagnosis_revision" ("tenant_id","visit_id");--> statement-breakpoint
ALTER TABLE "chart_problem" ADD CONSTRAINT "chart_problem_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "chart_problem" ADD CONSTRAINT "chart_problem_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "chart_problem" ADD CONSTRAINT "chart_problem_visit_fk" FOREIGN KEY ("tenant_id","from_visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_diagnosis_favourite" ADD CONSTRAINT "doctor_diagnosis_favourite_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "doctor_diagnosis_favourite" ADD CONSTRAINT "doctor_diagnosis_favourite_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_diagnosis" ADD CONSTRAINT "visit_diagnosis_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit_diagnosis" ADD CONSTRAINT "visit_diagnosis_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_diagnosis_revision" ADD CONSTRAINT "visit_diagnosis_revision_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit_diagnosis_revision" ADD CONSTRAINT "visit_diagnosis_revision_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add'));