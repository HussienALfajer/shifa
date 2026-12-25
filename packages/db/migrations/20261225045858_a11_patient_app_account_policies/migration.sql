-- A-11b-04 (expand): row security and grants of the patient app's tables (the migration before) and
-- what the patient's role reads of the papers a clinic released.
-- * Of the account: shifa_patient reaches its own rows (app.account_id): devices, health answers,
--   inbox, favourites, tries and the codes it gave. shifa_auth opens and ends: sessions, devices,
--   codes typed by another account, proofs, identity claims, and the erasing after 14 days. No other
--   role reaches them.
-- * Of the clinic: shifa_app its own rows. shifa_patient reads a released paper's ids only through a
--   link of its account whose file is open (chart_link.access = 'file'): restrictive policies beside
--   each table's own. It writes nothing there.
-- * published_doctor: a clinic writes its own rows, every stranger reads all.
-- * charts_on_my_phone(): the clinics with a chart on the signed-in account's proven number.
--   app_clinics_due(): the clinics with news to send or a time to leave to watch. Ids only,
--   SECURITY DEFINER, owned by the no-login role shifa_link, which reads by column alone.
-- Every policy for shifa_auth, shifa_patient and shifa_link has its reason in the classification.
-- Rollback: drop the two functions, the policies and the grants of this file, disable RLS; the
-- tables and columns go with a contract migration once no row needs the widened checks.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['patient_device', 'patient_account_proof', 'patient_identity_claim',
    'patient_consent_code', 'patient_try', 'patient_health', 'patient_inbox', 'patient_favourite',
    'chart_link_attempt', 'health_sharing', 'turn_alert', 'release_opening', 'app_news',
    'published_doctor'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM shifa_app, shifa_auth, shifa_platform, shifa_patient', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['chart_link_attempt', 'health_sharing', 'turn_alert', 'release_opening',
    'app_news'] LOOP
    EXECUTE format('GRANT SELECT, INSERT ON %I TO shifa_app', t);
    EXECUTE format('CREATE POLICY %I ON %I USING (tenant_id = current_tenant_id()) '
                   'WITH CHECK (tenant_id = current_tenant_id())', t || '_tenant_isolation', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['patient_device', 'patient_account_proof', 'patient_identity_claim',
    'patient_consent_code'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, DELETE ON %I TO shifa_auth', t);
    EXECUTE format('CREATE POLICY %I ON %I TO shifa_auth USING (true) WITH CHECK (true)',
                   t || '_auth_all', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['patient_device', 'patient_consent_code', 'patient_try',
    'patient_health', 'patient_inbox', 'patient_favourite'] LOOP
    EXECUTE format('CREATE POLICY %I ON %I TO shifa_patient '
                   'USING (account_id = current_account_id()) '
                   'WITH CHECK (account_id = current_account_id())', t || '_own', t);
  END LOOP;
END
$$;
--> statement-breakpoint
-- The account: its own word on alerts, a deletion on its way, and the erasing.
GRANT UPDATE (deletion_asked_at, deletes_on, deletion_command_id, earlier_ids) ON "patient_account"
  TO shifa_auth;
--> statement-breakpoint
GRANT DELETE ON "patient_account" TO shifa_auth;
--> statement-breakpoint
GRANT SELECT (last_near, last_travel) ON "patient_account" TO shifa_patient;
--> statement-breakpoint
GRANT UPDATE (last_near, last_travel) ON "patient_account" TO shifa_patient;
--> statement-breakpoint
CREATE POLICY patient_account_own_alerts ON "patient_account" FOR UPDATE TO shifa_patient
  USING (id = current_account_id()) WITH CHECK (id = current_account_id());
--> statement-breakpoint
GRANT SELECT (id, phone_e164) ON "patient_account" TO shifa_link;
--> statement-breakpoint
CREATE POLICY patient_account_link_read ON "patient_account" FOR SELECT TO shifa_link
  USING (id = current_account_id());
--> statement-breakpoint
GRANT UPDATE (claim_id) ON "patient_sign_in" TO shifa_auth;
--> statement-breakpoint
GRANT UPDATE (expires_at, last_used_at, ended_at) ON "patient_session" TO shifa_auth;
--> statement-breakpoint
GRANT UPDATE (relation, given_name, father_name, family_name, sex, birth_date,
  birth_date_estimated, version, saved_at, renamed_at) ON "patient_person" TO shifa_patient;
--> statement-breakpoint
GRANT DELETE ON "patient_person" TO shifa_patient;
--> statement-breakpoint
-- Devices: made with their session; the phone says what it allows; push reads and forgets tokens.
GRANT UPDATE (push_token) ON "patient_device" TO shifa_auth;
--> statement-breakpoint
GRANT SELECT ON "patient_device" TO shifa_patient;
--> statement-breakpoint
GRANT UPDATE (model, brand, sdk, app_version, push_token, permission, channel, battery, live_turn,
  leave_now, last_receipt_at, updated_at) ON "patient_device" TO shifa_patient;
--> statement-breakpoint
GRANT UPDATE (claim_id, identified_at, done_at, command_id) ON "patient_account_proof" TO shifa_auth;
--> statement-breakpoint
GRANT UPDATE (subject_id, state, misses, command_id, decided_in, decided_by, decided_at)
  ON "patient_identity_claim" TO shifa_auth;
--> statement-breakpoint
-- A code: its giver makes and ends it; who types it finds it on the auth path, by its keyed hash.
GRANT SELECT, INSERT ON "patient_consent_code" TO shifa_patient;
--> statement-breakpoint
GRANT UPDATE (ended_at) ON "patient_consent_code" TO shifa_patient;
--> statement-breakpoint
GRANT UPDATE (used_at, used_by, used_for, used_command_id) ON "patient_consent_code" TO shifa_auth;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "patient_try" TO shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "patient_health" TO shifa_patient;
--> statement-breakpoint
GRANT UPDATE (allergies, chronic, medicines, blood, version, command_id, updated_at)
  ON "patient_health" TO shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "patient_inbox" TO shifa_patient;
--> statement-breakpoint
GRANT UPDATE (read_at, whatsapp) ON "patient_inbox" TO shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "patient_favourite" TO shifa_patient;
--> statement-breakpoint
-- The clinic's rows.
GRANT UPDATE (access, why, relation, linked_by, linked_by_user, consent_at, consent_way, consent_by,
  consent_from, file_closed_at, phone_changed_at, merged_from, version, command_id, end_reason,
  ended_by) ON "chart_link" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (patient_id, phone_tail, account_id, person_id, misses, mismatch, at), DELETE ON "chart_link_attempt"
  TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (account_id, patient_id, shared, said, sent_version, updated_at) ON "health_sharing"
  TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (near, travel_minutes, near_told, leave_told_at, until, updated_at), DELETE
  ON "turn_alert" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (due_at), DELETE ON "app_news" TO shifa_app;
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE OF "patient_id"
  ON "chart_link_attempt" FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE OF "patient_id"
  ON "health_sharing" FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
-- The search over listed doctors.
GRANT SELECT, INSERT, DELETE ON "published_doctor" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (name_key, clinic_key, specialty, city_ids, area_ids, nearest_at, content, refreshed_at)
  ON "published_doctor" TO shifa_app;
--> statement-breakpoint
CREATE POLICY published_doctor_read ON "published_doctor" FOR SELECT TO shifa_app USING (true);
--> statement-breakpoint
CREATE POLICY published_doctor_own_add ON "published_doctor" FOR INSERT TO shifa_app
  WITH CHECK (clinic_id = current_tenant_id());
--> statement-breakpoint
CREATE POLICY published_doctor_own_change ON "published_doctor" FOR UPDATE TO shifa_app
  USING (clinic_id = current_tenant_id()) WITH CHECK (clinic_id = current_tenant_id());
--> statement-breakpoint
CREATE POLICY published_doctor_own_drop ON "published_doctor" FOR DELETE TO shifa_app
  USING (clinic_id = current_tenant_id());
--> statement-breakpoint
-- What a patient may see of a clinic's papers: ids, through an open link. The words, the file and the
-- doctor's name are read by the API afterwards, for exactly the ids this wall let through.
GRANT SELECT (tenant_id, id, patient_id) ON "visit" TO shifa_patient;
--> statement-breakpoint
GRANT SELECT (tenant_id, id, patient_id) ON "clinical_document" TO shifa_patient;
--> statement-breakpoint
GRANT SELECT (tenant_id, id, patient_id, hidden_at) ON "attachment" TO shifa_patient;
--> statement-breakpoint
GRANT SELECT (tenant_id, id, subject, document_id, attachment_id, visit_id, state, version, at)
  ON "patient_release" TO shifa_patient;
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['visit', 'clinical_document', 'attachment'] LOOP
    EXECUTE format('CREATE POLICY %I ON %I AS RESTRICTIVE TO shifa_patient '
                   'USING (EXISTS (SELECT 1 FROM "chart_link" l '
                   'WHERE l.tenant_id = %I.tenant_id AND l.patient_id = %I.patient_id '
                   'AND l.account_id = current_account_id() AND l.ended_at IS NULL '
                   'AND l.access = ''file'')) WITH CHECK (false)',
                   t || '_own_file', t, t, t);
  END LOOP;
END
$$;
--> statement-breakpoint
CREATE POLICY patient_release_own_file ON "patient_release" AS RESTRICTIVE TO shifa_patient
  USING (state <> 'hidden' AND (
    EXISTS (SELECT 1 FROM "clinical_document" d
             WHERE d.tenant_id = "patient_release".tenant_id AND d.id = "patient_release".document_id)
    OR EXISTS (SELECT 1 FROM "attachment" f
                WHERE f.tenant_id = "patient_release".tenant_id AND f.id = "patient_release".attachment_id)
    OR EXISTS (SELECT 1 FROM "visit" v
                WHERE v.tenant_id = "patient_release".tenant_id AND v.id = "patient_release".visit_id)))
  WITH CHECK (false);
--> statement-breakpoint
-- The two functions and what their owner reads.
GRANT SELECT (tenant_id, contact_phone, second_phone, state) ON "patient" TO shifa_link;
--> statement-breakpoint
CREATE POLICY patient_link_phones ON "patient" FOR SELECT TO shifa_link USING (true);
--> statement-breakpoint
GRANT SELECT (tenant_id, due_at) ON "app_news" TO shifa_link;
--> statement-breakpoint
CREATE POLICY app_news_link_read ON "app_news" FOR SELECT TO shifa_link USING (true);
--> statement-breakpoint
GRANT SELECT (tenant_id, travel_minutes, leave_told_at, until) ON "turn_alert" TO shifa_link;
--> statement-breakpoint
CREATE POLICY turn_alert_link_read ON "turn_alert" FOR SELECT TO shifa_link USING (true);
--> statement-breakpoint
CREATE FUNCTION public.charts_on_my_phone() RETURNS TABLE (tenant_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT p.tenant_id FROM public.patient p
    JOIN public.patient_account a ON a.phone_e164 = p.contact_phone
   WHERE a.id = public.current_account_id() AND p.state = 'active'
  UNION
  SELECT p.tenant_id FROM public.patient p
    JOIN public.patient_account a ON a.phone_e164 = p.second_phone
   WHERE a.id = public.current_account_id() AND p.state = 'active'
$$;
--> statement-breakpoint
CREATE FUNCTION public.app_clinics_due(p_at timestamptz, p_batch integer)
  RETURNS TABLE (tenant_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT due.tenant_id FROM (
    SELECT n.tenant_id FROM public.app_news n WHERE n.due_at <= p_at
    UNION
    SELECT t.tenant_id FROM public.turn_alert t
     WHERE t.travel_minutes IS NOT NULL AND t.leave_told_at IS NULL AND t.until > p_at
       AND t.until <= p_at + interval '1 day'
  ) due
   WHERE nullif(current_setting('app.tenant_id', true), '') IS NULL
   ORDER BY due.tenant_id
   LIMIT least(greatest(p_batch, 0), 200)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.charts_on_my_phone() FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.app_clinics_due(timestamptz, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.charts_on_my_phone() TO shifa_patient;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.app_clinics_due(timestamptz, integer) TO shifa_app;
--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO shifa_link;
--> statement-breakpoint
ALTER FUNCTION public.charts_on_my_phone() OWNER TO shifa_link;
--> statement-breakpoint
ALTER FUNCTION public.app_clinics_due(timestamptz, integer) OWNER TO shifa_link;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM shifa_link;
