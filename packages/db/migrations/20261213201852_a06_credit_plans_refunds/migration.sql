CREATE TABLE "commission_rule" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"member_id" uuid NOT NULL,
	"pct" numeric NOT NULL,
	"effective_from" date NOT NULL,
	"lab_mode" text NOT NULL,
	"lab_pct" numeric,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "commission_rule_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "commission_rule_member_id_effective_from_key" UNIQUE("tenant_id","member_id","effective_from"),
	CONSTRAINT "commission_rule_check" CHECK ("pct" between 0 and 100 and "lab_mode" in ('off', 'full', 'percent') and (("lab_mode" = 'percent') = ("lab_pct" is not null)) and ("lab_pct" is null or "lab_pct" between 0 and 100))
);
--> statement-breakpoint
CREATE TABLE "installment" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"plan_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"due_date" date NOT NULL,
	"amount_minor" bigint NOT NULL,
	"retired_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "installment_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "installment_amounts_check" CHECK ("position" >= 0 and "amount_minor" > 0)
);
--> statement-breakpoint
CREATE TABLE "installment_plan" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"invoice_id" uuid NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"down_payment_minor" bigint NOT NULL,
	"paid_before_minor" bigint NOT NULL,
	"created_by" uuid NOT NULL,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "installment_plan_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "installment_plan_tenant_id_invoice_id_key" UNIQUE("tenant_id","invoice_id"),
	CONSTRAINT "installment_plan_amounts_check" CHECK ("version" >= 1 and "down_payment_minor" >= 0 and "paid_before_minor" >= 0)
);
--> statement-breakpoint
CREATE TABLE "patient_credit_entry" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"patient_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"source" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"base_currency" text NOT NULL,
	"receipt_id" uuid,
	"invoice_id" uuid,
	"source_currency" text,
	"source_minor" bigint,
	"rate" numeric,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_credit_entry_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "patient_credit_entry_codes_check" CHECK ("source" in ('receipt_residue', 'deposit', 'deposit_excess', 'refund_to_credit', 'merged_in', 'applied', 'refunded', 'merged_out') and "base_currency" in ('SYP', 'TRY', 'USD') and ("source_currency" is null or "source_currency" in ('SYP', 'TRY', 'USD'))),
	CONSTRAINT "patient_credit_entry_sign_check" CHECK (("source" in ('receipt_residue', 'deposit', 'deposit_excess', 'refund_to_credit', 'merged_in') and "amount_minor" > 0) or ("source" in ('applied', 'refunded', 'merged_out') and "amount_minor" < 0)),
	CONSTRAINT "patient_credit_entry_source_check" CHECK (("source_currency" is null) = ("source_minor" is null) and ("source_minor" is null or "source_minor" > 0) and ("rate" is null or "rate" > 0)),
	CONSTRAINT "patient_credit_entry_receipt_check" CHECK (("source" in ('merged_in', 'merged_out')) = ("receipt_id" is null))
);
--> statement-breakpoint
ALTER TABLE "receipt" ADD COLUMN "reason_code" text;--> statement-breakpoint
ALTER TABLE "receipt" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "receipt" ADD COLUMN "refunds_receipt_id" uuid;--> statement-breakpoint
ALTER TABLE "receipt_line" ADD COLUMN "credit" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "receipt" ALTER COLUMN "session_id" DROP NOT NULL;--> statement-breakpoint
CREATE INDEX "installment_tenant_id_plan_id_idx" ON "installment" ("tenant_id","plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "installment_tenant_id_plan_id_position_key" ON "installment" ("tenant_id","plan_id","position") WHERE "retired_at" is null;--> statement-breakpoint
CREATE INDEX "patient_credit_entry_tenant_id_patient_id_idx" ON "patient_credit_entry" ("tenant_id","patient_id");--> statement-breakpoint
CREATE INDEX "patient_credit_entry_tenant_id_receipt_id_idx" ON "patient_credit_entry" ("tenant_id","receipt_id");--> statement-breakpoint
CREATE INDEX "patient_credit_entry_tenant_id_invoice_id_idx" ON "patient_credit_entry" ("tenant_id","invoice_id");--> statement-breakpoint
ALTER TABLE "commission_rule" ADD CONSTRAINT "commission_rule_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "commission_rule" ADD CONSTRAINT "commission_rule_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "installment" ADD CONSTRAINT "installment_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "installment" ADD CONSTRAINT "installment_plan_fk" FOREIGN KEY ("tenant_id","plan_id") REFERENCES "installment_plan"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "installment_plan" ADD CONSTRAINT "installment_plan_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "installment_plan" ADD CONSTRAINT "installment_plan_invoice_fk" FOREIGN KEY ("tenant_id","invoice_id") REFERENCES "invoice"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "patient_credit_entry" ADD CONSTRAINT "patient_credit_entry_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "patient_credit_entry" ADD CONSTRAINT "patient_credit_entry_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "patient_credit_entry" ADD CONSTRAINT "patient_credit_entry_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "patient_credit_entry" ADD CONSTRAINT "patient_credit_entry_receipt_fk" FOREIGN KEY ("tenant_id","receipt_id") REFERENCES "receipt"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "patient_credit_entry" ADD CONSTRAINT "patient_credit_entry_invoice_fk" FOREIGN KEY ("tenant_id","invoice_id") REFERENCES "invoice"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_refunds_receipt_fk" FOREIGN KEY ("tenant_id","refunds_receipt_id") REFERENCES "receipt"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_refund_check" CHECK (("kind" = 'refund') = ("reason_code" is not null) and ("reason_code" is null or "reason_code" in ('not_provided', 'wrong_charge', 'patient_request', 'other')) and ("kind" = 'refund' or ("refunds_receipt_id" is null and "note" is null and "session_id" is not null)) and ("note" is null or char_length("note") between 1 and 200));--> statement-breakpoint
ALTER TABLE "billing_command" DROP CONSTRAINT "billing_command_kind_check", ADD CONSTRAINT "billing_command_kind_check" CHECK ("kind" in ('invoice_open', 'invoice_issue', 'payment', 'deposit', 'refund'));--> statement-breakpoint
ALTER TABLE "payment_allocation" DROP CONSTRAINT "payment_allocation_amount_check", ADD CONSTRAINT "payment_allocation_amount_check" CHECK ("amount_minor" <> 0);--> statement-breakpoint
ALTER TABLE "receipt_line" DROP CONSTRAINT "receipt_line_non_cash_check", ADD CONSTRAINT "receipt_line_non_cash_check" CHECK (("credit" or "non_cash" = ("reference" is not null)) and (not "non_cash" or "credit" or ("currency" = 'SYP' and "direction" = 'in' and "override_rate" is null)) and (not "credit" or ("non_cash" and "direction" = 'in' and "reference" is null and "override_rate" is null and "rate_id" is null)) and ("reference" is null or char_length("reference") between 1 and 60));