-- A-06-08 (expand): row security, grants, guards and change triggers of offline cash
-- (20261213224009_a06_offline_cash). Runs as shifa_owner, which is NOBYPASSRLS; the triggers run as
-- the caller, under its row security.
-- * billing_device_counter (tenant): read, add and move its own clinic's rows (tenant policy);
--   never deleted.
-- * cash_movement_closed_guard (replaces A-06-05's) and receipt_session_guard (new): a movement or
--   a receipt goes only on an open session, except a `late` row, which needs `app.late_movement`
--   = 'on' (set by the offline sync in its own transaction, cleared by every wrapper) and a
--   session that is not open (OD-208: the cash of a session closed before the device synced).
-- * The change counter notes billing rows at COMMIT, as A-05-08's triggers do: an invoice, a
--   receipt and a cash session for their branch; a branch price for its branch; a service and a
--   clinic-wide rate for every active branch; a branch rate for its branch. The date is the
--   branch's local date at the transaction's time.
-- Rollback: drop the change triggers and their functions; restore A-06-05's
-- cash_movement_closed_guard; drop receipt_session_guard; drop the policy, disable RLS and revoke
-- the grants on billing_device_counter (the table goes with a contract migration).
ALTER TABLE "billing_device_counter" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "billing_device_counter" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "billing_device_counter" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "billing_device_counter" TO shifa_app;
--> statement-breakpoint
CREATE POLICY billing_device_counter_tenant_isolation ON "billing_device_counter"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.cash_movement_closed_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  open_now boolean;
BEGIN
  -- A session this clinic cannot see is left to the tenant policy and the foreign key.
  SELECT s.state = 'open' INTO open_now FROM public.cash_session s
   WHERE s.tenant_id = NEW.tenant_id AND s.id = NEW.session_id;
  IF NEW.late THEN
    IF coalesce(current_setting('app.late_movement', true), '') <> 'on' THEN
      RAISE EXCEPTION 'a late cash movement is written by the offline sync only'
        USING ERRCODE = '42501';
    END IF;
    IF open_now THEN
      RAISE EXCEPTION 'a late cash movement goes on a session that is not open'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  -- Only an open session takes a movement (counted, awaiting approval or closed: never).
  IF open_now IS NOT NULL AND NOT open_now THEN
    RAISE EXCEPTION 'only an open cash session takes a movement' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE FUNCTION public.receipt_session_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  open_now boolean;
BEGIN
  IF NEW.session_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT s.state = 'open' INTO open_now FROM public.cash_session s
   WHERE s.tenant_id = NEW.tenant_id AND s.id = NEW.session_id;
  IF NEW.late THEN
    IF coalesce(current_setting('app.late_movement', true), '') <> 'on' THEN
      RAISE EXCEPTION 'a late receipt is written by the offline sync only' USING ERRCODE = '42501';
    END IF;
    IF open_now THEN
      RAISE EXCEPTION 'a late receipt goes on a session that is not open' USING ERRCODE = '42501';
    END IF;
  ELSIF open_now IS NOT NULL AND NOT open_now THEN
    RAISE EXCEPTION 'only an open cash session takes a receipt' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.receipt_session_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER receipt_session_guard BEFORE INSERT ON "receipt"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_session_guard();
--> statement-breakpoint
CREATE FUNCTION public.offline_change_branch(p_tenant uuid, p_entity text, p_id uuid,
                                             p_branch uuid) RETURNS void
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
DECLARE
  d date;
BEGIN
  SELECT (now() AT TIME ZONE b.time_zone)::date INTO d FROM public.branch b
   WHERE b.tenant_id = p_tenant AND b.id = p_branch;
  IF d IS NOT NULL THEN
    PERFORM public.offline_change_note(p_tenant, p_entity, p_id, p_branch, d);
  END IF;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_branch(uuid, text, uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.offline_change_branch(uuid, text, uuid, uuid) TO shifa_app;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_branches(p_tenant uuid, p_entity text, p_id uuid)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
DECLARE
  b record;
BEGIN
  -- Every active branch: a null id names the branch itself (a clinic-wide rate).
  FOR b IN SELECT x.id, x.time_zone FROM public.branch x
            WHERE x.tenant_id = p_tenant AND x.archived_at IS NULL ORDER BY x.id LOOP
    PERFORM public.offline_change_note(p_tenant, p_entity, coalesce(p_id, b.id), b.id,
                                       (now() AT TIME ZONE b.time_zone)::date);
  END LOOP;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_branches(uuid, text, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.offline_change_branches(uuid, text, uuid) TO shifa_app;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_billing_row() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
DECLARE
  entity text := TG_ARGV[0];
  r record;
BEGIN
  IF TG_OP = 'DELETE' THEN r := OLD; ELSE r := NEW; END IF;
  PERFORM public.offline_change_branch(r.tenant_id, entity, r.id, r.branch_id);
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_billing_row() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_branch_price() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM public.offline_change_branch(OLD.tenant_id, 'service', OLD.service_id, OLD.branch_id);
  END IF;
  IF TG_OP <> 'DELETE' THEN
    PERFORM public.offline_change_branch(NEW.tenant_id, 'service', NEW.service_id, NEW.branch_id);
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_branch_price() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_service() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  PERFORM public.offline_change_branches(NEW.tenant_id, 'service', NEW.id);
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_service() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_rate() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF NEW.branch_id IS NULL THEN
    PERFORM public.offline_change_branches(NEW.tenant_id, 'rate', NULL);
  ELSE
    PERFORM public.offline_change_branch(NEW.tenant_id, 'rate', NEW.branch_id, NEW.branch_id);
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_rate() FROM PUBLIC;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT OR UPDATE ON "invoice"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_billing_row('invoice');
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT ON "receipt"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_billing_row('receipt');
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT OR UPDATE ON "cash_session"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_billing_row('session');
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT OR UPDATE OR DELETE
  ON "service_branch_price"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_branch_price();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT OR UPDATE ON "service"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_service();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT ON "exchange_rate"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_rate();
