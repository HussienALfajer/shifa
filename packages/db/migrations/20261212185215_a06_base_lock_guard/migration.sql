-- A-06-04b: the base currency locked at the first posting (20261212185211_a06_base_lock adds
-- billing_setup.locked_base). billing_setup_guard now also refuses changing locked_base once set,
-- so a later change of the settings cascade's default never moves a locked clinic's base (A-06-02
-- security review N2). Runs as shifa_owner.
-- Rollback: restore the A-06-02 body of billing_setup_guard (first_posting_at and version only).
CREATE OR REPLACE FUNCTION public.billing_setup_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF OLD.first_posting_at IS NOT NULL
     AND NEW.first_posting_at IS DISTINCT FROM OLD.first_posting_at THEN
    RAISE EXCEPTION 'the first financial posting is set once' USING ERRCODE = '42501';
  END IF;
  IF OLD.locked_base IS NOT NULL
     AND NEW.locked_base IS DISTINCT FROM OLD.locked_base THEN
    RAISE EXCEPTION 'the locked base currency is set once' USING ERRCODE = '42501';
  END IF;
  IF NEW.version < OLD.version THEN
    RAISE EXCEPTION 'the billing settings version never goes back' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
