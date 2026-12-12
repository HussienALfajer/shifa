CREATE TABLE "exchange_rate" (
	"tenant_id" uuid,
	"id" uuid DEFAULT gen_random_uuid(),
	"seq" bigint GENERATED ALWAYS AS IDENTITY (sequence name "exchange_rate_seq_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"branch_id" uuid,
	"currency" text NOT NULL,
	"base_currency" text NOT NULL,
	"receive" numeric,
	"give" numeric,
	"effective_at" timestamp with time zone NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"note" text,
	"reason" text,
	"change_pct" numeric,
	"ends_branch_override" boolean DEFAULT false NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exchange_rate_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "exchange_rate_currency_check" CHECK ("currency" in ('SYP', 'TRY', 'USD') and "base_currency" in ('SYP', 'TRY', 'USD') and "currency" <> "base_currency"),
	CONSTRAINT "exchange_rate_source_check" CHECK ("source" = 'manual'),
	CONSTRAINT "exchange_rate_values_check" CHECK (("ends_branch_override" and "branch_id" is not null and "receive" is null and "give" is null and "change_pct" is null) or (not "ends_branch_override" and "receive" > 0 and "give" > 0 and "give" <= "receive")),
	CONSTRAINT "exchange_rate_text_check" CHECK (("note" is null or char_length(btrim("note")) between 1 and 200) and ("reason" is null or char_length(btrim("reason")) between 1 and 200))
);
--> statement-breakpoint
CREATE INDEX "exchange_rate_tenant_id_base_currency_effective_at_idx" ON "exchange_rate" ("tenant_id","base_currency","currency","effective_at");--> statement-breakpoint
ALTER TABLE "exchange_rate" ADD CONSTRAINT "exchange_rate_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "exchange_rate" ADD CONSTRAINT "exchange_rate_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");