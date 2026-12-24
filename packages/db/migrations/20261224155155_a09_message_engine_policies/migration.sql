-- A-09-03 (expand): row security, grants and functions of the message engine (the migration before
-- this one, a09_message_engine; spec A-09, ADR-0064). Runs as shifa_owner, NOBYPASSRLS.
-- * message, message_attempt, message_task (tenant): shifa_app reads, adds and changes its own
--   clinic's rows, and deletes those past their 12 months.
-- * message_event (tenant): read, added and changed, never deleted. message_wording_set and
--   visit_follow_up_plan (tenant): append-only.
-- * messages_due(), installments_due_clinics(): the worker finds which clinics have something to do
--   before any clinic's scope is open. SECURITY DEFINER, owned by the no-login role shifa_gateway
--   (sql/roles.sql), which reads the ids of tenant, and the state, times and due dates of message and
--   installment by column; EXECUTE for shifa_app alone; clinics' ids only.
-- * messages_waiting_count(): one integer for the super admin's question before all sending stops
--   (ADR-0051); EXECUTE for shifa_platform alone, in the messaging actions.
-- Rollback: drop the functions and policies and revoke the grants; the tables and the two columns go
-- with a contract migration.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['message_event', 'message_wording_set', 'message', 'message_attempt',
                           'message_task', 'visit_follow_up_plan'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM shifa_app, shifa_auth, shifa_platform', t);
    EXECUTE format('CREATE POLICY %I ON %I USING (tenant_id = current_tenant_id())
                    WITH CHECK (tenant_id = current_tenant_id())', t || '_tenant_isolation', t);
  END LOOP;
END
$$;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "message", "message_attempt", "message_task" TO shifa_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "message_event" TO shifa_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON "message_wording_set", "visit_follow_up_plan" TO shifa_app;
--> statement-breakpoint
-- «لا تذكّر» on a plan (billing.plan_reminders_changed).
GRANT UPDATE ("reminders_on") ON "installment_plan" TO shifa_app;
--> statement-breakpoint
-- A merged chart takes no message: its rows went to the kept one.
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE OF "patient_id" ON "message"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint

-- What shifa_gateway reads, for the three functions below alone.
GRANT SELECT (id) ON "tenant" TO shifa_gateway;
--> statement-breakpoint
CREATE POLICY tenant_gateway_read ON "tenant" FOR SELECT TO shifa_gateway USING (true);
--> statement-breakpoint
GRANT SELECT (tenant_id, state, due_at, ends_at, updated_at) ON "message" TO shifa_gateway;
--> statement-breakpoint
CREATE POLICY message_due_read ON "message" FOR SELECT TO shifa_gateway USING (true);
--> statement-breakpoint
GRANT SELECT (tenant_id, due_date, retired_at) ON "installment" TO shifa_gateway;
--> statement-breakpoint
CREATE POLICY installment_due_read ON "installment" FOR SELECT TO shifa_gateway USING (true);
--> statement-breakpoint

-- One look at each clinic's own indexes: due now, unanswered for two minutes, or past 12 months.
CREATE FUNCTION public.messages_due(p_now timestamptz, p_batch integer)
  RETURNS TABLE (tenant_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT t.id
    FROM public.tenant t
   WHERE nullif(current_setting('app.tenant_id', true), '') IS NULL
     AND (EXISTS (SELECT 1 FROM public.message m
                   WHERE m.tenant_id = t.id AND m.state = 'waiting' AND m.due_at <= p_now)
          OR EXISTS (SELECT 1 FROM public.message m
                      WHERE m.tenant_id = t.id AND m.state = 'sending'
                        AND m.updated_at < p_now - interval '2 minutes')
          OR EXISTS (SELECT 1 FROM public.message m
                      WHERE m.tenant_id = t.id AND m.ends_at < p_now - interval '12 months'))
   ORDER BY random()
   LIMIT least(greatest(p_batch, 0), 500)
$$;
--> statement-breakpoint
CREATE FUNCTION public.installments_due_clinics(p_from date, p_to date)
  RETURNS TABLE (tenant_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT t.id
    FROM public.tenant t
   WHERE nullif(current_setting('app.tenant_id', true), '') IS NULL
     AND p_to - p_from BETWEEN 0 AND 3
     AND EXISTS (SELECT 1 FROM public.installment i
                  WHERE i.tenant_id = t.id AND i.retired_at IS NULL
                    AND i.due_date BETWEEN p_from AND p_to)
$$;
--> statement-breakpoint
-- `p_now_ms`: milliseconds since 1970.
CREATE FUNCTION public.messages_waiting_count(p_now_ms bigint) RETURNS TABLE (waiting integer)
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF coalesce(current_setting('app.admin_reason', true), '') NOT IN ('platform.messaging_viewed',
       'platform.messaging_stopped', 'platform.messaging_allowed') THEN
    RAISE EXCEPTION 'messages_waiting_count runs inside the messaging actions of the platform'
      USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT count(*)::integer
                 FROM public.tenant t
                 JOIN public.message m ON m.tenant_id = t.id
                WHERE m.state = 'waiting' AND m.due_at <= to_timestamp(p_now_ms / 1000.0);
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.messages_due(timestamptz, integer) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.installments_due_clinics(date, date) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.messages_waiting_count(bigint) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.messages_due(timestamptz, integer),
                          public.installments_due_clinics(date, date) TO shifa_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.messages_waiting_count(bigint) TO shifa_platform;
--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO shifa_gateway;
--> statement-breakpoint
ALTER FUNCTION public.messages_due(timestamptz, integer) OWNER TO shifa_gateway;
--> statement-breakpoint
ALTER FUNCTION public.installments_due_clinics(date, date) OWNER TO shifa_gateway;
--> statement-breakpoint
ALTER FUNCTION public.messages_waiting_count(bigint) OWNER TO shifa_gateway;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM shifa_gateway;
