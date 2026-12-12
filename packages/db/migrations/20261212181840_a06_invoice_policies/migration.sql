-- A-06-04b (expand): row security and grants of invoices (20261212181837_a06_invoices).
-- Runs as shifa_owner, which is NOBYPASSRLS.
-- * invoice (tenant): shifa_app reads, adds and updates its own clinic's invoices; an invoice is
--   voided with a reason, never deleted (spec A-06 criterion 13).
-- * invoice_line (tenant): a draft's lines are replaced with the drawer's save, so shifa_app also
--   deletes its own clinic's rows (the API deletes only a draft's lines).
-- * invoice_counter (tenant): the yearly number, raised in place; never deleted.
-- * billing_command (tenant, append-only): the command ids of billing writes; read and add only.
-- Rollback: drop the policies, disable RLS, revoke the grants; the tables go with a contract
-- migration (only the billing module and the queue's invoice read use them).
ALTER TABLE "invoice" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "invoice" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "invoice" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "invoice" TO shifa_app;
--> statement-breakpoint
CREATE POLICY invoice_tenant_isolation ON "invoice"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "invoice_line" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "invoice_line" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "invoice_line" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "invoice_line" TO shifa_app;
--> statement-breakpoint
CREATE POLICY invoice_line_tenant_isolation ON "invoice_line"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "invoice_counter" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "invoice_counter" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "invoice_counter" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "invoice_counter" TO shifa_app;
--> statement-breakpoint
CREATE POLICY invoice_counter_tenant_isolation ON "invoice_counter"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "billing_command" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "billing_command" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "billing_command" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "billing_command" TO shifa_app;
--> statement-breakpoint
CREATE POLICY billing_command_tenant_isolation ON "billing_command"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
