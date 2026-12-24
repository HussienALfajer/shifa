CREATE TABLE "clinic_export" (
	"tenant_id" uuid,
	"id" uuid DEFAULT uuidv7(),
	"command_id" uuid NOT NULL,
	"started_by" uuid NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"with_files" boolean NOT NULL,
	"clinical" boolean NOT NULL,
	"state" text NOT NULL,
	"run_id" uuid NOT NULL,
	"queued_at" timestamp with time zone NOT NULL,
	"lease_until" timestamp with time zone,
	"step" text,
	"progress_pct" integer DEFAULT 0 NOT NULL,
	"done" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"ready_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"ended_by" uuid,
	"purge_owed" boolean DEFAULT false NOT NULL,
	"dismissed_by" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	CONSTRAINT "clinic_export_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "clinic_export_tenant_id_command_id_key" UNIQUE("tenant_id","command_id"),
	CONSTRAINT "clinic_export_codes_check" CHECK ("state" in ('waiting', 'running', 'stopped', 'ready', 'failed', 'deleted', 'expired') and "step" in ('tables', 'books', 'files', 'seal') and "progress_pct" between 0 and 100 and "done" >= 0 and "total" >= 0),
	CONSTRAINT "clinic_export_state_check" CHECK (("state" in ('waiting', 'running')) = ("lease_until" is not null) and ("ready_at" is null) = ("expires_at" is null) and ("state" not in ('ready', 'expired') or "ready_at" is not null) and ("state" in ('deleted', 'expired', 'failed')) = ("ended_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "clinic_export_part" (
	"tenant_id" uuid,
	"id" uuid,
	"export_id" uuid NOT NULL,
	"n" integer NOT NULL,
	"bytes" integer,
	"sha256" text,
	"key_id" text NOT NULL,
	"wrapped_key" bytea,
	"created_at" timestamp with time zone NOT NULL,
	"downloaded_at" timestamp with time zone,
	CONSTRAINT "clinic_export_part_pkey" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "clinic_export_part_tenant_id_export_id_n_key" UNIQUE("tenant_id","export_id","n"),
	CONSTRAINT "clinic_export_part_check" CHECK ("n" between 1 and 999 and ("bytes" is null) = ("sha256" is null) and "bytes" between 1 and 200000000 and "sha256" ~ '^[0-9a-f]{64}$' and "key_id" ~ '^[a-z0-9][a-z0-9-]{0,31}$' and octet_length("wrapped_key") = 60)
);
--> statement-breakpoint
CREATE INDEX "clinic_export_tenant_id_started_at_idx" ON "clinic_export" ("tenant_id","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "clinic_export_tenant_id_live_key" ON "clinic_export" ("tenant_id") WHERE "state" in ('waiting', 'running');--> statement-breakpoint
ALTER TABLE "clinic_export" ADD CONSTRAINT "clinic_export_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "clinic_export_part" ADD CONSTRAINT "clinic_export_part_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "clinic_export_part" ADD CONSTRAINT "clinic_export_part_export_fk" FOREIGN KEY ("tenant_id","export_id") REFERENCES "clinic_export"("tenant_id","id");