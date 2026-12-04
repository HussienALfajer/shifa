-- A-05-09 (expand): row security and grants of offline_command and patient_duplicate_flag
-- (20261204143430_a05_offline_commands). Runs as shifa_owner, which is NOBYPASSRLS.
-- * offline_command (tenant): shifa_app reads, adds and deletes (after 7 days) its own clinic's
--   rows; never updates one (a stored result is the answer a repeat gets).
-- * patient_duplicate_flag (tenant, append-only): shifa_app reads and adds its own clinic's rows.
-- Rollback: drop the policies, disable RLS, revoke the grants; the tables go with a contract
-- migration (results live 7 days; the flags move to A-03's merge list first).
ALTER TABLE "offline_command" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "offline_command" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "offline_command" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "offline_command" TO shifa_app;
--> statement-breakpoint
CREATE POLICY offline_command_tenant_isolation ON "offline_command"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "patient_duplicate_flag" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "patient_duplicate_flag" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "patient_duplicate_flag" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "patient_duplicate_flag" TO shifa_app;
--> statement-breakpoint
CREATE POLICY patient_duplicate_flag_tenant_isolation ON "patient_duplicate_flag"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
