-- A-05-02 (expand): row security and grants of the queue tables (20261201154025_a05_queue). Runs as
-- shifa_owner, which is NOBYPASSRLS.
-- * member_device (tenant): a reception device of a member, bound to their session (spec A-05
--   criterion 27). shifa_app reads, adds and updates (binds, revokes) its own clinic's rows; a
--   device is revoked, never deleted, so no DELETE.
-- * queue_occurrence (tenant): a shift occurrence of a day once written in, with its version;
--   SELECT, INSERT, UPDATE.
-- * queue_entry (tenant): an appointment's place in its occurrence (ticket number, arrival,
--   no-show); never deleted, so SELECT, INSERT, UPDATE.
-- * queue_command (tenant, append-only): each queue write's command id, for replay; SELECT and
--   INSERT.
-- shifa_auth and shifa_platform hold nothing on any of them.
-- Rollback: drop the policies, disable RLS and revoke the grants; the tables go with a contract
-- migration.
ALTER TABLE "member_device" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "member_device" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "member_device" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "member_device" TO shifa_app;
--> statement-breakpoint
CREATE POLICY member_device_tenant_isolation ON "member_device"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "queue_occurrence" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_occurrence" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_occurrence" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "queue_occurrence" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_occurrence_tenant_isolation ON "queue_occurrence"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "queue_entry" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_entry" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_entry" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "queue_entry" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_entry_tenant_isolation ON "queue_entry"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "queue_command" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_command" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_command" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "queue_command" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_command_tenant_isolation ON "queue_command"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
