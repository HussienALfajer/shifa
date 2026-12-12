-- A-06-04b (security review N5): the database keeps what the API promises about issued invoices.
-- Runs as shifa_owner; the triggers run as the caller, under its row security.
-- * invoice_guard: a state never goes back (an issued or voided invoice is never a draft again,
--   a voided one stays voided); a number and its year are written once; once issued, the
--   currency and the totals stay as issued (payments change `paid_minor` only, A-06-06).
-- * invoice_line_guard: the lines of an invoice that is no longer a draft are never added,
--   deleted or changed, except their lab cost (gap 61, audited by the API).
-- Rollback: drop both triggers and functions.
CREATE FUNCTION public.invoice_guard() RETURNS trigger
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
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER invoice_guard BEFORE UPDATE ON "invoice"
  FOR EACH ROW EXECUTE FUNCTION public.invoice_guard();
--> statement-breakpoint
CREATE FUNCTION public.invoice_line_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  invoice_state text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    SELECT i.state INTO invoice_state FROM public.invoice i
     WHERE i.tenant_id = OLD.tenant_id AND i.id = OLD.invoice_id;
  ELSE
    SELECT i.state INTO invoice_state FROM public.invoice i
     WHERE i.tenant_id = NEW.tenant_id AND i.id = NEW.invoice_id;
  END IF;
  IF invoice_state IS NULL OR invoice_state = 'draft' THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE'
     AND (to_jsonb(NEW) - 'lab_cost_minor') = (to_jsonb(OLD) - 'lab_cost_minor') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'the lines of an issued invoice change only in their lab cost'
    USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER invoice_line_guard BEFORE INSERT OR UPDATE OR DELETE ON "invoice_line"
  FOR EACH ROW EXECUTE FUNCTION public.invoice_line_guard();
