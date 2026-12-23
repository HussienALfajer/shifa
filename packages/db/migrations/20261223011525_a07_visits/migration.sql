CREATE TABLE "clinical_command" (
	"tenant_id" uuid,
	"id" uuid,
	"kind" text NOT NULL,
	"target_id" uuid NOT NULL,
	"result" jsonb DEFAULT '{}' NOT NULL,
	"user_id" uuid NOT NULL,
	"device_time" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clinical_command_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save')),
	CONSTRAINT "clinical_command_result_check" CHECK (jsonb_typeof("result") = 'object' and octet_length("result"::text) <= 4096)
);
--> statement-breakpoint
CREATE TABLE "visit" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"patient_id" uuid NOT NULL,
	"doctor_member_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"appointment_id" uuid,
	"type_id" uuid NOT NULL,
	"state" text DEFAULT 'draft' NOT NULL,
	"template_url" text NOT NULL,
	"template_version" integer NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "visit_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "visit_state_check" CHECK ("state" in ('draft', 'signed')),
	CONSTRAINT "visit_template_check" CHECK (char_length("template_url") between 1 and 200 and "template_version" >= 1),
	CONSTRAINT "visit_version_check" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "visit_section" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"link_id" text NOT NULL,
	"text" text NOT NULL,
	"version" integer NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	"saved_by" uuid NOT NULL,
	CONSTRAINT "visit_section_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "visit_section_tenant_id_visit_id_link_id_key" UNIQUE("tenant_id","visit_id","link_id"),
	CONSTRAINT "visit_section_check" CHECK ("link_id" ~ '^[a-z][a-z0-9_]{0,63}$' and char_length("text") <= 20000 and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "visit_section_revision" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"link_id" text NOT NULL,
	"version" integer NOT NULL,
	"text" text NOT NULL,
	"saved_at" timestamp with time zone NOT NULL,
	"saved_by" uuid NOT NULL,
	"replaced_at" timestamp with time zone NOT NULL,
	"replaced_by" uuid NOT NULL,
	CONSTRAINT "visit_section_revision_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "visit_section_revision_tenant_id_section_version_key" UNIQUE("tenant_id","visit_id","link_id","version"),
	CONSTRAINT "visit_section_revision_check" CHECK ("link_id" ~ '^[a-z][a-z0-9_]{0,63}$' and char_length("text") <= 20000 and "version" >= 1)
);
--> statement-breakpoint
DROP INDEX "audit_event_tenant_id_target_id_at_chart_viewed_idx";--> statement-breakpoint
CREATE INDEX "audit_event_tenant_id_target_id_at_chart_viewed_idx" ON "audit_event" ("tenant_id","target_id","at") WHERE "event" in ('patient.chart_viewed', 'clinical.visit_viewed', 'clinical.chart_viewed', 'clinical.attachment_opened');--> statement-breakpoint
CREATE INDEX "clinical_command_tenant_id_created_at_idx" ON "clinical_command" ("tenant_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "visit_tenant_id_appointment_id_key" ON "visit" ("tenant_id","appointment_id") WHERE "appointment_id" is not null;--> statement-breakpoint
CREATE INDEX "visit_tenant_id_patient_id_created_at_idx" ON "visit" ("tenant_id","patient_id","created_at");--> statement-breakpoint
ALTER TABLE "clinical_command" ADD CONSTRAINT "clinical_command_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_doctor_fk" FOREIGN KEY ("tenant_id","doctor_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_type_fk" FOREIGN KEY ("tenant_id","type_id") REFERENCES "appointment_type"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_section" ADD CONSTRAINT "visit_section_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit_section" ADD CONSTRAINT "visit_section_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_section_revision" ADD CONSTRAINT "visit_section_revision_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit_section_revision" ADD CONSTRAINT "visit_section_revision_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");