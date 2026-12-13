CREATE TABLE "payment_allocation" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"receipt_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"invoice_line_id" uuid NOT NULL,
	"amount_minor" bigint NOT NULL,
	CONSTRAINT "payment_allocation_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "payment_allocation_amount_check" CHECK ("amount_minor" > 0)
);
--> statement-breakpoint
CREATE TABLE "receipt" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"branch_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"patient_id" uuid NOT NULL,
	"cashier_member_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"number_year" integer,
	"number" integer,
	"provisional_number" integer,
	"currency" text NOT NULL,
	"base_currency" text NOT NULL,
	"rounding_minor" bigint,
	"rounding_base_minor" bigint,
	"to_credit_minor" bigint,
	"command_id" uuid NOT NULL,
	"offline" boolean DEFAULT false NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "receipt_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "receipt_tenant_id_number_key" UNIQUE("tenant_id","number_year","number"),
	CONSTRAINT "receipt_tenant_id_command_id_key" UNIQUE("tenant_id","command_id"),
	CONSTRAINT "receipt_codes_check" CHECK ("kind" in ('payment', 'deposit', 'refund') and "currency" in ('SYP', 'TRY', 'USD') and "base_currency" in ('SYP', 'TRY', 'USD')),
	CONSTRAINT "receipt_number_check" CHECK (("number" is null) = ("number_year" is null) and ("number" is null or "number" > 0) and ("provisional_number" is null or "provisional_number" > 0) and ("number" is not null or "provisional_number" is not null)),
	CONSTRAINT "receipt_residue_check" CHECK (("rounding_minor" is null) = ("rounding_base_minor" is null) and ("rounding_minor" is null or "rounding_minor" <> 0) and ("to_credit_minor" is null or "to_credit_minor" > 0) and ("rounding_minor" is null or "to_credit_minor" is null))
);
--> statement-breakpoint
CREATE TABLE "receipt_counter" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"year" integer NOT NULL,
	"last_number" integer NOT NULL,
	CONSTRAINT "receipt_counter_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "receipt_counter_tenant_id_year_key" UNIQUE("tenant_id","year"),
	CONSTRAINT "receipt_counter_check" CHECK ("year" between 2000 and 9999 and "last_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "receipt_invoice" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"receipt_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"applied_minor" bigint NOT NULL,
	"rate" numeric,
	CONSTRAINT "receipt_invoice_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "receipt_invoice_receipt_id_invoice_id_key" UNIQUE("tenant_id","receipt_id","invoice_id"),
	CONSTRAINT "receipt_invoice_amounts_check" CHECK ("position" >= 0 and "applied_minor" >= 0 and ("rate" is null or "rate" > 0))
);
--> statement-breakpoint
CREATE TABLE "receipt_line" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"receipt_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"direction" text NOT NULL,
	"currency" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"rate_id" uuid,
	"override_rate" numeric,
	"override_reason_code" text,
	"rate" numeric NOT NULL,
	"rate_kind" text NOT NULL,
	"invoice_equivalent_minor" bigint NOT NULL,
	"base_equivalent_minor" bigint NOT NULL,
	"how" text,
	"non_cash" boolean DEFAULT false NOT NULL,
	"reference" text,
	CONSTRAINT "receipt_line_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "receipt_line_receipt_id_position_key" UNIQUE("tenant_id","receipt_id","position"),
	CONSTRAINT "receipt_line_codes_check" CHECK ("direction" in ('in', 'out') and "currency" in ('SYP', 'TRY', 'USD') and "rate_kind" in ('receive', 'give') and ("how" is null or "how" in ('whole_units', 'nearest_unit')) and ("override_reason_code" is null or "override_reason_code" in ('market_moved', 'agreed', 'other'))),
	CONSTRAINT "receipt_line_amounts_check" CHECK ("position" >= 0 and "amount_minor" > 0 and "invoice_equivalent_minor" >= 0 and "base_equivalent_minor" >= 0 and "rate" > 0),
	CONSTRAINT "receipt_line_rate_check" CHECK (("override_rate" is null) = ("override_reason_code" is null) and ("override_rate" is null or "override_rate" > 0) and ("rate_id" is null or "override_rate" is null)),
	CONSTRAINT "receipt_line_direction_check" CHECK (("direction" = 'in') = ("rate_kind" = 'receive') and ("direction" = 'out') = ("how" is not null)),
	CONSTRAINT "receipt_line_non_cash_check" CHECK (("non_cash" = ("reference" is not null)) and (not "non_cash" or ("currency" = 'SYP' and "direction" = 'in' and "override_rate" is null)) and ("reference" is null or char_length("reference") between 1 and 60))
);
--> statement-breakpoint
CREATE TABLE "receipt_print" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"receipt_id" uuid NOT NULL,
	"width" text NOT NULL,
	"printed_by" uuid NOT NULL,
	"printed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "receipt_print_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "receipt_print_width_check" CHECK ("width" in ('58', '80', 'a5'))
);
--> statement-breakpoint
CREATE INDEX "payment_allocation_tenant_id_receipt_id_idx" ON "payment_allocation" ("tenant_id","receipt_id");--> statement-breakpoint
CREATE INDEX "payment_allocation_tenant_id_invoice_id_idx" ON "payment_allocation" ("tenant_id","invoice_id");--> statement-breakpoint
CREATE INDEX "payment_allocation_tenant_id_invoice_line_id_idx" ON "payment_allocation" ("tenant_id","invoice_line_id");--> statement-breakpoint
CREATE INDEX "receipt_tenant_id_session_id_idx" ON "receipt" ("tenant_id","session_id");--> statement-breakpoint
CREATE INDEX "receipt_tenant_id_patient_id_idx" ON "receipt" ("tenant_id","patient_id");--> statement-breakpoint
CREATE INDEX "receipt_invoice_tenant_id_invoice_id_idx" ON "receipt_invoice" ("tenant_id","invoice_id");--> statement-breakpoint
CREATE INDEX "receipt_line_tenant_id_rate_id_idx" ON "receipt_line" ("tenant_id","rate_id");--> statement-breakpoint
CREATE INDEX "receipt_print_tenant_id_receipt_id_idx" ON "receipt_print" ("tenant_id","receipt_id");--> statement-breakpoint
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_receipt_fk" FOREIGN KEY ("tenant_id","receipt_id") REFERENCES "receipt"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_invoice_fk" FOREIGN KEY ("tenant_id","invoice_id") REFERENCES "invoice"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_line_fk" FOREIGN KEY ("tenant_id","invoice_line_id") REFERENCES "invoice_line"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_session_fk" FOREIGN KEY ("tenant_id","session_id") REFERENCES "cash_session"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_patient_fk" FOREIGN KEY ("tenant_id","patient_id") REFERENCES "patient"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_cashier_fk" FOREIGN KEY ("tenant_id","cashier_member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt_counter" ADD CONSTRAINT "receipt_counter_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "receipt_invoice" ADD CONSTRAINT "receipt_invoice_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "receipt_invoice" ADD CONSTRAINT "receipt_invoice_receipt_fk" FOREIGN KEY ("tenant_id","receipt_id") REFERENCES "receipt"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt_invoice" ADD CONSTRAINT "receipt_invoice_invoice_fk" FOREIGN KEY ("tenant_id","invoice_id") REFERENCES "invoice"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt_line" ADD CONSTRAINT "receipt_line_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "receipt_line" ADD CONSTRAINT "receipt_line_receipt_fk" FOREIGN KEY ("tenant_id","receipt_id") REFERENCES "receipt"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt_line" ADD CONSTRAINT "receipt_line_rate_fk" FOREIGN KEY ("tenant_id","rate_id") REFERENCES "exchange_rate"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "receipt_print" ADD CONSTRAINT "receipt_print_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "receipt_print" ADD CONSTRAINT "receipt_print_receipt_fk" FOREIGN KEY ("tenant_id","receipt_id") REFERENCES "receipt"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "billing_command" DROP CONSTRAINT "billing_command_kind_check", ADD CONSTRAINT "billing_command_kind_check" CHECK ("kind" in ('invoice_open', 'invoice_issue', 'payment'));--> statement-breakpoint
ALTER TABLE "cash_movement" DROP CONSTRAINT "cash_movement_codes_check", ADD CONSTRAINT "cash_movement_codes_check" CHECK ("kind" in ('sale', 'refund', 'expense', 'safe_deposit', 'float_adjustment', 'change') and "currency" in ('SYP', 'TRY', 'USD'));--> statement-breakpoint
ALTER TABLE "cash_movement" DROP CONSTRAINT "cash_movement_amount_check", ADD CONSTRAINT "cash_movement_amount_check" CHECK (("kind" = 'sale' and "amount_minor" > 0) or ("kind" = 'change' and "amount_minor" < 0) or ("kind" in ('refund', 'expense', 'safe_deposit') and "amount_minor" < 0) or ("kind" = 'float_adjustment' and "amount_minor" <> 0));--> statement-breakpoint
ALTER TABLE "cash_movement" DROP CONSTRAINT "cash_movement_receipt_check", ADD CONSTRAINT "cash_movement_receipt_check" CHECK (("receipt_id" is null or "kind" in ('sale', 'refund', 'change')) and ("kind" <> 'change' or "receipt_id" is not null));