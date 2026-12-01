-- A-05-03 (expand): row security and grants of queue_setting (20261201201607_a05_order_settings).
-- Runs as shifa_owner, which is NOBYPASSRLS.
-- * queue_setting (tenant): a doctor × branch's walk-in rule from a date and default room
--   (spec A-05 criteria 5, 29, 44). shifa_app reads, adds and updates (the room, a pending rule)
--   its own clinic's rows; a newer row takes over, none is deleted, so no DELETE.
-- shifa_auth and shifa_platform hold nothing on it.
-- Rollback: drop the policy, disable RLS and revoke the grants; the table and the new columns go
-- with a contract migration.
ALTER TABLE "queue_setting" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_setting" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_setting" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "queue_setting" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_setting_tenant_isolation ON "queue_setting"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
