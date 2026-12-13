-- A-06-06 (expand): row security, grants and guards of receipts (20261213034714_a06_receipts).
-- Runs as shifa_owner, which is NOBYPASSRLS; the triggers run as the caller, under its row security.
-- * receipt, receipt_line, receipt_invoice, payment_allocation, receipt_print (tenant,
--   append-only; spec A-06 "Append-only"): read and add only, and receipt_append_only refuses
--   UPDATE and DELETE whoever runs them. A receipt is corrected by a refund (A-06-07).
-- * receipt_counter (tenant): the yearly number, raised in place; never deleted.
-- * cash_movement.receipt_id gains its foreign key (the sessions schema file cannot import the
--   receipts file without a cycle, so it is declared here).
-- * invoice_guard (replaces A-06-04b's): as before, and a payment's columns move only forward:
--   `paid_minor` never falls nor passes the total and changes only on an issued or partly paid
--   invoice; the state goes issued → partly_paid → paid, matching `paid_minor` (a zero-total
--   invoice is paid at its issue); `currency_lock`, once set, never changes. Refunds (A-06-07)
--   revise this guard.
-- Rollback: restore A-06-04b's invoice_guard; drop the foreign key, the triggers, the function and
-- the policies; disable RLS and revoke the grants. The tables go with a contract migration.
ALTER TABLE "receipt" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "receipt" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "receipt" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "receipt" TO shifa_app;
--> statement-breakpoint
CREATE POLICY receipt_tenant_isolation ON "receipt"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "receipt_line" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "receipt_line" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "receipt_line" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "receipt_line" TO shifa_app;
--> statement-breakpoint
CREATE POLICY receipt_line_tenant_isolation ON "receipt_line"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "receipt_invoice" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "receipt_invoice" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "receipt_invoice" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "receipt_invoice" TO shifa_app;
--> statement-breakpoint
CREATE POLICY receipt_invoice_tenant_isolation ON "receipt_invoice"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "payment_allocation" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "payment_allocation" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "payment_allocation" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "payment_allocation" TO shifa_app;
--> statement-breakpoint
CREATE POLICY payment_allocation_tenant_isolation ON "payment_allocation"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "receipt_print" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "receipt_print" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "receipt_print" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "receipt_print" TO shifa_app;
--> statement-breakpoint
CREATE POLICY receipt_print_tenant_isolation ON "receipt_print"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "receipt_counter" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "receipt_counter" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "receipt_counter" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "receipt_counter" TO shifa_app;
--> statement-breakpoint
CREATE POLICY receipt_counter_tenant_isolation ON "receipt_counter"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE FUNCTION public.receipt_append_only() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  RAISE EXCEPTION 'a receipt is never changed or deleted' USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER receipt_append_only BEFORE UPDATE OR DELETE ON "receipt"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_append_only();
--> statement-breakpoint
CREATE TRIGGER receipt_line_append_only BEFORE UPDATE OR DELETE ON "receipt_line"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_append_only();
--> statement-breakpoint
CREATE TRIGGER receipt_invoice_append_only BEFORE UPDATE OR DELETE ON "receipt_invoice"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_append_only();
--> statement-breakpoint
CREATE TRIGGER payment_allocation_append_only BEFORE UPDATE OR DELETE ON "payment_allocation"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_append_only();
--> statement-breakpoint
CREATE TRIGGER receipt_print_append_only BEFORE UPDATE OR DELETE ON "receipt_print"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_append_only();
--> statement-breakpoint
CREATE INDEX "cash_movement_tenant_id_receipt_id_idx" ON "cash_movement" ("tenant_id","receipt_id");
--> statement-breakpoint
ALTER TABLE "cash_movement" ADD CONSTRAINT "cash_movement_receipt_fk"
  FOREIGN KEY ("tenant_id","receipt_id") REFERENCES "receipt"("tenant_id","id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.invoice_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF OLD.state <> 'draft' AND NEW.state = 'draft' THEN
    RAISE EXCEPTION 'an issued invoice is never a draft again' USING ERRCODE = '42501';
  END IF;
  IF OLD.state = 'voided' AND NEW.state <> 'voided' THEN
    RAISE EXCEPTION 'a voided invoice stays voided' USING ERRCODE = '42501';
  END IF;
  IF OLD.number IS NOT NULL
     AND (NEW.number IS DISTINCT FROM OLD.number
          OR NEW.number_year IS DISTINCT FROM OLD.number_year) THEN
    RAISE EXCEPTION 'an invoice number is written once' USING ERRCODE = '42501';
  END IF;
  IF OLD.state <> 'draft'
     AND (NEW.currency IS DISTINCT FROM OLD.currency
          OR NEW.subtotal_minor IS DISTINCT FROM OLD.subtotal_minor
          OR NEW.discount_minor IS DISTINCT FROM OLD.discount_minor
          OR NEW.total_minor IS DISTINCT FROM OLD.total_minor) THEN
    RAISE EXCEPTION 'an issued invoice keeps its currency and totals' USING ERRCODE = '42501';
  END IF;
  IF OLD.currency_lock IS NOT NULL AND NEW.currency_lock IS DISTINCT FROM OLD.currency_lock THEN
    RAISE EXCEPTION 'an invoice currency lock is written once' USING ERRCODE = '42501';
  END IF;
  IF NEW.paid_minor IS DISTINCT FROM OLD.paid_minor THEN
    IF NEW.paid_minor < OLD.paid_minor OR NEW.paid_minor > NEW.total_minor
       OR OLD.state NOT IN ('issued', 'partly_paid') THEN
      RAISE EXCEPTION 'a payment only raises what an issued invoice has paid, up to its total'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  IF NEW.state IS DISTINCT FROM OLD.state OR NEW.paid_minor IS DISTINCT FROM OLD.paid_minor THEN
    IF NEW.state IN ('partly_paid', 'paid')
       AND OLD.state NOT IN ('issued', 'partly_paid', NEW.state)
       AND NOT (OLD.state = 'draft' AND NEW.state = 'paid' AND NEW.total_minor = 0) THEN
      RAISE EXCEPTION 'only an issued invoice takes a payment' USING ERRCODE = '42501';
    END IF;
    IF (OLD.state = 'paid' AND NEW.state IN ('issued', 'partly_paid'))
       OR (OLD.state = 'partly_paid' AND NEW.state = 'issued') THEN
      RAISE EXCEPTION 'an invoice state moves forward with its payments' USING ERRCODE = '42501';
    END IF;
    IF (NEW.state = 'paid' AND NEW.paid_minor <> NEW.total_minor)
       OR (NEW.state = 'partly_paid'
           AND NOT (NEW.paid_minor > 0 AND NEW.paid_minor < NEW.total_minor))
       OR (NEW.state IN ('draft', 'issued') AND NEW.paid_minor <> 0) THEN
      RAISE EXCEPTION 'an invoice state matches what it has paid' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
