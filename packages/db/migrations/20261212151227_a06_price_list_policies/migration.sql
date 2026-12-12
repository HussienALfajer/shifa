-- A-06-04a (expand): row security and grants of the price list (20261212151223_a06_price_list).
-- Runs as shifa_owner, which is NOBYPASSRLS.
-- * service (tenant): shifa_app reads, adds and updates its own clinic's services; a service is
--   deactivated, never deleted (spec A-06 criterion 51, gap 48).
-- * service_branch_price (tenant): a branch's own price, replaced or removed with the service's
--   form, so shifa_app also deletes its own clinic's rows.
-- * service_price_event (tenant, append-only): each price change; shifa_app reads and adds only.
-- Rollback: drop the policies, disable RLS, revoke the grants; the tables and
-- appointment_type.default_service_id go with a contract migration (only the billing module and
-- the type read use them).
ALTER TABLE "service" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "service" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "service" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "service" TO shifa_app;
--> statement-breakpoint
CREATE POLICY service_tenant_isolation ON "service"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "service_branch_price" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "service_branch_price" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "service_branch_price" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "service_branch_price" TO shifa_app;
--> statement-breakpoint
CREATE POLICY service_branch_price_tenant_isolation ON "service_branch_price"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "service_price_event" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "service_price_event" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "service_price_event" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "service_price_event" TO shifa_app;
--> statement-breakpoint
CREATE POLICY service_price_event_tenant_isolation ON "service_price_event"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
