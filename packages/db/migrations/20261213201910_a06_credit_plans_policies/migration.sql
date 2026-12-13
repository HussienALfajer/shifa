-- A-06-07 (expand): row security, grants and guards of credit, plans and commission rules
-- (20261213201852_a06_credit_plans_refunds), the credit back-fill and invoice_guard() revised.
-- Runs as shifa_owner, which is NOBYPASSRLS; the triggers run as the caller, under its row security.
-- * patient_credit_entry (tenant, append-only): read and add only; receipt_append_only refuses
--   UPDATE and DELETE; patient_credit_guard refuses a row taking a chart's balance below zero;
--   patient_merged_child_guard refuses rows of a merged chart (A-03's guard).
-- * installment_plan (tenant): read, add and update its version and down payment in place (column
--   grants); never deleted.
-- * installment (tenant): read, add, and set `retired_at` once (column grant); installment_guard
--   refuses any other change and every delete.
-- * commission_rule (tenant, append-only): read and add only; receipt_append_only refuses UPDATE
--   and DELETE.
-- * Back-fill: every receipt's `to_credit_minor` (A-06-06) becomes a `receipt_residue` entry, with
--   FORCE RLS lifted for the copy and set again.
-- * invoice_guard (replaces A-06-06's): as before, and
--   - a draft may hold a deposit (`paid_minor` above zero, even above its total) and stays a draft;
--     at its issue the paid amount falls to the total when it was above (OD-206) and the state
--     follows it (partly_paid or paid);
--   - `paid_minor` falls otherwise only by a refund receipt of the same amount written for the
--     invoice in the same transaction, and the state moves back with it (paid → partly_paid →
--     issued);
--   - a locked currency never changes; an invoice with something paid is never voided (backlog
--     A-06-06 security N3).
-- Rollback: restore A-06-06's invoice_guard; drop the triggers, the functions and the policies;
-- disable RLS and revoke the grants; the back-filled entries go with the table (contract
-- migration).
ALTER TABLE "patient_credit_entry" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "patient_credit_entry" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "patient_credit_entry" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "patient_credit_entry" TO shifa_app;
--> statement-breakpoint
CREATE POLICY patient_credit_entry_tenant_isolation ON "patient_credit_entry"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "installment_plan" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "installment_plan" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "installment_plan" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "installment_plan" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE ("version", "down_payment_minor", "updated_by", "updated_at") ON "installment_plan"
  TO shifa_app;
--> statement-breakpoint
CREATE POLICY installment_plan_tenant_isolation ON "installment_plan"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "installment" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "installment" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "installment" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "installment" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE ("retired_at") ON "installment" TO shifa_app;
--> statement-breakpoint
CREATE POLICY installment_tenant_isolation ON "installment"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "commission_rule" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "commission_rule" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "commission_rule" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "commission_rule" TO shifa_app;
--> statement-breakpoint
CREATE POLICY commission_rule_tenant_isolation ON "commission_rule"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE TRIGGER patient_credit_entry_append_only BEFORE UPDATE OR DELETE ON "patient_credit_entry"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_append_only();
--> statement-breakpoint
CREATE TRIGGER commission_rule_append_only BEFORE UPDATE OR DELETE ON "commission_rule"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_append_only();
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE ON "patient_credit_entry"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
CREATE FUNCTION public.patient_credit_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  held bigint;
BEGIN
  IF NEW.amount_minor < 0 THEN
    -- One spender per chart at a time, on the API's own key (lockCredit), so two transactions
    -- never both see the same balance; the sum below then reads every committed spend.
    PERFORM pg_advisory_xact_lock(hashtext(NEW.tenant_id::text),
      hashtext('credit:' || NEW.patient_id::text));
    SELECT coalesce(sum(e.amount_minor), 0) INTO held FROM public.patient_credit_entry e
     WHERE e.tenant_id = NEW.tenant_id AND e.patient_id = NEW.patient_id;
    IF held + NEW.amount_minor < 0 THEN
      RAISE EXCEPTION 'a patient''s credit never falls below zero'
        USING ERRCODE = '23514', CONSTRAINT = 'patient_credit_entry_balance_check';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.patient_credit_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER patient_credit_guard BEFORE INSERT ON "patient_credit_entry"
  FOR EACH ROW EXECUTE FUNCTION public.patient_credit_guard();
--> statement-breakpoint
CREATE FUNCTION public.installment_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'an installment is retired, never deleted' USING ERRCODE = '42501';
  END IF;
  IF OLD.retired_at IS NOT NULL OR NEW.retired_at IS NULL
     OR NEW.plan_id IS DISTINCT FROM OLD.plan_id OR NEW.position IS DISTINCT FROM OLD.position
     OR NEW.due_date IS DISTINCT FROM OLD.due_date
     OR NEW.amount_minor IS DISTINCT FROM OLD.amount_minor
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'an installment only changes by being retired, once' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.installment_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER installment_guard BEFORE UPDATE OR DELETE ON "installment"
  FOR EACH ROW EXECUTE FUNCTION public.installment_guard();
--> statement-breakpoint
ALTER TABLE "receipt" NO FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "patient_credit_entry" NO FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
INSERT INTO "patient_credit_entry"
  ("tenant_id", "patient_id", "branch_id", "source", "amount_minor", "base_currency",
   "receipt_id", "created_by", "created_at")
SELECT r.tenant_id, r.patient_id, r.branch_id, 'receipt_residue', r.to_credit_minor,
       r.base_currency, r.id, r.created_by, r.created_at
  FROM "receipt" r
 WHERE r.to_credit_minor IS NOT NULL AND r.to_credit_minor > 0;
--> statement-breakpoint
ALTER TABLE "patient_credit_entry" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "receipt" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.invoice_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  issuing boolean := OLD.state = 'draft' AND NEW.state <> 'draft' AND NEW.issued_at IS NOT NULL;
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
  IF OLD.currency_lock IS NOT NULL
     AND (NEW.currency_lock IS DISTINCT FROM OLD.currency_lock
          OR NEW.currency IS DISTINCT FROM OLD.currency) THEN
    RAISE EXCEPTION 'an invoice currency lock is written once and holds' USING ERRCODE = '42501';
  END IF;
  IF NEW.state = 'voided' AND NEW.paid_minor <> 0 THEN
    RAISE EXCEPTION 'an invoice with payments is refunded or credited before its void'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.paid_minor < OLD.paid_minor THEN
    -- Down only at issue to the total (a deposit's excess became credit), or by a refund of the
    -- same amount written for this invoice in this transaction.
    IF NOT (issuing AND OLD.paid_minor > NEW.total_minor AND NEW.paid_minor = NEW.total_minor)
       AND NOT EXISTS (
         SELECT 1 FROM public.receipt_invoice ri
           JOIN public.receipt r ON r.tenant_id = ri.tenant_id AND r.id = ri.receipt_id
          WHERE ri.tenant_id = NEW.tenant_id AND ri.invoice_id = NEW.id AND r.kind = 'refund'
            AND ri.applied_minor = OLD.paid_minor - NEW.paid_minor
            AND ri.xmin = pg_current_xact_id()::xid) THEN
      RAISE EXCEPTION 'what an invoice has paid falls only by a refund' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.paid_minor > OLD.paid_minor THEN
    IF OLD.state NOT IN ('draft', 'issued', 'partly_paid')
       OR (NEW.state <> 'draft' AND NEW.paid_minor > NEW.total_minor) THEN
      RAISE EXCEPTION 'a payment only raises what an open invoice has paid, up to its total'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  IF NEW.state IS DISTINCT FROM OLD.state OR NEW.paid_minor IS DISTINCT FROM OLD.paid_minor THEN
    IF NEW.state IN ('partly_paid', 'paid')
       AND OLD.state NOT IN ('issued', 'partly_paid', 'paid') AND NOT issuing THEN
      RAISE EXCEPTION 'only an issued invoice takes a payment' USING ERRCODE = '42501';
    END IF;
    IF NEW.paid_minor >= OLD.paid_minor
       AND ((OLD.state = 'paid' AND NEW.state IN ('issued', 'partly_paid'))
            OR (OLD.state = 'partly_paid' AND NEW.state = 'issued')) THEN
      RAISE EXCEPTION 'an invoice state moves back only with a refund' USING ERRCODE = '42501';
    END IF;
    IF (NEW.state = 'paid' AND NEW.paid_minor <> NEW.total_minor)
       OR (NEW.state = 'partly_paid'
           AND NOT (NEW.paid_minor > 0 AND NEW.paid_minor < NEW.total_minor))
       OR (NEW.state = 'issued' AND NEW.paid_minor <> 0)
       OR (NEW.state = 'draft' AND NEW.paid_minor < 0) THEN
      RAISE EXCEPTION 'an invoice state matches what it has paid' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
