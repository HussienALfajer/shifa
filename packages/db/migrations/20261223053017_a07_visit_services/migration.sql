CREATE TABLE "doctor_hidden_phrase" (
	"user_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"phrase_id" text NOT NULL,
	"hidden_at" timestamp with time zone NOT NULL,
	CONSTRAINT "doctor_hidden_phrase_pkey" PRIMARY KEY("user_id","id"),
	CONSTRAINT "doctor_hidden_phrase_user_id_phrase_id_key" UNIQUE("user_id","phrase_id"),
	CONSTRAINT "doctor_hidden_phrase_check" CHECK ("phrase_id" ~ '^[a-z0-9_:-]{1,80}$')
);
--> statement-breakpoint
CREATE TABLE "doctor_phrase" (
	"user_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"link_id" text NOT NULL,
	"label" text,
	"text" text NOT NULL,
	"position" integer NOT NULL,
	"use_count" integer DEFAULT 0 NOT NULL,
	"last_used_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doctor_phrase_pkey" PRIMARY KEY("user_id","id"),
	CONSTRAINT "doctor_phrase_check" CHECK ("link_id" ~ '^[a-z][a-z0-9_]{0,63}$' and char_length("text") between 1 and 500 and ("label" is null or char_length("label") between 1 and 24)),
	CONSTRAINT "doctor_phrase_counts_check" CHECK ("position" >= 0 and "use_count" >= 0 and "version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "visit_follow_up" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"visit_id" uuid NOT NULL,
	"appointment_id" uuid NOT NULL,
	"booked_by" uuid NOT NULL,
	"booked_at" timestamp with time zone NOT NULL,
	CONSTRAINT "visit_follow_up_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "visit_follow_up_tenant_id_appointment_id_key" UNIQUE("tenant_id","appointment_id")
);
--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "visit_id" uuid;--> statement-breakpoint
ALTER TABLE "invoice_line" ADD COLUMN "added_by_member_id" uuid;--> statement-breakpoint
ALTER TABLE "visit" ADD COLUMN "signed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "visit_section" ADD COLUMN "copied_from_visit_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_tenant_id_visit_id_draft_key" ON "invoice" ("tenant_id","visit_id") WHERE "state" = 'draft' and "visit_id" is not null;--> statement-breakpoint
CREATE INDEX "invoice_tenant_id_visit_id_idx" ON "invoice" ("tenant_id","visit_id");--> statement-breakpoint
CREATE INDEX "visit_follow_up_tenant_id_visit_id_idx" ON "visit_follow_up" ("tenant_id","visit_id");--> statement-breakpoint
ALTER TABLE "doctor_hidden_phrase" ADD CONSTRAINT "doctor_hidden_phrase_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "doctor_phrase" ADD CONSTRAINT "doctor_phrase_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_added_by_fk" FOREIGN KEY ("tenant_id","added_by_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_follow_up" ADD CONSTRAINT "visit_follow_up_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "visit_follow_up" ADD CONSTRAINT "visit_follow_up_visit_fk" FOREIGN KEY ("tenant_id","visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_follow_up" ADD CONSTRAINT "visit_follow_up_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "visit_section" ADD CONSTRAINT "visit_section_copied_from_fk" FOREIGN KEY ("tenant_id","copied_from_visit_id") REFERENCES "visit"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_added_by_check" CHECK (("source" = 'visit') = ("added_by_member_id" is not null));--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_signed_check" CHECK (("state" = 'signed') = ("signed_at" is not null));--> statement-breakpoint
ALTER TABLE "invoice_line" DROP CONSTRAINT "invoice_line_codes_check", ADD CONSTRAINT "invoice_line_codes_check" CHECK ("source" in ('appointment_type', 'price_list', 'frequent', 'visit') and "price_source" in ('branch', 'clinic') and "unit_currency" in ('SYP', 'TRY', 'USD'));--> statement-breakpoint
ALTER TABLE "clinical_command" DROP CONSTRAINT "clinical_command_kind_check", ADD CONSTRAINT "clinical_command_kind_check" CHECK ("kind" in ('visit_open', 'note_save', 'vitals_record', 'vitals_correct', 'diagnosis_add', 'service_add', 'phrase_used'));