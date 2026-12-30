-- B-02-07 (expand): row security, grants and guards of what 20261230044542_b02_charging added. Runs
-- as shifa_owner, which is NOBYPASSRLS; the triggers run as the caller, under its row security. That
-- migration adds tables and columns (nullable, or a constant default: no row is rewritten), makes the
-- two unique indexes of a draft wider by its currency, and widens word checks.
-- * dental_done, dental_done_record, dental_charge, dental_review (tenant): never deleted. A work is
--   taken back by `undone_at`; a charge and a review row end once and stay as they ended; the units
--   of a charge only fall; its line is a treatment's line of its invoice.
-- * invoice_line_doctor, invoice_reduction, invoice_reduction_line (tenant, append-only): read and
--   add only, whoever runs it.
-- * installment_plan: what was paid before the plan falls with the rest when its invoice is reduced,
--   and only in the transaction that reduces it.
-- * invoice_guard (replaces 20261213235235's): what an issued invoice asks for is its total less
--   what was reduced; `reduced_minor` is always the sum of its reductions and never falls.
-- * payment_allocation_sign (replaces 20261224120556's): the rows that a reduction moves between the
--   lines of a receipt take either sign.
-- * invoice_reduction_adds_up: at commit a reduction equals its lines and is on its invoice, takes
--   only treatments off and no more than was charged, and what it moved sums to zero by receipt.
-- Rollback, before the first treatment is charged: restore the two replaced functions, drop the
-- policies, triggers and functions, revoke the grants; tables and columns go with a contract
-- migration. After it, only the code goes back: older code charges nothing at the chair, and would ask
-- a reduced invoice's full total, so invoices with `reduced_minor` > 0 are settled first.
ALTER TABLE "dental_done" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_done" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_done" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("plan_item_id", "service_id", "units", "teeth", "how", "undone_at")
  ON "dental_done" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_done_tenant_isolation ON "dental_done"
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_done_record" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_done_record" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_done_record" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("done", "held")
  ON "dental_done_record" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_done_record_tenant_isolation ON "dental_done_record"
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_charge" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_charge" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_charge" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("units", "invoice_id", "line_id", "ended_at", "ended_how")
  ON "dental_charge" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_charge_tenant_isolation ON "dental_charge"
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_review" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_review" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_review" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("units", "ended_at", "ended_how", "ended_by", "reason")
  ON "dental_review" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_review_tenant_isolation ON "dental_review"
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "invoice_line_doctor" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "invoice_line_doctor" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "invoice_line_doctor" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT
  ON "invoice_line_doctor" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE ("paid_before_minor") ON "installment_plan" TO shifa_app;
--> statement-breakpoint
CREATE POLICY invoice_line_doctor_tenant_isolation ON "invoice_line_doctor"
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "invoice_reduction" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "invoice_reduction" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "invoice_reduction" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT
  ON "invoice_reduction" TO shifa_app;
--> statement-breakpoint
CREATE POLICY invoice_reduction_tenant_isolation ON "invoice_reduction"
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "invoice_reduction_line" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "invoice_reduction_line" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "invoice_reduction_line" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT
  ON "invoice_reduction_line" TO shifa_app;
--> statement-breakpoint
CREATE POLICY invoice_reduction_line_tenant_isolation ON "invoice_reduction_line"
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE FUNCTION public.dental_done_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  moves constant text[] := ARRAY['plan_item_id', 'service_id', 'units', 'teeth', 'how', 'undone_at'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'work that was recorded is taken back, never deleted' USING ERRCODE = '42501';
  END IF;
  IF (to_jsonb(NEW) - moves) IS DISTINCT FROM (to_jsonb(OLD) - moves) THEN
    RAISE EXCEPTION 'work keeps its visit, its day and its dentist' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_done_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.dental_done_record_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'work that was recorded is taken back, never deleted' USING ERRCODE = '42501';
  END IF;
  IF (to_jsonb(NEW) - ARRAY['done', 'held']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['done', 'held'])
  THEN
    RAISE EXCEPTION 'work keeps the records it is made of' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_done_record_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.dental_charge_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  moves constant text[] := ARRAY['units', 'invoice_id', 'line_id', 'ended_at', 'ended_how'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'a charge ends, it is never deleted' USING ERRCODE = '42501';
  END IF;
  IF OLD.ended_at IS NOT NULL AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'a charge that ended stays as it ended' USING ERRCODE = '42501';
  END IF;
  IF NEW.units > OLD.units OR (to_jsonb(NEW) - moves) IS DISTINCT FROM (to_jsonb(OLD) - moves) THEN
    RAISE EXCEPTION 'a charge keeps what it is for, and its units only fall'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_charge_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.dental_charge_line() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF NEW.line_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.invoice_line l
     WHERE l.tenant_id = NEW.tenant_id AND l.id = NEW.line_id AND l.invoice_id = NEW.invoice_id
       AND l.treatment IS NOT NULL) THEN
    RAISE EXCEPTION 'a treatment is charged by a line of its own, of its invoice'
      USING ERRCODE = '23514', CONSTRAINT = 'dental_charge_line_of_invoice';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_charge_line() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.dental_review_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  moves constant text[] := ARRAY['units', 'ended_at', 'ended_how', 'ended_by', 'reason'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'a row to review ends, it is never deleted' USING ERRCODE = '42501';
  END IF;
  IF OLD.ended_at IS NOT NULL AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'a reviewed row stays as it ended' USING ERRCODE = '42501';
  END IF;
  IF (to_jsonb(NEW) - moves) IS DISTINCT FROM (to_jsonb(OLD) - moves) THEN
    RAISE EXCEPTION 'a row to review keeps what it is about' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_review_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.invoice_kept_append_only() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  RAISE EXCEPTION 'what was taken off an invoice, and whose it is, is never changed or deleted'
    USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.invoice_kept_append_only() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER dental_done_guard BEFORE UPDATE OR DELETE ON "dental_done"
  FOR EACH ROW EXECUTE FUNCTION public.dental_done_guard();
--> statement-breakpoint
CREATE TRIGGER dental_done_record_guard BEFORE UPDATE OR DELETE ON "dental_done_record"
  FOR EACH ROW EXECUTE FUNCTION public.dental_done_record_guard();
--> statement-breakpoint
CREATE TRIGGER dental_review_guard BEFORE UPDATE OR DELETE ON "dental_review"
  FOR EACH ROW EXECUTE FUNCTION public.dental_review_guard();
--> statement-breakpoint
CREATE TRIGGER dental_charge_guard BEFORE UPDATE OR DELETE ON "dental_charge"
  FOR EACH ROW EXECUTE FUNCTION public.dental_charge_guard();
--> statement-breakpoint
CREATE TRIGGER dental_charge_line AFTER INSERT OR UPDATE ON "dental_charge"
  FOR EACH ROW EXECUTE FUNCTION public.dental_charge_line();
--> statement-breakpoint
CREATE TRIGGER invoice_line_doctor_append_only BEFORE UPDATE OR DELETE ON "invoice_line_doctor"
  FOR EACH ROW EXECUTE FUNCTION public.invoice_kept_append_only();
--> statement-breakpoint
CREATE TRIGGER invoice_reduction_append_only BEFORE UPDATE OR DELETE ON "invoice_reduction"
  FOR EACH ROW EXECUTE FUNCTION public.invoice_kept_append_only();
--> statement-breakpoint
CREATE TRIGGER invoice_reduction_line_append_only BEFORE UPDATE OR DELETE ON "invoice_reduction_line"
  FOR EACH ROW EXECUTE FUNCTION public.invoice_kept_append_only();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.invoice_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  issuing boolean := OLD.state = 'draft' AND NEW.state <> 'draft' AND NEW.issued_at IS NOT NULL;
  -- What it still asks for in all: its total less what was reduced (spec B-02b criterion 17).
  due bigint := NEW.total_minor - NEW.reduced_minor;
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
  IF NEW.reduced_minor IS DISTINCT FROM OLD.reduced_minor
     AND (OLD.state NOT IN ('issued', 'partly_paid', 'paid') OR NEW.reduced_minor < OLD.reduced_minor
          OR NEW.reduced_minor <> (SELECT coalesce(sum(r.amount_minor), 0)
                                     FROM public.invoice_reduction r
                                    WHERE r.tenant_id = NEW.tenant_id AND r.invoice_id = NEW.id)) THEN
    RAISE EXCEPTION 'an issued invoice is reduced by its reductions alone' USING ERRCODE = '42501';
  END IF;
  IF NEW.paid_minor < OLD.paid_minor THEN
    -- Down only at issue to the total (a deposit's excess became credit), or by a refund of the
    -- same amount written for this invoice in this transaction: by its top-level transaction, or
    -- the refund the transaction marked (`app.refund_receipt`), written in a savepoint.
    IF NOT (issuing AND OLD.paid_minor > NEW.total_minor AND NEW.paid_minor = NEW.total_minor)
       AND NOT EXISTS (
         SELECT 1 FROM public.receipt_invoice ri
           JOIN public.receipt r ON r.tenant_id = ri.tenant_id AND r.id = ri.receipt_id
          WHERE ri.tenant_id = NEW.tenant_id AND ri.invoice_id = NEW.id AND r.kind = 'refund'
            AND ri.applied_minor = OLD.paid_minor - NEW.paid_minor
            AND (ri.xmin = pg_current_xact_id()::xid
                 OR ri.receipt_id::text = current_setting('app.refund_receipt', true))) THEN
      RAISE EXCEPTION 'what an invoice has paid falls only by a refund' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.paid_minor > OLD.paid_minor THEN
    IF OLD.state NOT IN ('draft', 'issued', 'partly_paid')
       OR (NEW.state <> 'draft' AND NEW.paid_minor > due) THEN
      RAISE EXCEPTION 'a payment only raises what an open invoice has paid, up to what it asks for'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  IF NEW.state IS DISTINCT FROM OLD.state OR NEW.paid_minor IS DISTINCT FROM OLD.paid_minor
     OR NEW.reduced_minor IS DISTINCT FROM OLD.reduced_minor THEN
    IF NEW.state IN ('partly_paid', 'paid')
       AND OLD.state NOT IN ('issued', 'partly_paid', 'paid') AND NOT issuing THEN
      RAISE EXCEPTION 'only an issued invoice takes a payment' USING ERRCODE = '42501';
    END IF;
    IF NEW.paid_minor >= OLD.paid_minor
       AND ((OLD.state = 'paid' AND NEW.state IN ('issued', 'partly_paid'))
            OR (OLD.state = 'partly_paid' AND NEW.state = 'issued')) THEN
      RAISE EXCEPTION 'an invoice state moves back only with a refund' USING ERRCODE = '42501';
    END IF;
    IF (NEW.state = 'paid' AND NEW.paid_minor <> due)
       OR (NEW.state = 'partly_paid'
           AND NOT (NEW.paid_minor > 0 AND NEW.paid_minor < due))
       OR (NEW.state = 'issued' AND NEW.paid_minor <> 0)
       OR (NEW.state = 'draft' AND NEW.paid_minor < 0) THEN
      RAISE EXCEPTION 'an invoice state matches what it has paid' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.payment_allocation_sign() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  receipt_kind text;
BEGIN
  -- What a reduction moves off a line onto the others (invoice_reduction_adds_up).
  IF NEW.reduction_id IS NOT NULL THEN
    RETURN NEW;
  END IF;
  SELECT r.kind INTO receipt_kind FROM public.receipt r
   WHERE r.tenant_id = NEW.tenant_id AND r.id = NEW.receipt_id;
  -- No receipt: the foreign key refuses the row.
  IF receipt_kind IS NOT NULL AND (NEW.amount_minor < 0) <> (receipt_kind = 'refund') THEN
    RAISE EXCEPTION 'an allocation is negative on a refund only'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_allocation_sign_check';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE FUNCTION public.invoice_reduction_adds_up() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  reduction uuid := CASE WHEN TG_TABLE_NAME = 'invoice_reduction'
                         THEN (to_jsonb(NEW) ->> 'id')::uuid
                         ELSE (to_jsonb(NEW) ->> 'reduction_id')::uuid END;
  r public.invoice_reduction%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.invoice_reduction x
   WHERE x.tenant_id = NEW.tenant_id AND x.id = reduction;
  IF (SELECT coalesce(sum(l.amount_minor), 0) FROM public.invoice_reduction_line l
       WHERE l.tenant_id = r.tenant_id AND l.reduction_id = r.id) <> r.amount_minor THEN
    RAISE EXCEPTION 'a reduction is the sum of its lines'
      USING ERRCODE = '23514', CONSTRAINT = 'invoice_reduction_adds_up';
  END IF;
  IF (SELECT i.reduced_minor FROM public.invoice i
       WHERE i.tenant_id = r.tenant_id AND i.id = r.invoice_id)
     <> (SELECT sum(x.amount_minor) FROM public.invoice_reduction x
          WHERE x.tenant_id = r.tenant_id AND x.invoice_id = r.invoice_id) THEN
    RAISE EXCEPTION 'a reduction is on its invoice'
      USING ERRCODE = '23514', CONSTRAINT = 'invoice_reduction_adds_up';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.invoice_reduction_line l
      LEFT JOIN public.invoice_line c
        ON c.tenant_id = l.tenant_id AND c.id = l.invoice_line_id AND c.invoice_id = l.invoice_id
     WHERE l.tenant_id = r.tenant_id AND l.invoice_id = r.invoice_id
     GROUP BY l.invoice_line_id, c.quantity, c.total_minor, c.treatment
    HAVING c.treatment IS NULL OR sum(l.units) > c.quantity
        OR sum(l.amount_minor) > c.total_minor) THEN
    RAISE EXCEPTION 'a reduction takes treatments off, no more than were charged'
      USING ERRCODE = '23514', CONSTRAINT = 'invoice_reduction_adds_up';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.payment_allocation a
     WHERE a.tenant_id = r.tenant_id AND a.reduction_id = r.id
     GROUP BY a.receipt_id HAVING sum(a.amount_minor) <> 0) THEN
    RAISE EXCEPTION 'what a reduction moves between the lines of a receipt sums to zero'
      USING ERRCODE = '23514', CONSTRAINT = 'invoice_reduction_adds_up';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.invoice_reduction_adds_up() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.installment_plan_paid_before() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF NEW.paid_before_minor > OLD.paid_before_minor OR NEW.paid_before_minor < 0
     OR NOT EXISTS (
       SELECT 1 FROM public.invoice_reduction r
        WHERE r.tenant_id = NEW.tenant_id AND r.invoice_id = NEW.invoice_id
          AND r.xmin = pg_current_xact_id()::xid) THEN
    RAISE EXCEPTION 'what was paid before a plan falls only with a reduction of its invoice'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.installment_plan_paid_before() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER installment_plan_paid_before BEFORE UPDATE ON "installment_plan"
  FOR EACH ROW WHEN (NEW.paid_before_minor IS DISTINCT FROM OLD.paid_before_minor)
  EXECUTE FUNCTION public.installment_plan_paid_before();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER invoice_reduction_adds_up AFTER INSERT ON "invoice_reduction"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.invoice_reduction_adds_up();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER invoice_reduction_line_adds_up AFTER INSERT ON "invoice_reduction_line"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.invoice_reduction_adds_up();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER payment_allocation_adds_up AFTER INSERT ON "payment_allocation"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (NEW.reduction_id IS NOT NULL) EXECUTE FUNCTION public.invoice_reduction_adds_up();
