-- A-06-08 (expand): invoice_guard() revised for refunds written in a savepoint. A refund's fall
-- in what an invoice has paid was accepted only from a refund row written by the top-level
-- transaction (`xmin` = pg_current_xact_id()); the offline sync applies each command in a
-- savepoint, where a row's `xmin` is the savepoint's own id. The refund now also stands when it is
-- the receipt the transaction marked in `app.refund_receipt` (set by the API's refund write with
-- set_config(..., true), cleared by every wrapper's contextSetup()); every other rule is as
-- A-06-07's (20261213201910_a06_credit_plans_policies).
-- Rollback: restore A-06-07's invoice_guard().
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
