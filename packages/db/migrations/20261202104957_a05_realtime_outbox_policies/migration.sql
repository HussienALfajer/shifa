-- A-05-05 (expand): row security, grants and the relay's functions of realtime_outbox
-- (20261202104956_a05_realtime_outbox). Runs as shifa_owner, which is NOBYPASSRLS.
-- * realtime_outbox (tenant): a change writes its signal in its own transaction (ADR-0015).
--   shifa_app inserts and reads its own clinic's rows (tenant policy); it never updates or
--   deletes one. A payload holds ids, numbers and kinds only (the strict contract schema).
-- * The relay works across clinics only through four SECURITY DEFINER functions owned by the
--   no-login role shifa_realtime (sql/roles.sql), which holds SELECT, UPDATE and DELETE on this
--   table alone and the one policy beyond the tenant's (realtime_outbox_relay). No BYPASSRLS role,
--   no second pool (ADR-0043): EXECUTE for shifa_app only, search_path fixed.
--   - realtime_outbox_claim(batch, lease_ms): leases up to `batch` (1–500) due rows in id order
--     (uuidv7: time order), FOR UPDATE SKIP LOCKED (several API processes never take one row
--     twice), moves next_attempt_at by the lease (1–60 s) and counts the attempt; returns them.
--   - realtime_outbox_done(ids): deletes rows once published (or dropped as too old).
--   - realtime_outbox_retry(ids): a failed row is due again after 1 s doubling to 30 s.
--   - realtime_outbox_backlog(): how many rows wait and the oldest one's age in seconds
--     (integers only, for the relay's metrics).
--   Each acts only outside a tenant context (app.tenant_id unset, as the relay's
--   withoutContext() runs): inside a clinic's transaction they see and change nothing (security
--   review 1).
--   A row the relay leased and never answered (a crash) is due again when its lease ends, so
--   delivery is at least once; clients compare versions.
-- Each function is listed in RELAY_FUNCTIONS (src/schema/classification.ts) and pinned in
-- test/privileges-relay.test.ts; the policy's reason is in the classification's roleAccess.
-- shifa_realtime gets CREATE on the schema only for the ownership hand-over (PostgreSQL requires
-- it of a new owner) and loses it in the same migration.
-- Rollback: drop the four functions and the policies, disable RLS, revoke the grants; the table
-- goes with a contract migration (rows are transient: nothing to keep).
ALTER TABLE "realtime_outbox" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "realtime_outbox" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "realtime_outbox" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "realtime_outbox" TO shifa_app;
--> statement-breakpoint
CREATE POLICY realtime_outbox_tenant_isolation ON "realtime_outbox"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO shifa_realtime;
--> statement-breakpoint
GRANT SELECT, UPDATE, DELETE ON "realtime_outbox" TO shifa_realtime;
--> statement-breakpoint
CREATE POLICY realtime_outbox_relay ON "realtime_outbox" TO shifa_realtime
  USING (true)
  WITH CHECK (true);
--> statement-breakpoint
CREATE FUNCTION public.realtime_outbox_claim(p_batch integer, p_lease_ms integer)
  RETURNS TABLE (id uuid, channel text, payload jsonb, created_at timestamptz, attempts integer)
  LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  WITH due AS (
    SELECT o.tenant_id, o.id
      FROM public.realtime_outbox o
     WHERE o.next_attempt_at <= clock_timestamp()
       AND nullif(current_setting('app.tenant_id', true), '') IS NULL
     ORDER BY o.id
     LIMIT least(greatest(coalesce(p_batch, 1), 1), 500)
       FOR UPDATE SKIP LOCKED
  )
  UPDATE public.realtime_outbox o
     SET attempts = o.attempts + 1,
         next_attempt_at = clock_timestamp()
           + make_interval(secs => least(greatest(coalesce(p_lease_ms, 1000), 1000), 60000) / 1000.0)
    FROM due
   WHERE o.tenant_id = due.tenant_id AND o.id = due.id
  RETURNING o.id, o.channel, o.payload, o.created_at, o.attempts
$$;
--> statement-breakpoint
CREATE FUNCTION public.realtime_outbox_done(p_ids uuid[])
  RETURNS integer
  LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  WITH gone AS (
    DELETE FROM public.realtime_outbox o
     WHERE o.id = ANY (p_ids)
       AND nullif(current_setting('app.tenant_id', true), '') IS NULL
    RETURNING 1
  )
  SELECT count(*)::integer FROM gone
$$;
--> statement-breakpoint
CREATE FUNCTION public.realtime_outbox_retry(p_ids uuid[])
  RETURNS integer
  LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  WITH later AS (
    UPDATE public.realtime_outbox o
       SET next_attempt_at = clock_timestamp()
             + make_interval(secs => least(30, power(2, greatest(o.attempts, 1) - 1))::double precision)
     WHERE o.id = ANY (p_ids)
       AND nullif(current_setting('app.tenant_id', true), '') IS NULL
    RETURNING 1
  )
  SELECT count(*)::integer FROM later
$$;
--> statement-breakpoint
CREATE FUNCTION public.realtime_outbox_backlog()
  RETURNS TABLE (pending integer, oldest_seconds integer)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT count(*)::integer,
         coalesce(extract(epoch FROM clock_timestamp() - min(o.created_at)), 0)::integer
    FROM public.realtime_outbox o
   WHERE nullif(current_setting('app.tenant_id', true), '') IS NULL
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.realtime_outbox_backlog() FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.realtime_outbox_claim(integer, integer) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.realtime_outbox_done(uuid[]) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.realtime_outbox_retry(uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.realtime_outbox_backlog() TO shifa_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.realtime_outbox_claim(integer, integer) TO shifa_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.realtime_outbox_done(uuid[]) TO shifa_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.realtime_outbox_retry(uuid[]) TO shifa_app;
--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO shifa_realtime;
--> statement-breakpoint
ALTER FUNCTION public.realtime_outbox_claim(integer, integer) OWNER TO shifa_realtime;
--> statement-breakpoint
ALTER FUNCTION public.realtime_outbox_done(uuid[]) OWNER TO shifa_realtime;
--> statement-breakpoint
ALTER FUNCTION public.realtime_outbox_retry(uuid[]) OWNER TO shifa_realtime;
--> statement-breakpoint
ALTER FUNCTION public.realtime_outbox_backlog() OWNER TO shifa_realtime;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM shifa_realtime;
