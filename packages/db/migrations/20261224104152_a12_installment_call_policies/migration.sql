-- A-12-02 (expand): row security, grants and guard of the installment calls
-- (20261224104147_a12_installment_calls), and the sign of an allocation tied to its receipt.
-- Runs as shifa_owner, which is NOBYPASSRLS; the triggers run as the caller, under its row security.
-- * installment_call (tenant, append-only): read and add only; receipt_append_only refuses UPDATE
--   and DELETE for every role.
-- * payment_allocation_sign: an allocation is negative on a refund and positive on a payment or a
--   deposit (backlog A-06-07 security L5): the reports and the doctors' shares sum allocations.
--   Rows written before it are checked first, with FORCE RLS lifted for the check and set again;
--   a row that breaks the rule stops the migration, so it is looked at and never hidden.
-- Rollback: drop the triggers, the function and the policy; disable RLS and revoke the grants (the
-- table goes with a contract migration).
ALTER TABLE "installment_call" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "installment_call" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "installment_call" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "installment_call" TO shifa_app;
--> statement-breakpoint
CREATE POLICY installment_call_tenant_isolation ON "installment_call"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE TRIGGER installment_call_append_only BEFORE UPDATE OR DELETE ON "installment_call"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_append_only();
--> statement-breakpoint
ALTER TABLE "receipt" NO FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "payment_allocation" NO FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
DO $$
DECLARE
  wrong bigint;
BEGIN
  SELECT count(*) INTO wrong
    FROM public.payment_allocation a
    JOIN public.receipt r ON r.tenant_id = a.tenant_id AND r.id = a.receipt_id
   WHERE (a.amount_minor < 0) <> (r.kind = 'refund');
  IF wrong > 0 THEN
    RAISE EXCEPTION '% allocations have the wrong sign for their receipt', wrong
      USING ERRCODE = '23514';
  END IF;
END;
$$;
--> statement-breakpoint
ALTER TABLE "payment_allocation" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "receipt" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE FUNCTION public.payment_allocation_sign() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  receipt_kind text;
BEGIN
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
REVOKE ALL ON FUNCTION public.payment_allocation_sign() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER payment_allocation_sign BEFORE INSERT ON "payment_allocation"
  FOR EACH ROW EXECUTE FUNCTION public.payment_allocation_sign();
