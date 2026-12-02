-- A-05-04 (expand): row security and grants of the call tables (20261202041559_a05_calls).
-- Runs as shifa_owner, which is NOBYPASSRLS.
-- * queue_call (tenant): calls and recalls (spec A-05 criterion 9). shifa_app reads, adds and
--   updates (`undone_at`, the undo of «التالي») its own clinic's rows; never deleted.
-- * queue_delay (tenant): an occurrence's delays (criterion 12). Append-only: SELECT, INSERT.
-- * queue_doctor_room (tenant): a doctor's room for a day (criterion 10). SELECT, INSERT, UPDATE.
-- shifa_auth and shifa_platform hold nothing on them.
-- Rollback: drop the policies, disable RLS and revoke the grants; the tables and the new
-- queue_entry columns go with a contract migration.
ALTER TABLE "queue_call" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_call" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_call" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "queue_call" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_call_tenant_isolation ON "queue_call"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "queue_delay" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_delay" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_delay" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "queue_delay" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_delay_tenant_isolation ON "queue_delay"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "queue_doctor_room" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_doctor_room" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_doctor_room" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "queue_doctor_room" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_doctor_room_tenant_isolation ON "queue_doctor_room"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
