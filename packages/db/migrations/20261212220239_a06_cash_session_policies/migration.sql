-- A-06-05 (expand): row security, grants and guards of cash sessions (20261212220233_a06_cash_sessions).
-- Runs as shifa_owner, which is NOBYPASSRLS; the triggers run as the caller, under its row security.
-- * cash_session (tenant): shifa_app reads, opens and updates its own clinic's sessions; a session
--   is closed, never deleted (spec A-06 criterion 22).
-- * cash_session_currency (tenant): a session's currencies, written at the open and updated by the
--   count and a recount; never deleted.
-- * cash_movement (tenant, append-only; criterion 23): read and add only, and a trigger refuses
--   UPDATE and DELETE whoever runs them.
-- * cash_session_guard: a closed session never changes; the member, branch, branch day and opening
--   never change; a count is never replaced (only cleared by a recount from awaiting_approval).
-- * cash_session_currency_guard: a frozen count is written once (from nothing, or cleared by a
--   recount); the float never changes after the open.
-- Rollback: drop the triggers, functions and policies, disable RLS, revoke the grants; the tables
-- go with a contract migration (only the billing module reads them).
ALTER TABLE "cash_session" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "cash_session" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "cash_session" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "cash_session" TO shifa_app;
--> statement-breakpoint
CREATE POLICY cash_session_tenant_isolation ON "cash_session"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "cash_session_currency" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "cash_session_currency" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "cash_session_currency" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "cash_session_currency" TO shifa_app;
--> statement-breakpoint
CREATE POLICY cash_session_currency_tenant_isolation ON "cash_session_currency"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "cash_movement" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "cash_movement" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "cash_movement" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "cash_movement" TO shifa_app;
--> statement-breakpoint
CREATE POLICY cash_movement_tenant_isolation ON "cash_movement"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE FUNCTION public.cash_movement_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  RAISE EXCEPTION 'a cash movement is never changed or deleted' USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER cash_movement_guard BEFORE UPDATE OR DELETE ON "cash_movement"
  FOR EACH ROW EXECUTE FUNCTION public.cash_movement_guard();
--> statement-breakpoint
CREATE FUNCTION public.cash_movement_closed_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  -- Only an open session takes a movement (counted, awaiting approval or closed: never). A
  -- session this clinic cannot see is left to the tenant policy and the foreign key.
  IF EXISTS (SELECT 1 FROM public.cash_session s
             WHERE s.tenant_id = NEW.tenant_id AND s.id = NEW.session_id
               AND s.state <> 'open') THEN
    RAISE EXCEPTION 'only an open cash session takes a movement' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER cash_movement_closed_guard BEFORE INSERT ON "cash_movement"
  FOR EACH ROW EXECUTE FUNCTION public.cash_movement_closed_guard();
--> statement-breakpoint
CREATE FUNCTION public.cash_session_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF OLD.state = 'closed' THEN
    RAISE EXCEPTION 'a closed cash session never changes' USING ERRCODE = '42501';
  END IF;
  IF NEW.member_id IS DISTINCT FROM OLD.member_id
     OR NEW.branch_id IS DISTINCT FROM OLD.branch_id
     OR NEW.branch_day IS DISTINCT FROM OLD.branch_day
     OR NEW.opened_at IS DISTINCT FROM OLD.opened_at
     OR NEW.opened_by IS DISTINCT FROM OLD.opened_by THEN
    RAISE EXCEPTION 'a cash session keeps its member, branch and opening' USING ERRCODE = '42501';
  END IF;
  IF OLD.counted_at IS NOT NULL AND NEW.counted_at IS NOT NULL
     AND (NEW.counted_at IS DISTINCT FROM OLD.counted_at
          OR NEW.count_command_id IS DISTINCT FROM OLD.count_command_id) THEN
    RAISE EXCEPTION 'a cash count is never replaced' USING ERRCODE = '42501';
  END IF;
  IF OLD.counted_at IS NOT NULL AND NEW.counted_at IS NULL
     AND NOT (OLD.state = 'awaiting_approval' AND NEW.state = 'counting') THEN
    RAISE EXCEPTION 'only a recount clears a cash count' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER cash_session_guard BEFORE UPDATE ON "cash_session"
  FOR EACH ROW EXECUTE FUNCTION public.cash_session_guard();
--> statement-breakpoint
CREATE FUNCTION public.cash_session_currency_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  parent text;
BEGIN
  SELECT s.state INTO parent FROM public.cash_session s
   WHERE s.tenant_id = NEW.tenant_id AND s.id = NEW.session_id;
  -- A session this clinic cannot see is left to the tenant policy and the foreign key.
  IF parent IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    -- A currency joins a session only at its opening, uncounted.
    IF parent <> 'open' OR NEW.counted_minor IS NOT NULL THEN
      RAISE EXCEPTION 'a session currency is added only at the opening' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.session_id IS DISTINCT FROM OLD.session_id
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.float_minor IS DISTINCT FROM OLD.float_minor THEN
    RAISE EXCEPTION 'a session currency keeps its float' USING ERRCODE = '42501';
  END IF;
  IF OLD.counted_minor IS NOT NULL AND NEW.counted_minor IS NOT NULL
     AND (to_jsonb(NEW) - 'tenant_id') <> (to_jsonb(OLD) - 'tenant_id') THEN
    RAISE EXCEPTION 'a frozen cash count is written once' USING ERRCODE = '42501';
  END IF;
  -- A closed session's count never changes, not even by clearing it first.
  IF parent = 'closed' THEN
    RAISE EXCEPTION 'a closed cash session never changes' USING ERRCODE = '42501';
  END IF;
  -- A count is written only while the session is open or counting (never while awaiting
  -- approval: clearing is the recount's, and the next count comes after it).
  IF OLD.counted_minor IS NULL AND NEW.counted_minor IS NOT NULL
     AND parent NOT IN ('open', 'counting') THEN
    RAISE EXCEPTION 'a cash count is written only while counting' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER cash_session_currency_guard BEFORE INSERT OR UPDATE ON "cash_session_currency"
  FOR EACH ROW EXECUTE FUNCTION public.cash_session_currency_guard();
