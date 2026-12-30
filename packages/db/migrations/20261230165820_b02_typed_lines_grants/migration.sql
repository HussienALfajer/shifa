-- B-02 audit (expand): work remembers which lines without work gave way to it on a draft, so the app
-- may write those three columns of its own clinic's rows, and the guard lets them move. The migration
-- before this one adds them, empty; no row is rewritten and nothing else opens.
-- Rollback: only the code goes back; older code leaves the columns as they are.
GRANT UPDATE ("typed_service_id", "typed_units", "typed_by_member_id") ON "dental_done" TO shifa_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.dental_done_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  moves constant text[] := ARRAY['plan_item_id', 'service_id', 'units', 'teeth', 'how', 'undone_at',
    'typed_service_id', 'typed_units', 'typed_by_member_id'];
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
