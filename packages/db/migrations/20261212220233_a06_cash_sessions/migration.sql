CREATE TABLE "cash_movement" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"session_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"currency" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"non_cash" boolean DEFAULT false NOT NULL,
	"receipt_id" uuid,
	"expense_category_id" uuid,
	"note" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cash_movement_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "cash_movement_codes_check" CHECK ("kind" in ('sale', 'refund', 'expense', 'safe_deposit', 'float_adjustment') and "currency" in ('SYP', 'TRY', 'USD')),
	CONSTRAINT "cash_movement_amount_check" CHECK (("kind" = 'sale' and "amount_minor" > 0) or ("kind" in ('refund', 'expense', 'safe_deposit') and "amount_minor" < 0) or ("kind" = 'float_adjustment' and "amount_minor" <> 0)),
	CONSTRAINT "cash_movement_category_check" CHECK (("kind" = 'expense') = ("expense_category_id" is not null)),
	CONSTRAINT "cash_movement_non_cash_check" CHECK (not "non_cash" or ("kind" in ('sale', 'refund') and "currency" = 'SYP')),
	CONSTRAINT "cash_movement_receipt_check" CHECK ("receipt_id" is null or "kind" in ('sale', 'refund')),
	CONSTRAINT "cash_movement_note_check" CHECK ("note" is null or char_length("note") between 1 and 200)
);
--> statement-breakpoint
CREATE TABLE "cash_session" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"branch_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"device_label" text,
	"branch_day" date NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"state" text DEFAULT 'open' NOT NULL,
	"counted_at" timestamp with time zone,
	"counted_by" uuid,
	"count_command_id" uuid,
	"closed_at" timestamp with time zone,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"approval_note" text,
	"reminded_at" timestamp with time zone,
	"version" integer DEFAULT 0 NOT NULL,
	"opened_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cash_session_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "cash_session_state_check" CHECK ("state" in ('open', 'counting', 'awaiting_approval', 'closed')),
	CONSTRAINT "cash_session_count_check" CHECK (("counted_at" is null) = ("counted_by" is null) and ("counted_at" is null) = ("count_command_id" is null) and ("counted_at" is not null) = ("state" in ('awaiting_approval', 'closed'))),
	CONSTRAINT "cash_session_closed_check" CHECK (("closed_at" is not null) = ("state" = 'closed')),
	CONSTRAINT "cash_session_approval_check" CHECK (("approved_by" is null) = ("approved_at" is null) and ("approved_by" is null) = ("approval_note" is null) and ("approval_note" is null or char_length("approval_note") between 1 and 200) and ("approved_at" is null or "state" = 'closed')),
	CONSTRAINT "cash_session_text_check" CHECK ("device_label" is null or char_length("device_label") between 1 and 60),
	CONSTRAINT "cash_session_version_check" CHECK ("version" >= 0)
);
--> statement-breakpoint
CREATE TABLE "cash_session_currency" (
	"tenant_id" uuid,
	"session_id" uuid,
	"currency" text,
	"float_minor" bigint NOT NULL,
	"counted_minor" bigint,
	"counted_notes" jsonb,
	"expected_minor" bigint,
	"difference_minor" bigint,
	"over_threshold" boolean,
	"threshold_minor" bigint,
	CONSTRAINT "cash_session_currency_pkey" PRIMARY KEY("tenant_id","session_id","currency"),
	CONSTRAINT "cash_session_currency_currency_check" CHECK ("currency" in ('SYP', 'TRY', 'USD')),
	CONSTRAINT "cash_session_currency_float_check" CHECK ("float_minor" >= 0),
	CONSTRAINT "cash_session_currency_count_check" CHECK (("counted_minor" is null) = ("expected_minor" is null) and ("counted_minor" is null) = ("difference_minor" is null) and ("counted_minor" is null) = ("over_threshold" is null) and ("counted_minor" is null) = ("threshold_minor" is null) and ("counted_minor" is null or ("counted_minor" >= 0 and "threshold_minor" >= 0 and "difference_minor" = "counted_minor" - "expected_minor")) and ("counted_notes" is null or ("counted_minor" is not null and jsonb_typeof("counted_notes") = 'array')))
);
--> statement-breakpoint
CREATE INDEX "cash_movement_tenant_id_session_id_idx" ON "cash_movement" ("tenant_id","session_id");--> statement-breakpoint
CREATE INDEX "cash_movement_tenant_id_expense_category_id_idx" ON "cash_movement" ("tenant_id","expense_category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cash_session_tenant_id_member_id_branch_id_open_key" ON "cash_session" ("tenant_id","member_id","branch_id") WHERE "state" <> 'closed';--> statement-breakpoint
CREATE INDEX "cash_session_tenant_id_branch_id_branch_day_idx" ON "cash_session" ("tenant_id","branch_id","branch_day");--> statement-breakpoint
ALTER TABLE "cash_movement" ADD CONSTRAINT "cash_movement_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "cash_movement" ADD CONSTRAINT "cash_movement_session_fk" FOREIGN KEY ("tenant_id","session_id") REFERENCES "cash_session"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "cash_movement" ADD CONSTRAINT "cash_movement_category_fk" FOREIGN KEY ("tenant_id","expense_category_id") REFERENCES "expense_category"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "cash_session" ADD CONSTRAINT "cash_session_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "cash_session" ADD CONSTRAINT "cash_session_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "cash_session" ADD CONSTRAINT "cash_session_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "cash_session_currency" ADD CONSTRAINT "cash_session_currency_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "cash_session_currency" ADD CONSTRAINT "cash_session_currency_session_fk" FOREIGN KEY ("tenant_id","session_id") REFERENCES "cash_session"("tenant_id","id");