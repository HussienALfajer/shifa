CREATE TABLE "schedule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tenant_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"branch_id" uuid NOT NULL,
	"step_minutes" integer DEFAULT 15 NOT NULL,
	"overbook_limit" integer DEFAULT 2 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "schedule_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "schedule_step_minutes_check" CHECK ("step_minutes" in (5, 10, 15, 20, 30)),
	CONSTRAINT "schedule_overbook_limit_check" CHECK ("overbook_limit" between 0 and 10),
	CONSTRAINT "schedule_updated_at_check" CHECK ("updated_at" >= "created_at")
);
--> statement-breakpoint
CREATE TABLE "schedule_shift" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tenant_id" uuid NOT NULL,
	"week_id" uuid NOT NULL,
	"weekday" integer NOT NULL,
	"start_minute" integer NOT NULL,
	"end_minute" integer NOT NULL,
	"mode" text NOT NULL,
	"capacity" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "schedule_shift_weekday_check" CHECK ("weekday" between 0 and 6),
	CONSTRAINT "schedule_shift_minutes_check" CHECK ("start_minute" >= 0 and "end_minute" <= 1440 and "end_minute" > "start_minute"),
	CONSTRAINT "schedule_shift_mode_check" CHECK ("mode" in ('slot', 'queue')),
	CONSTRAINT "schedule_shift_capacity_check" CHECK (("mode" = 'slot' and "capacity" is null) or ("mode" = 'queue' and "capacity" between 1 and 300))
);
--> statement-breakpoint
CREATE TABLE "schedule_week" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tenant_id" uuid NOT NULL,
	"schedule_id" uuid NOT NULL,
	"effective_from" date NOT NULL,
	"effective_until" date,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "schedule_week_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "schedule_week_effective_until_check" CHECK ("effective_until" is null or "effective_until" >= "effective_from")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "schedule_tenant_id_member_id_branch_id_active_key" ON "schedule" ("tenant_id","member_id","branch_id") WHERE "archived_at" is null;--> statement-breakpoint
CREATE INDEX "schedule_tenant_id_branch_id_idx" ON "schedule" ("tenant_id","branch_id");--> statement-breakpoint
CREATE INDEX "schedule_shift_tenant_id_week_id_idx" ON "schedule_shift" ("tenant_id","week_id");--> statement-breakpoint
CREATE UNIQUE INDEX "schedule_week_tenant_id_schedule_id_effective_from_usual_key" ON "schedule_week" ("tenant_id","schedule_id","effective_from") WHERE "effective_until" is null;--> statement-breakpoint
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "schedule_shift" ADD CONSTRAINT "schedule_shift_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "schedule_shift" ADD CONSTRAINT "schedule_shift_week_fk" FOREIGN KEY ("tenant_id","week_id") REFERENCES "schedule_week"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "schedule_week" ADD CONSTRAINT "schedule_week_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "schedule_week" ADD CONSTRAINT "schedule_week_schedule_fk" FOREIGN KEY ("tenant_id","schedule_id") REFERENCES "schedule"("tenant_id","id");