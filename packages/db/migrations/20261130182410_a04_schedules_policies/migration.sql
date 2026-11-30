-- A-04-03 (expand): row security, grants and the same-day overlap constraint of the working-hours
-- tables (20261130182404_a04_schedules). Runs as shifa_owner, which is NOBYPASSRLS.
-- * schedule (tenant): a doctor member's schedule per branch (spec A-04 criteria 4, 26). shifa_app
--   reads, adds and updates its own clinic's rows; archived, never deleted, so no DELETE.
-- * schedule_week (tenant): a schedule's weeks by effective date (criteria 5, 27); replaced by
--   delete and add, never updated, so no UPDATE.
-- * schedule_shift (tenant): a week's shifts; replaced with their week, so no UPDATE. Two shifts
--   of one week never overlap on a weekday: an exclusion constraint (btree_gist, baseline).
-- shifa_auth and shifa_platform hold nothing on any of them.
-- Rollback: drop the constraint and the policies, disable RLS and revoke the grants; the tables
-- go with a contract migration.
ALTER TABLE "schedule" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "schedule" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "schedule" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "schedule" TO shifa_app;
--> statement-breakpoint
CREATE POLICY schedule_tenant_isolation ON "schedule"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "schedule_week" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "schedule_week" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "schedule_week" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "schedule_week" TO shifa_app;
--> statement-breakpoint
CREATE POLICY schedule_week_tenant_isolation ON "schedule_week"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "schedule_shift" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "schedule_shift" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "schedule_shift" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "schedule_shift" TO shifa_app;
--> statement-breakpoint
CREATE POLICY schedule_shift_tenant_isolation ON "schedule_shift"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "schedule_shift" ADD CONSTRAINT "schedule_shift_same_day_excl"
  EXCLUDE USING gist (
    tenant_id WITH =,
    week_id WITH =,
    weekday WITH =,
    int4range(start_minute, end_minute) WITH &&
  );
