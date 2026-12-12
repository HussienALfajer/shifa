CREATE TABLE "billing_command" (
	"tenant_id" uuid,
	"id" uuid,
	"kind" text NOT NULL,
	"target_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"device_time" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "billing_command_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "billing_command_kind_check" CHECK ("kind" in ('invoice_open', 'invoice_issue'))
);
--> statement-breakpoint
CREATE TABLE "invoice" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"patient_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"doctor_member_id" uuid NOT NULL,
	"appointment_id" uuid,
	"state" text DEFAULT 'draft' NOT NULL,
	"currency" text NOT NULL,
	"currency_chosen" boolean DEFAULT false NOT NULL,
	"currency_lock" text,
	"number_year" integer,
	"number" integer,
	"provisional_number" integer,
	"discount_kind" text,
	"discount_value" numeric,
	"discount_reason_code" text,
	"discount_approved_by" uuid,
	"subtotal_minor" bigint DEFAULT 0 NOT NULL,
	"discount_minor" bigint DEFAULT 0 NOT NULL,
	"total_minor" bigint DEFAULT 0 NOT NULL,
	"paid_minor" bigint DEFAULT 0 NOT NULL,
	"base_currency" text NOT NULL,
	"base_total_minor" bigint,
	"base_rate_id" uuid,
	"base_rate" numeric,
	"version" integer DEFAULT 0 NOT NULL,
	"issued_at" timestamp with time zone,
	"issued_by" uuid,
	"voided_at" timestamp with time zone,
	"voided_by" uuid,
	"void_reason_code" text,
	"void_note" text,
	"replaced_by_id" uuid,
	"replaces_id" uuid,
	"created_by" uuid NOT NULL,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invoice_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "invoice_tenant_id_number_key" UNIQUE("tenant_id","number_year","number"),
	CONSTRAINT "invoice_state_check" CHECK ("state" in ('draft', 'issued', 'partly_paid', 'paid', 'voided')),
	CONSTRAINT "invoice_currency_check" CHECK ("currency" in ('SYP', 'TRY', 'USD') and "base_currency" in ('SYP', 'TRY', 'USD')),
	CONSTRAINT "invoice_lock_check" CHECK ("currency_lock" is null or "currency_lock" in ('payment', 'deposit')),
	CONSTRAINT "invoice_number_check" CHECK (("number" is null) = ("number_year" is null) and ("number" is null or "number" > 0) and (("number" is null) = ("state" = 'draft' or ("state" = 'voided' and "issued_at" is null)))),
	CONSTRAINT "invoice_discount_check" CHECK (("discount_kind" is null) = ("discount_value" is null) and ("discount_kind" is null or "discount_kind" in ('amount', 'percent')) and ("discount_value" is null or "discount_value" >= 0) and ("discount_reason_code" is null or "discount_reason_code" in ('humanitarian', 'relative_or_staff', 'price_correction', 'other'))),
	CONSTRAINT "invoice_amounts_check" CHECK ("subtotal_minor" >= 0 and "discount_minor" >= 0 and "total_minor" >= 0 and "paid_minor" >= 0 and "total_minor" = "subtotal_minor" - "discount_minor" and ("base_total_minor" is null or "base_total_minor" >= 0) and ("base_rate" is null or "base_rate" > 0)),
	CONSTRAINT "invoice_issued_check" CHECK (("issued_at" is null) = ("issued_by" is null) and ("state" = 'draft') = ("issued_at" is null and "voided_at" is null)),
	CONSTRAINT "invoice_void_check" CHECK (("state" = 'voided') = ("voided_at" is not null) and ("voided_at" is null) = ("voided_by" is null) and ("voided_at" is null) = ("void_reason_code" is null) and ("void_reason_code" is null or "void_reason_code" in ('wrong_service', 'wrong_patient', 'wrong_doctor', 'duplicate', 'other')) and ("void_note" is null or char_length("void_note") between 1 and 200)),
	CONSTRAINT "invoice_version_check" CHECK ("version" >= 0)
);
--> statement-breakpoint
CREATE TABLE "invoice_counter" (
	"tenant_id" uuid,
	"year" integer,
	"last_number" integer NOT NULL,
	CONSTRAINT "invoice_counter_pkey" PRIMARY KEY("tenant_id","year"),
	CONSTRAINT "invoice_counter_check" CHECK ("year" between 2000 and 9999 and "last_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "invoice_line" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"invoice_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"service_id" uuid NOT NULL,
	"name" text NOT NULL,
	"source" text NOT NULL,
	"price_source" text NOT NULL,
	"unit_currency" text NOT NULL,
	"unit_price_minor" bigint NOT NULL,
	"quantity" integer NOT NULL,
	"discount_kind" text,
	"discount_value" numeric,
	"gross_minor" bigint NOT NULL,
	"total_minor" bigint NOT NULL,
	"rate_id" uuid,
	"rate" numeric,
	"lab_cost_minor" bigint,
	"doctor_member_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invoice_line_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "invoice_line_codes_check" CHECK ("source" in ('appointment_type', 'price_list', 'frequent') and "price_source" in ('branch', 'clinic') and "unit_currency" in ('SYP', 'TRY', 'USD')),
	CONSTRAINT "invoice_line_amounts_check" CHECK ("position" >= 0 and "quantity" between 1 and 99 and "unit_price_minor" >= 0 and "gross_minor" >= 0 and "total_minor" between 0 and "gross_minor" and ("lab_cost_minor" is null or "lab_cost_minor" >= 0)),
	CONSTRAINT "invoice_line_discount_check" CHECK (("discount_kind" is null) = ("discount_value" is null) and ("discount_kind" is null or "discount_kind" in ('amount', 'percent')) and ("discount_value" is null or "discount_value" >= 0)),
	CONSTRAINT "invoice_line_rate_check" CHECK (("rate_id" is null) = ("rate" is null) and ("rate" is null or "rate" > 0)),
	CONSTRAINT "invoice_line_name_check" CHECK (char_length("name") between 1 and 60)
);
--> statement-breakpoint
CREATE INDEX "billing_command_tenant_id_created_at_idx" ON "billing_command" ("tenant_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "invoice_tenant_id_appointment_id_draft_key" ON "invoice" ("tenant_id","appointment_id") WHERE "state" = 'draft' and "appointment_id" is not null;--> statement-breakpoint
CREATE INDEX "invoice_tenant_id_patient_id_idx" ON "invoice" ("tenant_id","patient_id");--> statement-breakpoint
CREATE INDEX "invoice_tenant_id_branch_id_created_at_idx" ON "invoice" ("tenant_id","branch_id","created_at");--> statement-breakpoint
CREATE INDEX "invoice_tenant_id_appointment_id_idx" ON "invoice" ("tenant_id","appointment_id");--> statement-breakpoint
CREATE INDEX "invoice_line_tenant_id_invoice_id_idx" ON "invoice_line" ("tenant_id","invoice_id");--> statement-breakpoint
CREATE INDEX "invoice_line_tenant_id_service_id_idx" ON "invoice_line" ("tenant_id","service_id");--> statement-breakpoint
ALTER TABLE "billing_command" ADD CONSTRAINT "billing_command_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_doctor_fk" FOREIGN KEY ("tenant_id","doctor_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_appointment_fk" FOREIGN KEY ("tenant_id","appointment_id") REFERENCES "appointment"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_base_rate_fk" FOREIGN KEY ("tenant_id","base_rate_id") REFERENCES "exchange_rate"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_replaced_by_fk" FOREIGN KEY ("tenant_id","replaced_by_id") REFERENCES "invoice"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_replaces_fk" FOREIGN KEY ("tenant_id","replaces_id") REFERENCES "invoice"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice_counter" ADD CONSTRAINT "invoice_counter_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_invoice_fk" FOREIGN KEY ("tenant_id","invoice_id") REFERENCES "invoice"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_service_fk" FOREIGN KEY ("tenant_id","service_id") REFERENCES "service"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_rate_fk" FOREIGN KEY ("tenant_id","rate_id") REFERENCES "exchange_rate"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "invoice_line" ADD CONSTRAINT "invoice_line_doctor_fk" FOREIGN KEY ("tenant_id","doctor_member_id") REFERENCES "membership"("tenant_id","id");