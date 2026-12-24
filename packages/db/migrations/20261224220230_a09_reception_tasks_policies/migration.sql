-- A-09-04 (expand): row security, grants and the worker's list of reception's tasks, patients'
-- replies and notices (the migration before this one, a09_reception_tasks_replies_notices; spec A-09
-- criteria 17, 18, 23, 40-43). Runs as shifa_owner, NOBYPASSRLS.
-- * message_reply (tenant): shifa_app reads, adds and changes its own clinic's rows and deletes them
--   with their messages. notice, notice_read (tenant): added, read and deleted after 30 days, never
--   changed.
-- * message_tasks_due(): which clinics have a task past its time, a task near it that the branch was
--   not told of, or old notices. SECURITY DEFINER, owned by the no-login role shifa_gateway, which
--   reads the state and times of message_task and the time of notice by column; EXECUTE for
--   shifa_app alone; clinics' ids only, and only outside any clinic.
-- Rollback: drop the function and policies and revoke the grants; the tables and columns go with a
-- contract migration.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['message_reply', 'notice', 'notice_read'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM shifa_app, shifa_auth, shifa_platform', t);
    EXECUTE format('CREATE POLICY %I ON %I USING (tenant_id = current_tenant_id())
                    WITH CHECK (tenant_id = current_tenant_id())', t || '_tenant_isolation', t);
  END LOOP;
END
$$;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "message_reply" TO shifa_app;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "notice", "notice_read" TO shifa_app;
--> statement-breakpoint
GRANT SELECT (tenant_id, state, closes_at, noticed_at) ON "message_task" TO shifa_gateway;
--> statement-breakpoint
CREATE POLICY message_task_due_read ON "message_task" FOR SELECT TO shifa_gateway USING (true);
--> statement-breakpoint
GRANT SELECT (tenant_id, at) ON "notice" TO shifa_gateway;
--> statement-breakpoint
CREATE POLICY notice_old_read ON "notice" FOR SELECT TO shifa_gateway USING (true);
--> statement-breakpoint
CREATE FUNCTION public.message_tasks_due(p_now timestamptz, p_batch integer)
  RETURNS TABLE (tenant_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT t.id
    FROM public.tenant t
   WHERE nullif(current_setting('app.tenant_id', true), '') IS NULL
     AND (EXISTS (SELECT 1 FROM public.message_task k
                   WHERE k.tenant_id = t.id AND k.state = 'open'
                     AND (k.closes_at <= p_now
                          OR (k.noticed_at IS NULL AND k.closes_at <= p_now + interval '2 hours')))
          OR EXISTS (SELECT 1 FROM public.notice n
                      WHERE n.tenant_id = t.id AND n.at < p_now - interval '30 days'))
   ORDER BY random()
   LIMIT least(greatest(p_batch, 0), 500)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.message_tasks_due(timestamptz, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.message_tasks_due(timestamptz, integer) TO shifa_app;
--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO shifa_gateway;
--> statement-breakpoint
ALTER FUNCTION public.message_tasks_due(timestamptz, integer) OWNER TO shifa_gateway;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM shifa_gateway;
