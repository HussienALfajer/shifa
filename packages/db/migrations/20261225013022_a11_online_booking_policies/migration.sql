-- A-11a-04 (expand): row security and grants of the patient's account and of booking online (the
-- migration before), and the fourth application role, shifa_patient (sql/roles.sql, ADR-0063).
-- * shifa_patient: a signed-in patient (app.account_id) and the device that holds a time
--   (app.device_hmac). It reaches its own account, persons and consents, its device's holds, and in
--   one clinic at a time (app.tenant_id) only what its account booked or is linked to: the clinic
--   tables' own policies admit the clinic, restrictive ones the account. It writes nothing there.
-- * shifa_auth: opens accounts and sessions once a phone is proven, and reads birth years for the
--   question on a new device.
-- * shifa_app: the clinic's rows, and the holds of its own clinic; no table of an account.
-- * patient_clinics(): in which clinics the signed-in account has something, ids only.
--   account_active_bookings(): how many bookings to come an account has in all clinics, an integer.
--   online_requests_due(): the clinics with a request past its time, ids only. SECURITY DEFINER,
--   owned by the no-login role shifa_link, which reads ids, states and times by column alone.
-- Every policy for shifa_auth, shifa_patient and shifa_link has its reason in
-- src/schema/classification-online.ts.
-- Rollback: drop the functions and the policies, disable RLS and revoke the grants; bookings made
-- online must first get a source of A-04 before the old checks can come back. The tables and columns
-- go with a contract migration.
GRANT USAGE ON SCHEMA public TO shifa_patient, shifa_link;
--> statement-breakpoint
-- The signed-in account (app.account_id), NULL when unset.
CREATE FUNCTION public.current_account_id() RETURNS uuid
  LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT nullif(current_setting('app.account_id', true), '')::uuid $$;
--> statement-breakpoint
-- The keyed hash of the asking device's secret (app.device_hmac), NULL when unset.
CREATE FUNCTION public.current_device_hmac() RETURNS text
  LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT nullif(current_setting('app.device_hmac', true), '') $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.current_account_id() FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.current_device_hmac() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.current_account_id() TO shifa_patient, shifa_link;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.current_device_hmac() TO shifa_patient;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.current_tenant_id() TO shifa_patient, shifa_link;
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['patient_account', 'patient_sign_in', 'patient_session',
    'patient_person', 'patient_consent', 'booking_hold', 'online_booking', 'chart_link',
    'online_chart'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM shifa_app, shifa_auth, shifa_platform, shifa_patient', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['online_booking', 'chart_link', 'online_chart'] LOOP
    EXECUTE format('GRANT SELECT, INSERT ON %I TO shifa_app', t);
    EXECUTE format('CREATE POLICY %I ON %I USING (tenant_id = current_tenant_id()) '
                   'WITH CHECK (tenant_id = current_tenant_id())', t || '_tenant_isolation', t);
  END LOOP;
END
$$;
--> statement-breakpoint
GRANT UPDATE (moves) ON "online_booking" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (patient_id, ended_at) ON "chart_link" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (similar_id, answer, answered_at, answered_by, command_id, version) ON "online_chart"
  TO shifa_app;
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE OF "patient_id" ON "chart_link"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
-- The account, on the auth path: found by a number that was just proven.
GRANT SELECT, INSERT ON "patient_account" TO shifa_auth;
--> statement-breakpoint
GRANT UPDATE (phone_e164, retired_at, year_misses) ON "patient_account" TO shifa_auth;
--> statement-breakpoint
CREATE POLICY patient_account_auth_all ON "patient_account" TO shifa_auth
  USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT (id, phone_e164) ON "patient_account" TO shifa_patient;
--> statement-breakpoint
CREATE POLICY patient_account_own_read ON "patient_account" FOR SELECT TO shifa_patient
  USING (id = current_account_id());
--> statement-breakpoint
GRANT SELECT, INSERT ON "patient_sign_in" TO shifa_auth;
--> statement-breakpoint
CREATE POLICY patient_sign_in_auth_all ON "patient_sign_in" TO shifa_auth
  USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "patient_session" TO shifa_auth;
--> statement-breakpoint
CREATE POLICY patient_session_auth_all ON "patient_session" TO shifa_auth
  USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT (id, account_id, relation, birth_date, birth_date_estimated) ON "patient_person"
  TO shifa_auth;
--> statement-breakpoint
CREATE POLICY patient_person_auth_years ON "patient_person" FOR SELECT TO shifa_auth USING (true);
--> statement-breakpoint
GRANT SELECT, INSERT ON "patient_person" TO shifa_patient;
--> statement-breakpoint
CREATE POLICY patient_person_own ON "patient_person" TO shifa_patient
  USING (account_id = current_account_id()) WITH CHECK (account_id = current_account_id());
--> statement-breakpoint
GRANT SELECT, INSERT ON "patient_consent" TO shifa_auth, shifa_patient;
--> statement-breakpoint
CREATE POLICY patient_consent_auth_all ON "patient_consent" TO shifa_auth
  USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY patient_consent_own ON "patient_consent" TO shifa_patient
  USING (account_id = current_account_id()) WITH CHECK (account_id = current_account_id());
--> statement-breakpoint
-- Holds: a clinic's own (made in its scope, read by its members as marks) and the device's own.
GRANT SELECT, INSERT, DELETE ON "booking_hold" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (released_at, used_by) ON "booking_hold" TO shifa_app;
--> statement-breakpoint
CREATE POLICY booking_hold_clinic ON "booking_hold" TO shifa_app
  USING (clinic_id = current_tenant_id()) WITH CHECK (clinic_id = current_tenant_id());
--> statement-breakpoint
GRANT SELECT ON "booking_hold" TO shifa_patient;
--> statement-breakpoint
GRANT UPDATE (until, proven, released_at) ON "booking_hold" TO shifa_patient;
--> statement-breakpoint
CREATE POLICY booking_hold_device_read ON "booking_hold" FOR SELECT TO shifa_patient
  USING (device_hmac = current_device_hmac());
--> statement-breakpoint
CREATE POLICY booking_hold_device_change ON "booking_hold" FOR UPDATE TO shifa_patient
  USING (device_hmac = current_device_hmac()) WITH CHECK (device_hmac = current_device_hmac());
--> statement-breakpoint
-- In a clinic, the patient's role reads what its account booked or is linked to.
GRANT SELECT ON "online_booking" TO shifa_patient;
--> statement-breakpoint
CREATE POLICY online_booking_own_account ON "online_booking" AS RESTRICTIVE TO shifa_patient
  USING (account_id = current_account_id()) WITH CHECK (false);
--> statement-breakpoint
GRANT SELECT ON "chart_link" TO shifa_patient;
--> statement-breakpoint
CREATE POLICY chart_link_own_account ON "chart_link" AS RESTRICTIVE TO shifa_patient
  USING (account_id = current_account_id()) WITH CHECK (false);
--> statement-breakpoint
GRANT SELECT (tenant_id, id, patient_id, branch_id, starts_at, ends_at, status, approval, move_of_id)
  ON "appointment" TO shifa_patient;
--> statement-breakpoint
CREATE POLICY appointment_own_account ON "appointment" AS RESTRICTIVE TO shifa_patient
  USING (EXISTS (SELECT 1 FROM "online_booking" o
                  WHERE o.tenant_id = "appointment".tenant_id
                    AND o.appointment_id IN ("appointment".id, "appointment".move_of_id)
                    AND o.account_id = current_account_id())
         OR EXISTS (SELECT 1 FROM "chart_link" l
                     WHERE l.tenant_id = "appointment".tenant_id
                       AND l.patient_id = "appointment".patient_id
                       AND l.account_id = current_account_id() AND l.ended_at IS NULL))
  WITH CHECK (false);
--> statement-breakpoint
-- The three functions and what their owner reads.
GRANT SELECT (tenant_id, appointment_id, account_id) ON "online_booking" TO shifa_link;
--> statement-breakpoint
CREATE POLICY online_booking_link_read ON "online_booking" FOR SELECT TO shifa_link USING (true);
--> statement-breakpoint
GRANT SELECT (tenant_id, account_id, ended_at) ON "chart_link" TO shifa_link;
--> statement-breakpoint
CREATE POLICY chart_link_link_read ON "chart_link" FOR SELECT TO shifa_link USING (true);
--> statement-breakpoint
GRANT SELECT (tenant_id, id, status, ends_at, approval, decide_by) ON "appointment" TO shifa_link;
--> statement-breakpoint
CREATE POLICY appointment_link_read ON "appointment" FOR SELECT TO shifa_link USING (true);
--> statement-breakpoint
CREATE FUNCTION public.patient_clinics() RETURNS TABLE (tenant_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT o.tenant_id FROM public.online_booking o
   WHERE o.account_id = public.current_account_id()
  UNION
  SELECT l.tenant_id FROM public.chart_link l
   WHERE l.account_id = public.current_account_id() AND l.ended_at IS NULL
$$;
--> statement-breakpoint
CREATE FUNCTION public.account_active_bookings(p_account uuid, p_at timestamptz) RETURNS integer
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT count(*)::integer
    FROM public.online_booking o
    JOIN public.appointment a ON a.tenant_id = o.tenant_id AND a.id = o.appointment_id
   WHERE o.account_id = p_account AND a.status IN ('booked', 'confirmed') AND a.ends_at > p_at
$$;
--> statement-breakpoint
CREATE FUNCTION public.online_requests_due(p_at timestamptz, p_batch integer)
  RETURNS TABLE (tenant_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT DISTINCT a.tenant_id
    FROM public.appointment a
   WHERE a.approval = 'waiting' AND a.status = 'booked' AND a.decide_by <= p_at
     AND nullif(current_setting('app.tenant_id', true), '') IS NULL
   ORDER BY a.tenant_id
   LIMIT least(greatest(p_batch, 0), 200)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.patient_clinics() FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.account_active_bookings(uuid, timestamptz) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.online_requests_due(timestamptz, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.patient_clinics() TO shifa_patient;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.account_active_bookings(uuid, timestamptz) TO shifa_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.online_requests_due(timestamptz, integer) TO shifa_app;
--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO shifa_link;
--> statement-breakpoint
ALTER FUNCTION public.patient_clinics() OWNER TO shifa_link;
--> statement-breakpoint
ALTER FUNCTION public.account_active_bookings(uuid, timestamptz) OWNER TO shifa_link;
--> statement-breakpoint
ALTER FUNCTION public.online_requests_due(timestamptz, integer) OWNER TO shifa_link;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM shifa_link;
