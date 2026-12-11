CREATE TABLE "billing_base_change" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"from_currency" text NOT NULL,
	"to_currency" text NOT NULL,
	"reason" text NOT NULL,
	"changed_by" uuid NOT NULL,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "billing_base_change_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "billing_base_change_currency_check" CHECK ("from_currency" in ('SYP', 'TRY', 'USD') and "to_currency" in ('SYP', 'TRY', 'USD') and "from_currency" <> "to_currency"),
	CONSTRAINT "billing_base_change_reason_check" CHECK (char_length(btrim("reason")) between 1 and 200)
);
--> statement-breakpoint
CREATE TABLE "billing_setup" (
	"tenant_id" uuid PRIMARY KEY,
	"version" integer DEFAULT 0 NOT NULL,
	"first_posting_at" timestamp with time zone,
	"updated_by" uuid,
	"updated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "billing_setup_version_check" CHECK ("version" >= 0)
);
--> statement-breakpoint
CREATE TABLE "currency_setting" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"branch_id" uuid NOT NULL,
	"currency" text NOT NULL,
	"enabled" boolean NOT NULL,
	"set_by" uuid NOT NULL,
	"set_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "currency_setting_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "currency_setting_branch_currency_key" UNIQUE("tenant_id","branch_id","currency"),
	CONSTRAINT "currency_setting_currency_check" CHECK ("currency" in ('SYP', 'TRY', 'USD'))
);
--> statement-breakpoint
CREATE TABLE "expense_category" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"label" text NOT NULL,
	"position" integer NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expense_category_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "expense_category_label_check" CHECK (char_length(btrim("label")) between 1 and 40 and "label" = btrim("label")),
	CONSTRAINT "expense_category_position_check" CHECK ("position" between 0 and 1000)
);
--> statement-breakpoint
CREATE INDEX "billing_base_change_tenant_id_changed_at_idx" ON "billing_base_change" ("tenant_id","changed_at");--> statement-breakpoint
CREATE INDEX "expense_category_tenant_id_position_idx" ON "expense_category" ("tenant_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "expense_category_tenant_id_label_key" ON "expense_category" ("tenant_id",lower("label")) WHERE "archived_at" is null;--> statement-breakpoint
ALTER TABLE "billing_base_change" ADD CONSTRAINT "billing_base_change_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "billing_setup" ADD CONSTRAINT "billing_setup_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "currency_setting" ADD CONSTRAINT "currency_setting_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "currency_setting" ADD CONSTRAINT "currency_setting_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "expense_category" ADD CONSTRAINT "expense_category_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");