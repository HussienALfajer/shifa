-- A-09-02 (expand): row security, grants and functions of the messaging tables
-- (20261224121209_a09_messaging_and_verification; spec A-09, ADR-0036, ADR-0060). Runs as
-- shifa_owner, which is NOBYPASSRLS.
-- * whatsapp_session, whatsapp_opt_in, verified_phone, whatsapp_test, messaging_daily (tenant):
--   shifa_app reads, adds and changes its own clinic's rows, never deletes one.
--   whatsapp_risk_acceptance is append-only. whatsapp_seen (webhook events handled) is added to and pruned.
-- * messaging_stop (tenant): shifa_app reads it; only shifa_platform writes it, in the two stop
--   actions.
-- * shifa_platform reads each clinic's session state and daily counters by column, never a number,
--   only in the messaging actions, and one integer: clinic_opt_in_count() (ADR-0051). In the same
--   actions it reads the clinic's add-ons and overrides, to know whether its plan has messaging.
-- * platform_whatsapp (one row): shifa_platform links, unlinks and stops; shifa_auth writes what the
--   gateway says of the session; shifa_app reads whether all sending is stopped and why.
-- * phone_proof, phone_claim, platform_inbound (system): behind shifa_auth; shifa_platform counts the
--   day's proofs by state, without a hash.
-- * whatsapp_sessions_due(): the health check finds which clinics are due before any clinic's scope is
--   open. SECURITY DEFINER, owned by the no-login role shifa_gateway (sql/roles.sql), which reads
--   four columns of whatsapp_session alone; EXECUTE for shifa_app alone; ids only.
-- * user: a changed phone is unverified again (trigger), whoever changes it.
-- * membership: a person whose phone is verified also reads their expired invitations; answering
--   still goes through the invitation's link (its hash is read on the auth path, never sent).
-- * plan_feature: messaging.whatsapp on in every plan (criterion 32).
-- Every policy for one role alone has its reason in src/schema/classification-messaging.ts.
-- Rollback: drop the functions, trigger and policies, recreate the two membership policies as in
-- 20261124001611 and the two entitlement reads as in 20261126235100, delete the plan_feature rows, revoke the grants; the tables go with a contract
-- migration.
CREATE POLICY plan_feature_owner_seed ON "plan_feature" FOR INSERT TO shifa_owner WITH CHECK (true);
--> statement-breakpoint
INSERT INTO "plan_feature" ("plan_type", "key", "value") VALUES
  ('solo', 'messaging.whatsapp', 'true'),
  ('multi_doctor', 'messaging.whatsapp', 'true'),
  ('multi_branch', 'messaging.whatsapp', 'true');
--> statement-breakpoint
DROP POLICY plan_feature_owner_seed ON "plan_feature";
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['whatsapp_session', 'whatsapp_risk_acceptance', 'whatsapp_opt_in',
                           'verified_phone', 'whatsapp_test', 'whatsapp_seen',
                           'messaging_daily', 'messaging_stop'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM shifa_app, shifa_auth, shifa_platform', t);
    EXECUTE format('CREATE POLICY %I ON %I USING (tenant_id = current_tenant_id())
                    WITH CHECK (tenant_id = current_tenant_id())', t || '_tenant_isolation', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['platform_whatsapp', 'phone_proof', 'phone_claim',
                           'platform_inbound'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM shifa_app, shifa_auth, shifa_platform', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['phone_proof', 'phone_claim', 'platform_inbound'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO shifa_auth', t);
    EXECUTE format('CREATE POLICY %I ON %I TO shifa_auth USING (true) WITH CHECK (true)',
                   t || '_auth_all', t);
  END LOOP;
END
$$;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "whatsapp_session", "whatsapp_opt_in", "verified_phone",
                                "whatsapp_test", "messaging_daily" TO shifa_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON "whatsapp_risk_acceptance" TO shifa_app;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "whatsapp_seen" TO shifa_app;
--> statement-breakpoint
GRANT SELECT ON "messaging_stop" TO shifa_app;
--> statement-breakpoint

-- The super admin's reads of a clinic's messaging: states and integers, never the number.
GRANT SELECT (tenant_id, status, status_at, linked_at, last_seen_at, gateway_down_at, paused_until,
              needs_resume, cause, cause_at) ON "whatsapp_session" TO shifa_platform;
--> statement-breakpoint
GRANT SELECT ON "messaging_daily" TO shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "messaging_stop" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY whatsapp_session_platform_read ON "whatsapp_session" FOR SELECT TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN ('clinic.messaging_viewed',
         'clinic.messaging_stopped', 'clinic.messaging_allowed', 'platform.messaging_viewed'));
--> statement-breakpoint
CREATE POLICY whatsapp_session_platform_only_in_actions ON "whatsapp_session" AS RESTRICTIVE
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN ('clinic.messaging_viewed',
         'clinic.messaging_stopped', 'clinic.messaging_allowed', 'platform.messaging_viewed'))
  WITH CHECK (false);
--> statement-breakpoint
CREATE POLICY messaging_daily_platform_read ON "messaging_daily" FOR SELECT TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN ('clinic.messaging_viewed',
         'clinic.messaging_stopped', 'clinic.messaging_allowed', 'platform.messaging_viewed'));
--> statement-breakpoint
CREATE POLICY messaging_daily_platform_only_in_actions ON "messaging_daily" AS RESTRICTIVE
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN ('clinic.messaging_viewed',
         'clinic.messaging_stopped', 'clinic.messaging_allowed', 'platform.messaging_viewed'))
  WITH CHECK (false);
--> statement-breakpoint
CREATE POLICY messaging_stop_platform_read ON "messaging_stop" FOR SELECT TO shifa_platform
  USING (true);
--> statement-breakpoint
CREATE POLICY messaging_stop_platform_insert ON "messaging_stop" FOR INSERT TO shifa_platform
  WITH CHECK (stopped AND current_setting('app.admin_reason', true) = 'clinic.messaging_stopped');
--> statement-breakpoint
CREATE POLICY messaging_stop_platform_update ON "messaging_stop" FOR UPDATE TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN ('clinic.messaging_stopped',
                                                       'clinic.messaging_allowed'))
  WITH CHECK (stopped = (current_setting('app.admin_reason', true) = 'clinic.messaging_stopped'));
--> statement-breakpoint
CREATE POLICY messaging_stop_platform_only_in_actions ON "messaging_stop" AS RESTRICTIVE
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN ('clinic.messaging_viewed',
         'clinic.messaging_stopped', 'clinic.messaging_allowed', 'platform.messaging_viewed'))
  WITH CHECK (stopped = (current_setting('app.admin_reason', true) = 'clinic.messaging_stopped'));
--> statement-breakpoint

-- Whether a clinic's plan has messaging: the same reads of add-ons and overrides as the entitlement
-- actions (20261126235100), inside the clinic's tenant context.
ALTER POLICY tenant_addon_platform_read_only_in_actions ON "tenant_addon"
  USING (current_setting('app.admin_reason', true) IN ('entitlement.viewed',
         'entitlement.history_viewed', 'entitlement.override_set', 'entitlement.override_removed',
         'clinic.type_previewed', 'clinic.type_changed', 'clinic.messaging_viewed',
         'clinic.messaging_stopped', 'clinic.messaging_allowed', 'platform.messaging_viewed'));
--> statement-breakpoint
ALTER POLICY tenant_override_platform_read_only_in_actions ON "tenant_override"
  USING (current_setting('app.admin_reason', true) IN ('entitlement.viewed',
         'entitlement.history_viewed', 'entitlement.override_set', 'entitlement.override_removed',
         'clinic.type_previewed', 'clinic.type_changed', 'clinic.messaging_viewed',
         'clinic.messaging_stopped', 'clinic.messaging_allowed', 'platform.messaging_viewed'));
--> statement-breakpoint

-- The platform's number: one row, written first when linked or stopped, never removed.
GRANT SELECT (id, stopped_all, stop_reason, stop_changed_at) ON "platform_whatsapp" TO shifa_app;
--> statement-breakpoint
CREATE POLICY platform_whatsapp_app_read ON "platform_whatsapp" FOR SELECT TO shifa_app USING (true);
--> statement-breakpoint
GRANT SELECT, UPDATE (number_e164, status, status_at, scan_started_at, linked_at, last_seen_at,
                      gateway_down_at, checked_at, removal_owed, updated_at)
  ON "platform_whatsapp" TO shifa_auth;
--> statement-breakpoint
CREATE POLICY platform_whatsapp_auth_read ON "platform_whatsapp" FOR SELECT TO shifa_auth USING (true);
--> statement-breakpoint
CREATE POLICY platform_whatsapp_auth_update ON "platform_whatsapp" FOR UPDATE TO shifa_auth
  USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "platform_whatsapp" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY platform_whatsapp_platform_create ON "platform_whatsapp" FOR INSERT TO shifa_platform
  WITH CHECK (current_setting('app.admin_reason', true) IN ('platform.whatsapp_linking',
              'platform.messaging_stopped'));
--> statement-breakpoint
CREATE POLICY platform_whatsapp_platform_read ON "platform_whatsapp" FOR SELECT TO shifa_platform
  USING (true);
--> statement-breakpoint
CREATE POLICY platform_whatsapp_platform_update ON "platform_whatsapp" FOR UPDATE TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN ('platform.whatsapp_linking',
         'platform.whatsapp_unlinked', 'platform.messaging_stopped', 'platform.messaging_allowed'))
  WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT (state, created_at, expires_at, verified_at) ON "phone_proof" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY phone_proof_platform_counts ON "phone_proof" FOR SELECT TO shifa_platform
  USING (current_setting('app.admin_reason', true) = 'platform.messaging_viewed');
--> statement-breakpoint
GRANT SELECT (hidden, received_at) ON "platform_inbound" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY platform_inbound_platform_counts ON "platform_inbound" FOR SELECT TO shifa_platform
  USING (current_setting('app.admin_reason', true) = 'platform.messaging_viewed');
--> statement-breakpoint

-- How many phones turned messages on with the number a clinic has linked now.
CREATE FUNCTION public.clinic_opt_in_count(p_tenant uuid) RETURNS TABLE (opt_ins integer)
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
DECLARE
  previous text := coalesce(current_setting('app.tenant_id', true), '');
BEGIN
  IF coalesce(current_setting('app.admin_reason', true), '') NOT IN ('clinic.messaging_viewed',
       'clinic.messaging_stopped', 'clinic.messaging_allowed') OR p_tenant IS NULL THEN
    RAISE EXCEPTION 'clinic_opt_in_count runs inside the messaging actions of the platform'
      USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('app.tenant_id', p_tenant::text, true);
  SELECT count(*)::integer INTO opt_ins
    FROM public.whatsapp_opt_in o
    JOIN public.whatsapp_session s ON s.tenant_id = o.tenant_id AND s.number_e164 = o.number_e164
   WHERE o.tenant_id = p_tenant AND o.state = 'on';
  PERFORM set_config('app.tenant_id', previous, true);
  RETURN NEXT;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.clinic_opt_in_count(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.clinic_opt_in_count(uuid) TO shifa_platform;
--> statement-breakpoint

-- The health check's list of clinics due (ids only).
GRANT USAGE ON SCHEMA public TO shifa_gateway;
--> statement-breakpoint
GRANT SELECT (tenant_id, status, removal_owed, checked_at) ON "whatsapp_session" TO shifa_gateway;
--> statement-breakpoint
CREATE POLICY whatsapp_session_due_read ON "whatsapp_session" FOR SELECT TO shifa_gateway USING (true);
--> statement-breakpoint
CREATE FUNCTION public.whatsapp_sessions_due(p_before timestamptz, p_batch integer)
  RETURNS TABLE (tenant_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT s.tenant_id
    FROM public.whatsapp_session s
   WHERE (s.status <> 'not_linked' OR s.removal_owed)
     AND (s.checked_at IS NULL OR s.checked_at < p_before)
     AND nullif(current_setting('app.tenant_id', true), '') IS NULL
   ORDER BY s.checked_at NULLS FIRST
   LIMIT least(greatest(p_batch, 0), 200)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.whatsapp_sessions_due(timestamptz, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.whatsapp_sessions_due(timestamptz, integer) TO shifa_app;
--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO shifa_gateway;
--> statement-breakpoint
ALTER FUNCTION public.whatsapp_sessions_due(timestamptz, integer) OWNER TO shifa_gateway;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM shifa_gateway;
--> statement-breakpoint

-- A changed phone is unverified again.
CREATE FUNCTION public.user_phone_unverify() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF NEW.phone_number IS DISTINCT FROM OLD.phone_number THEN
    NEW.phone_number_verified := false;
    NEW.phone_verified_at := NULL;
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.user_phone_unverify() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER user_phone_unverify BEFORE UPDATE ON "user"
  FOR EACH ROW EXECUTE FUNCTION public.user_phone_unverify();
--> statement-breakpoint

-- Whether the signed-in person proved their phone; read on the auth path only.
CREATE FUNCTION public.current_user_phone_verified() RETURNS boolean
  LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT coalesce((SELECT u.phone_verified_at IS NOT NULL FROM "user" u
                          WHERE u.id = current_user_id()), false) $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.current_user_phone_verified() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.current_user_phone_verified() TO shifa_auth;
--> statement-breakpoint
DROP POLICY membership_auth_invited_read ON "membership";
--> statement-breakpoint
CREATE POLICY membership_auth_invited_read ON "membership" FOR SELECT TO shifa_auth
  USING (user_id IS NULL AND status = 'pending' AND phone_e164 = current_user_phone()
         AND EXISTS (SELECT 1 FROM "setup_link" sl
                      WHERE sl.tenant_id = "membership".tenant_id
                        AND sl.membership_id = "membership".id
                        AND sl.purpose = 'invitation'
                        AND sl.invited_phone = current_user_phone()
                        AND sl.used_at IS NULL AND sl.replaced_at IS NULL
                        AND (sl.expires_at > now() OR current_user_phone_verified())));
--> statement-breakpoint
DROP POLICY membership_auth_only_own ON "membership";
--> statement-breakpoint
CREATE POLICY membership_auth_only_own ON "membership" AS RESTRICTIVE TO shifa_auth
  USING (user_id = current_user_id()
         OR EXISTS (SELECT 1 FROM "setup_link" sl
                     WHERE sl.tenant_id = "membership".tenant_id
                       AND sl.membership_id = "membership".id
                       AND sl.token_hash = current_link_token_hash())
         OR (user_id IS NULL AND status = 'pending' AND phone_e164 = current_user_phone()
             AND EXISTS (SELECT 1 FROM "setup_link" sl
                          WHERE sl.tenant_id = "membership".tenant_id
                            AND sl.membership_id = "membership".id
                            AND sl.purpose = 'invitation'
                            AND sl.invited_phone = current_user_phone()
                            AND sl.used_at IS NULL AND sl.replaced_at IS NULL
                            AND (sl.expires_at > now() OR current_user_phone_verified()))))
  WITH CHECK (user_id = current_user_id()
         OR EXISTS (SELECT 1 FROM "setup_link" sl
                     WHERE sl.tenant_id = "membership".tenant_id
                       AND sl.membership_id = "membership".id
                       AND sl.token_hash = current_link_token_hash()));
