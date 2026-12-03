CREATE TABLE "offline_change" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"seq" bigint NOT NULL,
	"entity" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"branch_id" uuid,
	"change_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "offline_change_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "offline_change_entity_check" CHECK ("entity" in ('appointment', 'queue', 'patient', 'doctor_day')),
	CONSTRAINT "offline_change_place_check" CHECK (("branch_id" is null) = ("change_date" is null)
        and ("entity" = 'patient') = ("branch_id" is null)),
	CONSTRAINT "offline_change_seq_check" CHECK ("seq" >= 1)
);
--> statement-breakpoint
CREATE TABLE "offline_counter" (
	"tenant_id" uuid PRIMARY KEY,
	"value" bigint DEFAULT 0 NOT NULL,
	"pruned_through" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "offline_counter_value_check" CHECK ("value" >= 0),
	CONSTRAINT "offline_counter_pruned_check" CHECK ("pruned_through" >= 0 and "pruned_through" <= "value")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "offline_change_seq_key" ON "offline_change" ("tenant_id","seq");--> statement-breakpoint
CREATE INDEX "offline_change_tenant_id_branch_id_change_date_seq_idx" ON "offline_change" ("tenant_id","branch_id","change_date","seq");--> statement-breakpoint
CREATE INDEX "offline_change_tenant_id_created_at_idx" ON "offline_change" ("tenant_id","created_at");--> statement-breakpoint
ALTER TABLE "offline_change" ADD CONSTRAINT "offline_change_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "offline_counter" ADD CONSTRAINT "offline_counter_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");