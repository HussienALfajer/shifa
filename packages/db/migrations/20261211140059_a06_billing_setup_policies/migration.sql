-- A-06-02 (expand): row security and grants of the billing setup tables
-- (20261211140058_a06_billing_setup). Runs as shifa_owner, which is NOBYPASSRLS.
-- * billing_setup, currency_setting (tenant): shifa_app reads, adds and updates its own clinic's
--   rows; never deletes one.
-- * expense_category (tenant): archived, never deleted.
-- * billing_base_change (tenant, append-only): shifa_app reads and adds its own clinic's rows.
-- * billing_setup_guard: the first financial posting is set once and never cleared or moved (it
--   locks the base currency, BIL-03), and the settings version never goes back.
-- Rollback: drop the policies, disable RLS, revoke the grants; the tables go with a contract
-- migration (nothing else reads them before A-06-03).
ALTER TABLE "billing_setup" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "billing_setup" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "billing_setup" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "billing_setup" TO shifa_app;
--> statement-breakpoint
CREATE POLICY billing_setup_tenant_isolation ON "billing_setup"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE FUNCTION public.billing_setup_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF OLD.first_posting_at IS NOT NULL
     AND NEW.first_posting_at IS DISTINCT FROM OLD.first_posting_at THEN
    RAISE EXCEPTION 'the first financial posting is set once' USING ERRCODE = '42501';
  END IF;
  IF NEW.version < OLD.version THEN
    RAISE EXCEPTION 'the billing settings version never goes back' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER billing_setup_guard BEFORE UPDATE ON "billing_setup"
  FOR EACH ROW EXECUTE FUNCTION public.billing_setup_guard();
--> statement-breakpoint
ALTER TABLE "currency_setting" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "currency_setting" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "currency_setting" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "currency_setting" TO shifa_app;
--> statement-breakpoint
CREATE POLICY currency_setting_tenant_isolation ON "currency_setting"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "expense_category" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "expense_category" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "expense_category" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "expense_category" TO shifa_app;
--> statement-breakpoint
CREATE POLICY expense_category_tenant_isolation ON "expense_category"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "billing_base_change" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "billing_base_change" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "billing_base_change" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "billing_base_change" TO shifa_app;
--> statement-breakpoint
CREATE POLICY billing_base_change_tenant_isolation ON "billing_base_change"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
