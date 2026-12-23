CREATE TABLE "history_item" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"patient_id" uuid NOT NULL,
	"from_patient_id" uuid,
	"joined_at" timestamp with time zone,
	"type" text NOT NULL,
	"fields" jsonb NOT NULL,
	"flagged" boolean DEFAULT false NOT NULL,
	"source" text DEFAULT 'clinic' NOT NULL,
	"recorded_by" uuid NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"saved_by" uuid NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	"confirmed_by" uuid,
	"confirmed_at" timestamp with time zone,
	"ended_on" date,
	"ended_by" uuid,
	"ended_at" timestamp with time zone,
	"ended_reason" text,
	"combined_into_id" uuid,
	"revisions" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "history_item_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "history_item_check" CHECK ("type" in ('allergy', 'chronic', 'medication', 'surgery', 'family', 'social', 'pregnancy', 'no_known_allergy') and "source" in ('clinic', 'self_reported') and "version" >= 1 and "revisions" >= 0 and "combined_into_id" is distinct from "id"),
	CONSTRAINT "history_item_fields_check" CHECK (jsonb_typeof("fields") = 'object' and char_length("fields"::text) <= 4000),
	CONSTRAINT "history_item_confirmed_check" CHECK (num_nulls("confirmed_by", "confirmed_at") in (0, 2)),
	CONSTRAINT "history_item_ended_check" CHECK (num_nulls("ended_on", "ended_by", "ended_at") in (0, 3) and case when "ended_on" is null then "ended_reason" is null when "type" = 'no_known_allergy' then char_length(coalesce("ended_reason", '')) <= 200 else char_length(coalesce("ended_reason", '')) between 1 and 200 end)
);
--> statement-breakpoint
CREATE TABLE "history_item_revision" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"item_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"fields" jsonb NOT NULL,
	"flagged" boolean NOT NULL,
	"saved_by" uuid NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	"replaced_by" uuid NOT NULL,
	"replaced_at" timestamp with time zone NOT NULL,
	CONSTRAINT "history_item_revision_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "history_item_revision_tenant_id_item_id_version_key" UNIQUE("tenant_id","item_id","version"),
	CONSTRAINT "history_item_revision_check" CHECK ("version" >= 1 and jsonb_typeof("fields") = 'object' and char_length("fields"::text) <= 4000)
);
--> statement-breakpoint
CREATE TABLE "history_review" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"patient_id" uuid NOT NULL,
	"reviewed_on" date NOT NULL,
	"reviewed_by" uuid NOT NULL,
	"reviewed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "history_review_pkey" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "chart_problem" ADD COLUMN "combined_into_id" uuid;--> statement-breakpoint
ALTER TABLE "visit" ADD COLUMN "from_patient_id" uuid;--> statement-breakpoint
CREATE INDEX "history_item_tenant_id_patient_id_idx" ON "history_item" ("tenant_id","patient_id");--> statement-breakpoint
CREATE UNIQUE INDEX "history_item_tenant_id_patient_id_no_known_allergy_key" ON "history_item" ("tenant_id","patient_id") WHERE "type" = 'no_known_allergy' and "ended_on" is null and "combined_into_id" is null;--> statement-breakpoint
CREATE INDEX "history_review_tenant_id_patient_id_reviewed_at_idx" ON "history_review" ("tenant_id","patient_id","reviewed_at");--> statement-breakpoint
ALTER TABLE "chart_problem" ADD CONSTRAINT "chart_problem_combined_into_fk" FOREIGN KEY ("tenant_id","combined_into_id") REFERENCES "chart_problem"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "history_item" ADD CONSTRAINT "history_item_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "history_item" ADD CONSTRAINT "history_item_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "history_item" ADD CONSTRAINT "history_item_from_patient_fk" FOREIGN KEY ("tenant_id","from_patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "history_item" ADD CONSTRAINT "history_item_combined_into_fk" FOREIGN KEY ("tenant_id","combined_into_id") REFERENCES "history_item"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "history_item_revision" ADD CONSTRAINT "history_item_revision_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "history_item_revision" ADD CONSTRAINT "history_item_revision_item_fk" FOREIGN KEY ("tenant_id","item_id") REFERENCES "history_item"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "history_review" ADD CONSTRAINT "history_review_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "history_review" ADD CONSTRAINT "history_review_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_from_patient_fk" FOREIGN KEY ("tenant_id","from_patient_id") REFERENCES "patient"("tenant_id","id");