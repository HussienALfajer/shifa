-- A-05-07 (expand): row security, grants and the public lookup of queue_ticket_token
-- (20261202224723_a05_ticket_tokens). Runs as shifa_owner, which is NOBYPASSRLS.
-- * queue_ticket_token (tenant): a ticket's QR token as its SHA-256 only. shifa_app reads, adds
--   and deletes (two days after the branch day ends) its own clinic's rows (tenant policy); it
--   never updates one: a token is minted once and a repeat mint is ON CONFLICT DO NOTHING.
-- * The public QR read knows no clinic before it finds the token, so it looks the hash up across
--   clinics through one SECURITY DEFINER function owned by the no-login role shifa_ticket
--   (sql/roles.sql), which holds SELECT on this table alone and the one policy beyond the
--   tenant's (queue_ticket_token_lookup, SELECT only). No BYPASSRLS role, no second pool
--   (ADR-0043): EXECUTE for shifa_app only, search_path fixed.
--   - queue_ticket_lookup(hash): the clinic, appointment, expiry and origin of the one row whose
--     whole hash matches (found by its id, the hash's first 128 bits), nothing else; nothing for
--     a value that is not 64 hex digits. It acts only outside a tenant context (app.tenant_id
--     unset): inside a clinic's transaction it finds nothing.
-- The function is listed in TICKET_FUNCTIONS (src/schema/classification.ts) and pinned in
-- test/privileges-ticket.test.ts; the policy's reason is in the classification's roleAccess.
-- shifa_ticket gets CREATE on the schema only for the ownership hand-over (PostgreSQL requires it
-- of a new owner) and loses it in the same migration.
-- Rollback: drop the function and the policies, disable RLS, revoke the grants; the table goes
-- with a contract migration (rows live two days past their day: nothing to keep).
ALTER TABLE "queue_ticket_token" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_ticket_token" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_ticket_token" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "queue_ticket_token" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_ticket_token_tenant_isolation ON "queue_ticket_token"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO shifa_ticket;
--> statement-breakpoint
GRANT SELECT ON "queue_ticket_token" TO shifa_ticket;
--> statement-breakpoint
CREATE POLICY queue_ticket_token_lookup ON "queue_ticket_token" FOR SELECT TO shifa_ticket
  USING (true);
--> statement-breakpoint
CREATE FUNCTION public.queue_ticket_lookup(p_hash text)
  RETURNS TABLE (tenant_id uuid, appointment_id uuid, expires_at timestamptz, origin text)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT t.tenant_id, t.appointment_id, t.expires_at, t.origin
    FROM public.queue_ticket_token t
   WHERE t.id = (CASE WHEN p_hash ~ '^[0-9a-f]{64}$' THEN substr(p_hash, 1, 32) END)::uuid
     AND t.token_hash = p_hash
     AND nullif(current_setting('app.tenant_id', true), '') IS NULL
   LIMIT 1
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.queue_ticket_lookup(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.queue_ticket_lookup(text) TO shifa_app;
--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO shifa_ticket;
--> statement-breakpoint
ALTER FUNCTION public.queue_ticket_lookup(text) OWNER TO shifa_ticket;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM shifa_ticket;
