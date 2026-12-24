CREATE TABLE "doctor_payout" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"statement_id" uuid NOT NULL,
	"source" text NOT NULL,
	"session_id" uuid,
	"movement_id" uuid,
	"currency" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"rate_id" uuid,
	"rate" numeric NOT NULL,
	"base_equivalent_minor" bigint NOT NULL,
	"fraction_minor" bigint NOT NULL,
	"note" text,
	"reverses_id" uuid,
	"command_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doctor_payout_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "doctor_payout_tenant_id_command_id_key" UNIQUE("tenant_id","command_id"),
	CONSTRAINT "doctor_payout_codes_check" CHECK ("source" in ('drawer', 'outside') and "currency" in ('SYP', 'TRY', 'USD') and "rate" > 0),
	CONSTRAINT "doctor_payout_source_check" CHECK (("source" = 'drawer') = ("session_id" is not null) and ("source" = 'drawer') = ("movement_id" is not null)),
	CONSTRAINT "doctor_payout_amount_check" CHECK (case when "reverses_id" is null then "amount_minor" > 0 and "base_equivalent_minor" >= 0 else "amount_minor" < 0 and "base_equivalent_minor" <= 0 end),
	CONSTRAINT "doctor_payout_note_check" CHECK (("note" is not null or ("source" = 'drawer' and "reverses_id" is null)) and ("note" is null or char_length("note") between 1 and 200))
);
--> statement-breakpoint
CREATE TABLE "doctor_statement" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"member_id" uuid NOT NULL,
	"month" text NOT NULL,
	"currency" text NOT NULL,
	"collected_minor" bigint NOT NULL,
	"lab_minor" bigint NOT NULL,
	"share_minor" bigint NOT NULL,
	"adjustments_minor" bigint NOT NULL,
	"carried_in_minor" bigint NOT NULL,
	"total_minor" bigint NOT NULL,
	"command_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "doctor_statement_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "doctor_statement_tenant_id_member_id_month_key" UNIQUE("tenant_id","member_id","month"),
	CONSTRAINT "doctor_statement_tenant_id_command_id_key" UNIQUE("tenant_id","command_id"),
	CONSTRAINT "doctor_statement_codes_check" CHECK ("month" ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' and "currency" in ('SYP', 'TRY', 'USD')),
	CONSTRAINT "doctor_statement_total_check" CHECK ("carried_in_minor" <= 0 and "total_minor" = "share_minor" + "adjustments_minor" + "carried_in_minor")
);
--> statement-breakpoint
CREATE TABLE "doctor_statement_line" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"statement_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"kind" text NOT NULL,
	"cause" text,
	"month" text NOT NULL,
	"allocation_id" uuid NOT NULL,
	"receipt_id" uuid NOT NULL,
	"invoice_line_id" uuid NOT NULL,
	"day_on" date NOT NULL,
	"own_minor" bigint NOT NULL,
	"own_currency" text NOT NULL,
	"collected_minor" bigint NOT NULL,
	"lab_minor" bigint NOT NULL,
	"share_minor" bigint NOT NULL,
	"rule_id" uuid,
	"lab_cost_minor" bigint,
	CONSTRAINT "doctor_statement_line_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "doctor_statement_line_statement_id_position_key" UNIQUE("tenant_id","statement_id","position"),
	CONSTRAINT "doctor_statement_line_codes_check" CHECK ("kind" in ('line', 'adjustment') and ("kind" = 'adjustment') = ("cause" is not null) and ("cause" is null or "cause" in ('refund', 'late_receipt', 'lab_cost')) and "month" ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' and "own_currency" in ('SYP', 'TRY', 'USD') and "position" >= 0),
	CONSTRAINT "doctor_statement_line_rule_check" CHECK ("rule_id" is not null or ("lab_minor" = 0 and "share_minor" = 0))
);
--> statement-breakpoint
CREATE TABLE "report_file" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"report_key" text NOT NULL,
	"format" text NOT NULL,
	"filters" jsonb NOT NULL,
	"maker" jsonb NOT NULL,
	"state" text DEFAULT 'preparing' NOT NULL,
	"rows" integer NOT NULL,
	"bytes" integer,
	"file_id" uuid,
	"command_id" uuid NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "report_file_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "report_file_tenant_id_command_id_key" UNIQUE("tenant_id","command_id"),
	CONSTRAINT "report_file_codes_check" CHECK ("format" in ('xlsx', 'pdf') and "state" in ('preparing', 'ready', 'failed', 'expired') and "report_key" ~ '^[a-z_]{1,40}$' and "rows" >= 0 and "attempts" >= 0),
	CONSTRAINT "report_file_state_check" CHECK (("state" = 'ready') = ("file_id" is not null) and ("state" in ('ready', 'expired')) = ("expires_at" is not null) and ("expires_at" is null) = ("bytes" is null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "doctor_payout_tenant_id_reverses_id_key" ON "doctor_payout" ("tenant_id","reverses_id") WHERE "reverses_id" is not null;--> statement-breakpoint
CREATE INDEX "doctor_payout_tenant_id_statement_id_idx" ON "doctor_payout" ("tenant_id","statement_id");--> statement-breakpoint
CREATE INDEX "doctor_payout_tenant_id_created_at_idx" ON "doctor_payout" ("tenant_id","created_at");--> statement-breakpoint
CREATE INDEX "doctor_statement_line_tenant_id_allocation_id_idx" ON "doctor_statement_line" ("tenant_id","allocation_id");--> statement-breakpoint
CREATE INDEX "report_file_tenant_id_created_by_created_at_idx" ON "report_file" ("tenant_id","created_by","created_at");--> statement-breakpoint
CREATE INDEX "report_file_tenant_id_next_attempt_at_idx" ON "report_file" ("tenant_id","next_attempt_at") WHERE "state" = 'preparing';--> statement-breakpoint
ALTER TABLE "doctor_payout" ADD CONSTRAINT "doctor_payout_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "doctor_payout" ADD CONSTRAINT "doctor_payout_statement_fk" FOREIGN KEY ("tenant_id","statement_id") REFERENCES "doctor_statement"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_payout" ADD CONSTRAINT "doctor_payout_session_fk" FOREIGN KEY ("tenant_id","session_id") REFERENCES "cash_session"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_payout" ADD CONSTRAINT "doctor_payout_movement_fk" FOREIGN KEY ("tenant_id","movement_id") REFERENCES "cash_movement"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_payout" ADD CONSTRAINT "doctor_payout_rate_fk" FOREIGN KEY ("tenant_id","rate_id") REFERENCES "exchange_rate"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_payout" ADD CONSTRAINT "doctor_payout_reverses_fk" FOREIGN KEY ("tenant_id","reverses_id") REFERENCES "doctor_payout"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_statement" ADD CONSTRAINT "doctor_statement_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "doctor_statement" ADD CONSTRAINT "doctor_statement_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_statement_line" ADD CONSTRAINT "doctor_statement_line_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "doctor_statement_line" ADD CONSTRAINT "doctor_statement_line_statement_fk" FOREIGN KEY ("tenant_id","statement_id") REFERENCES "doctor_statement"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_statement_line" ADD CONSTRAINT "doctor_statement_line_allocation_fk" FOREIGN KEY ("tenant_id","allocation_id") REFERENCES "payment_allocation"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_statement_line" ADD CONSTRAINT "doctor_statement_line_receipt_fk" FOREIGN KEY ("tenant_id","receipt_id") REFERENCES "receipt"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_statement_line" ADD CONSTRAINT "doctor_statement_line_invoice_line_fk" FOREIGN KEY ("tenant_id","invoice_line_id") REFERENCES "invoice_line"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "doctor_statement_line" ADD CONSTRAINT "doctor_statement_line_rule_fk" FOREIGN KEY ("tenant_id","rule_id") REFERENCES "commission_rule"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "report_file" ADD CONSTRAINT "report_file_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "report_file" ADD CONSTRAINT "report_file_file_fk" FOREIGN KEY ("tenant_id","file_id") REFERENCES "stored_file"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "cash_movement" DROP CONSTRAINT "cash_movement_codes_check", ADD CONSTRAINT "cash_movement_codes_check" CHECK ("kind" in ('sale', 'refund', 'expense', 'safe_deposit', 'float_adjustment', 'change', 'doctor_payout') and "currency" in ('SYP', 'TRY', 'USD'));--> statement-breakpoint
ALTER TABLE "cash_movement" DROP CONSTRAINT "cash_movement_amount_check", ADD CONSTRAINT "cash_movement_amount_check" CHECK (("kind" = 'sale' and "amount_minor" > 0) or ("kind" = 'change' and "amount_minor" < 0) or ("kind" in ('refund', 'expense', 'safe_deposit') and "amount_minor" < 0) or ("kind" in ('float_adjustment', 'doctor_payout') and "amount_minor" <> 0));--> statement-breakpoint
ALTER TABLE "stored_file" DROP CONSTRAINT "stored_file_check", ADD CONSTRAINT "stored_file_check" CHECK ("purpose" in ('attachment', 'expense_photo', 'logo', 'signature', 'stamp', 'document', 'report') and "mime" in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') and ("mime" <> 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or "purpose" = 'report') and "size" between 1 and 20971520);--> statement-breakpoint
ALTER TABLE "stored_file" DROP CONSTRAINT "stored_file_shape_check", ADD CONSTRAINT "stored_file_shape_check" CHECK (("mime" in ('application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')) = ("width" is null) and ("width" is null) = ("height" is null) and ("width" is null) = (not "thumbnail") and ("width" is null or ("width" >= 1 and "height" >= 1)) and ("pages" is null or ("pages" >= 1 and "mime" = 'application/pdf')));