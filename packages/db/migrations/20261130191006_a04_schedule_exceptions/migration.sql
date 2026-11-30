CREATE TABLE "schedule_exception" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tenant_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"member_id" uuid,
	"branch_id" uuid,
	"date_from" date NOT NULL,
	"date_to" date NOT NULL,
	"start_minute" integer,
	"end_minute" integer,
	"mode" text,
	"step_minutes" integer,
	"capacity" integer,
	"reason_key" text,
	"reason_text" text,
	"created_by" uuid NOT NULL,
	"updated_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone,
	CONSTRAINT "schedule_exception_tenant_id_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "schedule_exception_kind_check" CHECK ("kind" in ('leave', 'extra', 'closure')),
	CONSTRAINT "schedule_exception_dates_check" CHECK ("date_to" >= "date_from"),
	CONSTRAINT "schedule_exception_times_check" CHECK (("start_minute" is null and "end_minute" is null) or ("date_from" = "date_to" and "start_minute" >= 0 and "end_minute" <= 1440 and "end_minute" > "start_minute")),
	CONSTRAINT "schedule_exception_leave_check" CHECK ("kind" <> 'leave' or ("member_id" is not null and "branch_id" is null and "mode" is null and "reason_key" in ('travel', 'sick', 'personal', 'conference', 'other') and "reason_text" is null)),
	CONSTRAINT "schedule_exception_closure_check" CHECK ("kind" <> 'closure' or ("member_id" is null and "branch_id" is not null and "start_minute" is null and "mode" is null and "reason_key" in ('holiday', 'power', 'maintenance', 'other') and (("reason_key" = 'other') = ("reason_text" is not null)) and char_length(coalesce("reason_text", '')) <= 80)),
	CONSTRAINT "schedule_exception_extra_check" CHECK ("kind" <> 'extra' or ("member_id" is not null and "branch_id" is not null and "start_minute" is not null and "reason_key" is null and (("mode" = 'slot' and "capacity" is null and ("step_minutes" is null or "step_minutes" in (5, 10, 15, 20, 30))) or ("mode" = 'queue' and "step_minutes" is null and "capacity" between 1 and 300)))),
	CONSTRAINT "schedule_exception_updated_at_check" CHECK ("updated_at" >= "created_at")
);
--> statement-breakpoint
CREATE INDEX "schedule_exception_tenant_id_member_id_date_idx" ON "schedule_exception" ("tenant_id","member_id","date_to");--> statement-breakpoint
CREATE INDEX "schedule_exception_tenant_id_branch_id_date_idx" ON "schedule_exception" ("tenant_id","branch_id","date_to");--> statement-breakpoint
ALTER TABLE "schedule_exception" ADD CONSTRAINT "schedule_exception_tenant_id_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenant"("id");--> statement-breakpoint
ALTER TABLE "schedule_exception" ADD CONSTRAINT "schedule_exception_member_fk" FOREIGN KEY ("tenant_id","member_id") REFERENCES "membership"("tenant_id","id");--> statement-breakpoint
ALTER TABLE "schedule_exception" ADD CONSTRAINT "schedule_exception_branch_fk" FOREIGN KEY ("tenant_id","branch_id") REFERENCES "branch"("tenant_id","id");