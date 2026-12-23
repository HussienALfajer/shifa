CREATE TABLE "clinical_setup" (
	"tenant_id" uuid PRIMARY KEY,
	"version" integer DEFAULT 0 NOT NULL,
	"ranges_version" text NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clinical_setup_check" CHECK ("version" >= 0 and char_length("ranges_version") between 1 and 20)
);
--> statement-breakpoint
CREATE TABLE "vital_range" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"vital" text NOT NULL,
	"age_band" text NOT NULL,
	"low" numeric(4,1),
	"high" numeric(4,1),
	"set_by" uuid NOT NULL,
	"set_at" timestamp with time zone NOT NULL,
	CONSTRAINT "vital_range_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "vital_range_tenant_id_vital_age_band_key" UNIQUE("tenant_id","vital","age_band"),
	CONSTRAINT "vital_range_check" CHECK ("vital" in ('systolic', 'diastolic', 'pulse', 'temperature', 'spo2', 'bmi') and "age_band" in ('infant', 'child', 'adult') and ("vital" <> 'bmi' or "age_band" = 'adult')),
	CONSTRAINT "vital_range_bounds_check" CHECK (("low" is null) = ("high" is null) and ("low" is null or "low" <= "high"))
);
--> statement-breakpoint
CREATE TABLE "vital_set" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"taken_at" timestamp with time zone NOT NULL,
	"systolic" numeric(3,0),
	"diastolic" numeric(3,0),
	"pulse" numeric(3,0),
	"temperature" numeric(3,1),
	"weight" numeric(4,1),
	"height" numeric(3,0),
	"spo2" numeric(3,0),
	"bmi" numeric(6,1),
	"bmi_formula_version" integer,
	"bmi_category" text,
	"age_band" text NOT NULL,
	"marks" jsonb NOT NULL,
	"range_source" text NOT NULL,
	"range_version" text NOT NULL,
	"synced_late" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"recorded_by" uuid NOT NULL,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vital_set_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "vital_set_values_check" CHECK (num_nonnulls("systolic", "diastolic", "pulse", "temperature", "weight", "height", "spo2") >= 1),
	CONSTRAINT "vital_set_bmi_check" CHECK (("bmi" is null) = ("bmi_formula_version" is null) and ("bmi" is null or ("weight" is not null and "height" is not null)) and ("bmi_category" is null or ("bmi" is not null and "age_band" = 'adult' and "bmi_category" in ('underweight', 'normal', 'overweight', 'obese')))),
	CONSTRAINT "vital_set_age_band_check" CHECK ("age_band" in ('infant', 'child', 'adult')),
	CONSTRAINT "vital_set_marks_check" CHECK (jsonb_typeof("marks") = 'object' and octet_length("marks"::text) <= 512),
	CONSTRAINT "vital_set_range_check" CHECK ("range_source" in ('platform', 'clinic') and char_length("range_version") between 1 and 20),
	CONSTRAINT "vital_set_version_check" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "vital_set_revision" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"vital_set_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"taken_at" timestamp with time zone NOT NULL,
	"systolic" numeric(3,0),
	"diastolic" numeric(3,0),
	"pulse" numeric(3,0),
	"temperature" numeric(3,1),
	"weight" numeric(4,1),
	"height" numeric(3,0),
	"spo2" numeric(3,0),
	"bmi" numeric(6,1),
	"bmi_formula_version" integer,
	"bmi_category" text,
	"age_band" text NOT NULL,
	"marks" jsonb NOT NULL,
	"range_source" text NOT NULL,
	"range_version" text NOT NULL,
	"saved_by" uuid NOT NULL,
	"replaced_by" uuid NOT NULL,
	"replaced_at" timestamp with time zone NOT NULL,
	CONSTRAINT "vital_set_revision_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "vital_set_revision_tenant_id_vital_set_id_version_key" UNIQUE("tenant_id","vital_set_id","version"),
	CONSTRAINT "vital_set_revision_version_check" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE INDEX "audit_event_tenant_id_at_clinical_settings_idx" ON "audit_event" ("tenant_id","at","id") WHERE "event" = 'clinical.settings_changed';--> statement-breakpoint
CREATE INDEX "vital_set_tenant_id_visit_id_taken_at_idx" ON "vital_set" ("tenant_id","visit_id","taken_at");--> statement-breakpoint
ALTER TABLE "clinical_setup" ADD CONSTRAINT "clinical_setup_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "vital_range" ADD CONSTRAINT "vital_range_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "vital_set" ADD CONSTRAINT "vital_set_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "vital_set" ADD CONSTRAINT "vital_set_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "vital_set_revision" ADD CONSTRAINT "vital_set_revision_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "vital_set_revision" ADD CONSTRAINT "vital_set_revision_vital_set_fk" FOREIGN KEY ("tenant_id","vital_set_id") REFERENCES "vital_set"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct'));