-- A-12-04 (expand): row security, grants and functions of the clinic's full exports
-- (20261224203625_a12_clinic_exports; spec A-12 criteria 31–42, ADR-0062). Runs as shifa_owner, which
-- is NOBYPASSRLS.
-- * clinic_export (tenant): the API adds a line and moves its state, never who asked, when or for
--   what; no role deletes one.
-- * clinic_export_part (tenant): a part's line; the ones of a run that did not end are deleted.
-- * made_files_due(): which clinics have a report file or an export to go on with or to delete, before
--   any clinic's scope is open (a server that starts, a clinic nobody opens). clinic_exports_ahead():
--   an export's place in the platform's line, an integer. Both SECURITY DEFINER, owned by the
--   no-login role shifa_export (sql/roles.sql), which reads ids, states and times by column alone;
--   EXECUTE for shifa_app alone.
-- Every policy for shifa_export has its reason in src/schema/classification-files.ts.
-- Rollback: drop the functions and the policies, disable RLS and revoke the grants (the tables go
-- with a contract migration).
ALTER TABLE "clinic_export" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "clinic_export" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "clinic_export" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "clinic_export" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (state, run_id, queued_at, lease_until, step, progress_pct, done, total, ready_at,
              expires_at, ended_at, ended_by, purge_owed, dismissed_by) ON "clinic_export"
  TO shifa_app;
--> statement-breakpoint
CREATE POLICY clinic_export_tenant_isolation ON "clinic_export"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "clinic_export_part" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "clinic_export_part" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "clinic_export_part" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "clinic_export_part" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (bytes, sha256, wrapped_key, downloaded_at) ON "clinic_export_part" TO shifa_app;
--> statement-breakpoint
CREATE POLICY clinic_export_part_tenant_isolation ON "clinic_export_part"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint

GRANT USAGE ON SCHEMA public TO shifa_export;
--> statement-breakpoint
GRANT SELECT (tenant_id, state, next_attempt_at, expires_at, created_at) ON "report_file"
  TO shifa_export;
--> statement-breakpoint
CREATE POLICY report_file_due_read ON "report_file" FOR SELECT TO shifa_export USING (true);
--> statement-breakpoint
GRANT SELECT (tenant_id, id, state, queued_at, lease_until, expires_at, purge_owed)
  ON "clinic_export" TO shifa_export;
--> statement-breakpoint
CREATE POLICY clinic_export_line_read ON "clinic_export" FOR SELECT TO shifa_export USING (true);
--> statement-breakpoint
CREATE FUNCTION public.made_files_due(p_at timestamptz, p_batch integer)
  RETURNS TABLE (tenant_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT due.tenant_id
    FROM (
      SELECT r.tenant_id
        FROM public.report_file r
       WHERE (r.state = 'preparing' AND r.next_attempt_at <= p_at)
          OR (r.state = 'ready' AND r.expires_at <= p_at)
          OR (r.state = 'expired' AND r.expires_at <= p_at - interval '24 hours')
          OR (r.state = 'failed' AND r.created_at <= p_at - interval '24 hours')
      UNION
      SELECT e.tenant_id
        FROM public.clinic_export e
       WHERE (e.state IN ('waiting', 'running') AND e.lease_until <= p_at)
          OR (e.state = 'ready' AND e.expires_at <= p_at)
          OR (e.state NOT IN ('waiting', 'running', 'ready') AND e.purge_owed)
    ) due
   WHERE nullif(current_setting('app.tenant_id', true), '') IS NULL
   ORDER BY due.tenant_id
   LIMIT least(greatest(p_batch, 0), 200)
$$;
--> statement-breakpoint
CREATE FUNCTION public.clinic_exports_ahead(p_id uuid, p_queued_at timestamptz, p_at timestamptz)
  RETURNS integer
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT count(*)::integer
    FROM public.clinic_export e
   WHERE e.id <> p_id
     AND e.lease_until > p_at
     AND (e.state = 'running'
          OR (e.state = 'waiting' AND (e.queued_at, e.id) < (p_queued_at, p_id)))
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.made_files_due(timestamptz, integer) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.clinic_exports_ahead(uuid, timestamptz, timestamptz) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.made_files_due(timestamptz, integer) TO shifa_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.clinic_exports_ahead(uuid, timestamptz, timestamptz) TO shifa_app;
--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO shifa_export;
--> statement-breakpoint
ALTER FUNCTION public.made_files_due(timestamptz, integer) OWNER TO shifa_export;
--> statement-breakpoint
ALTER FUNCTION public.clinic_exports_ahead(uuid, timestamptz, timestamptz) OWNER TO shifa_export;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM shifa_export;
