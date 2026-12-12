-- A-06-03 (expand): row security and grants of exchange_rate (20261212120912_a06_exchange_rate).
-- Runs as shifa_owner, which is NOBYPASSRLS.
-- * exchange_rate (tenant, append-only; spec A-06 criterion 5): shifa_app reads and adds its own
--   clinic's rates; a rate is never changed or deleted (a branch rate is ended by an appended row).
--   The identity column's sequence needs no grant: PostgreSQL advances it for the inserting role.
-- Rollback: drop the policy, disable RLS, revoke the grants; the table goes with a contract
-- migration (nothing reads it outside the billing module).
ALTER TABLE "exchange_rate" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "exchange_rate" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "exchange_rate" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "exchange_rate" TO shifa_app;
--> statement-breakpoint
CREATE POLICY exchange_rate_tenant_isolation ON "exchange_rate"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
