-- A-11a-02 (expand): row security and grants of doctors' verification, the published directory, the
-- public page and the online rules (the migration before), and the entitlement
-- `public.booking`, on in every plan. Runs as shifa_owner, which is NOBYPASSRLS.
-- Global tables (ADR-0063):
-- * doctor_verification, doctor_profile, verification_paper: the person reaches their own rows; no
--   column of a decision is writable by shifa_app. shifa_platform reads them in a verification action
--   and writes a decision only in that action, in its own name.
-- * doctor_profile, doctor_photo: a clinic reads those of its own active members, never another's.
-- * public_address: read by all (it is public); a clinic adds its own first one; the platform
--   changes one in clinic.address_changed.
-- * published_clinic: read by all; a clinic writes its own copy.
-- Tenant tables: public_page, doctor_listing, online_rule, public_visit_daily, branch_place_check
-- (the last also read and answered by the super admin across clinics: public fields only).
-- shifa_auth reaches none of them.
-- Rollback: drop the policies, disable RLS, revoke the grants, delete the three plan_feature rows
-- (with a temporary owner policy, as below); the tables and columns go with a contract migration.
-- Every policy for shifa_platform has its reason in src/schema/classification-public.ts.
CREATE POLICY plan_feature_owner_seed ON "plan_feature" FOR INSERT TO shifa_owner WITH CHECK (true);
--> statement-breakpoint
INSERT INTO "plan_feature" ("plan_type", "key", "value") VALUES
  ('solo', 'public.booking', 'true'),
  ('multi_doctor', 'public.booking', 'true'),
  ('multi_branch', 'public.booking', 'true');
--> statement-breakpoint
DROP POLICY plan_feature_owner_seed ON "plan_feature";
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['doctor_verification', 'doctor_profile', 'verification_paper',
    'doctor_photo', 'public_address', 'published_clinic', 'public_page', 'doctor_listing',
    'online_rule', 'public_visit_daily', 'branch_place_check'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM shifa_app, shifa_auth, shifa_platform', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['public_page', 'doctor_listing', 'online_rule', 'public_visit_daily']
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON %I TO shifa_app', t);
    EXECUTE format('CREATE POLICY %I ON %I USING (tenant_id = current_tenant_id()) '
                   'WITH CHECK (tenant_id = current_tenant_id())', t || '_tenant_isolation', t);
  END LOOP;
END
$$;
--> statement-breakpoint
GRANT SELECT, INSERT ON "doctor_verification" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (sent_name, name_key, sent_specialty, sent_licence, licence_key, sent_licence_ends_on,
  sent_at, sent_clinic_id, sent_city_id, version, last_command_id, updated_at)
  ON "doctor_verification" TO shifa_app;
--> statement-breakpoint
CREATE POLICY doctor_verification_self_read ON "doctor_verification" FOR SELECT TO shifa_app
  USING (user_id = current_user_id());
--> statement-breakpoint
CREATE POLICY doctor_verification_self_send ON "doctor_verification" FOR INSERT TO shifa_app
  WITH CHECK (user_id = current_user_id() AND sent_clinic_id = current_tenant_id()
              AND approved_licence IS NULL AND approved_licence_key IS NULL
              AND approved_licence_ends_on IS NULL
              AND decision IS NULL AND decided_by_name IS NULL AND stop_reason IS NULL
              AND opened_by IS NULL AND opened_by_name IS NULL AND opened_at IS NULL);
--> statement-breakpoint
CREATE POLICY doctor_verification_self_change ON "doctor_verification" FOR UPDATE TO shifa_app
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id() AND sent_clinic_id = current_tenant_id());
--> statement-breakpoint
GRANT SELECT ON "doctor_verification" TO shifa_platform;
--> statement-breakpoint
GRANT UPDATE (approved_licence, approved_licence_key, approved_licence_ends_on, decision,
  decided_at, decided_by, decided_by_name, stop_reason, opened_by, opened_by_name, opened_at, version, last_command_id,
  updated_at) ON "doctor_verification" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY doctor_verification_platform_read ON "doctor_verification" FOR SELECT
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) LIKE 'verification.%');
--> statement-breakpoint
CREATE POLICY doctor_verification_platform_decide ON "doctor_verification" FOR UPDATE
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN
         ('verification.viewed', 'verification.returned', 'verification.approved',
          'verification.stopped', 'verification.reopened'))
  WITH CHECK ((current_setting('app.admin_reason', true) = 'verification.viewed'
               AND opened_by = current_user_id())
              OR (current_setting('app.admin_reason', true) = 'verification.' || decision
                  AND decided_by = current_user_id()));
--> statement-breakpoint
GRANT SELECT, INSERT ON "doctor_profile" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (request, bio, photo_id, version, last_command_id, updated_at) ON "doctor_profile"
  TO shifa_app;
--> statement-breakpoint
CREATE POLICY doctor_profile_read ON "doctor_profile" FOR SELECT TO shifa_app
  USING (user_id = current_user_id()
         OR EXISTS (SELECT 1 FROM "membership" m
                     WHERE m.tenant_id = current_tenant_id() AND m.user_id = "doctor_profile".user_id
                       AND m.status = 'active'));
--> statement-breakpoint
CREATE POLICY doctor_profile_self_add ON "doctor_profile" FOR INSERT TO shifa_app
  WITH CHECK (user_id = current_user_id() AND standing = 'none' AND approved_name IS NULL
              AND approved_specialty IS NULL AND verified_at IS NULL);
--> statement-breakpoint
CREATE POLICY doctor_profile_self_change ON "doctor_profile" FOR UPDATE TO shifa_app
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id());
--> statement-breakpoint
GRANT SELECT ON "doctor_profile" TO shifa_platform;
--> statement-breakpoint
GRANT UPDATE (standing, request, approved_name, approved_specialty, verified_at, updated_at)
  ON "doctor_profile" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY doctor_profile_platform_read ON "doctor_profile" FOR SELECT TO shifa_platform
  USING (current_setting('app.admin_reason', true) LIKE 'verification.%');
--> statement-breakpoint
CREATE POLICY doctor_profile_platform_decide ON "doctor_profile" FOR UPDATE TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN
         ('verification.returned', 'verification.approved', 'verification.stopped',
          'verification.reopened'))
  WITH CHECK (standing = CASE current_setting('app.admin_reason', true)
                           WHEN 'verification.approved' THEN 'verified'
                           WHEN 'verification.stopped' THEN 'stopped'
                           WHEN 'verification.reopened' THEN 'none'
                           ELSE standing END);
--> statement-breakpoint
GRANT SELECT, INSERT ON "verification_paper" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (state, mime, received, pages, uploaded_at, sent_at, delete_after)
  ON "verification_paper" TO shifa_app;
--> statement-breakpoint
CREATE POLICY verification_paper_self_read ON "verification_paper" FOR SELECT TO shifa_app
  USING (user_id = current_user_id());
--> statement-breakpoint
CREATE POLICY verification_paper_self_add ON "verification_paper" FOR INSERT TO shifa_app
  WITH CHECK (user_id = current_user_id() AND state = 'uploading' AND received = 0
              AND note IS NULL AND deleted_at IS NULL AND delete_after IS NOT NULL);
--> statement-breakpoint
CREATE POLICY verification_paper_self_change ON "verification_paper" FOR UPDATE TO shifa_app
  USING (user_id = current_user_id()
         AND state IN ('uploading', 'ready', 'in_review', 'returned'))
  WITH CHECK (user_id = current_user_id()
              AND state IN ('uploading', 'ready', 'in_review', 'replaced')
              AND (deleted_at IS NULL OR state = 'replaced'));
--> statement-breakpoint
GRANT SELECT ON "verification_paper" TO shifa_platform;
--> statement-breakpoint
GRANT UPDATE (state, note, wrapped_key, delete_after, deleted_at) ON "verification_paper"
  TO shifa_platform;
--> statement-breakpoint
CREATE POLICY verification_paper_platform_read ON "verification_paper" FOR SELECT
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) LIKE 'verification.%');
--> statement-breakpoint
-- Bytes go in papers_deleted alone. A decision may still replace a paper whose bytes are gone, or
-- ask for it again.
CREATE POLICY verification_paper_platform_decide ON "verification_paper" FOR UPDATE
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN
         ('verification.returned', 'verification.approved', 'verification.stopped',
          'verification.reopened')
         OR (deleted_at IS NULL
             AND current_setting('app.admin_reason', true) = 'verification.papers_deleted'))
  WITH CHECK (CASE WHEN current_setting('app.admin_reason', true) = 'verification.papers_deleted'
                   THEN deleted_at IS NOT NULL
                   ELSE deleted_at IS NULL OR state IN ('replaced', 'returned') END);
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "doctor_photo" TO shifa_app;
--> statement-breakpoint
CREATE POLICY doctor_photo_read ON "doctor_photo" FOR SELECT TO shifa_app
  USING (user_id = current_user_id()
         OR EXISTS (SELECT 1 FROM "membership" m
                     WHERE m.tenant_id = current_tenant_id() AND m.user_id = "doctor_photo".user_id
                       AND m.status = 'active'));
--> statement-breakpoint
CREATE POLICY doctor_photo_self_add ON "doctor_photo" FOR INSERT TO shifa_app
  WITH CHECK (user_id = current_user_id());
--> statement-breakpoint
CREATE POLICY doctor_photo_self_remove ON "doctor_photo" FOR DELETE TO shifa_app
  USING (user_id = current_user_id());
--> statement-breakpoint
GRANT INSERT ON "public_address" TO shifa_app;
--> statement-breakpoint
-- Every column but change_reason: why the platform changed an address stays the platform's.
GRANT SELECT (address, clinic_id, redirects_until, changed_at, command_id, version, created_at)
  ON "public_address" TO shifa_app;
--> statement-breakpoint
CREATE POLICY public_address_read ON "public_address" FOR SELECT TO shifa_app USING (true);
--> statement-breakpoint
CREATE POLICY public_address_first ON "public_address" FOR INSERT TO shifa_app
  WITH CHECK (clinic_id = current_tenant_id() AND redirects_until IS NULL AND command_id IS NULL);
--> statement-breakpoint
GRANT SELECT, INSERT ON "public_address" TO shifa_platform;
--> statement-breakpoint
GRANT UPDATE (redirects_until, changed_at, change_reason, command_id, version)
  ON "public_address" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY public_address_platform_read ON "public_address" FOR SELECT TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN
         ('clinic.address_viewed', 'clinic.address_changed'));
--> statement-breakpoint
CREATE POLICY public_address_platform_add ON "public_address" FOR INSERT TO shifa_platform
  WITH CHECK (current_setting('app.admin_reason', true) = 'clinic.address_changed');
--> statement-breakpoint
CREATE POLICY public_address_platform_retire ON "public_address" FOR UPDATE TO shifa_platform
  USING (current_setting('app.admin_reason', true) = 'clinic.address_changed')
  WITH CHECK (current_setting('app.admin_reason', true) = 'clinic.address_changed');
--> statement-breakpoint
GRANT SELECT, INSERT ON "published_clinic" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (content, built_at) ON "published_clinic" TO shifa_app;
--> statement-breakpoint
CREATE POLICY published_clinic_read ON "published_clinic" FOR SELECT TO shifa_app USING (true);
--> statement-breakpoint
CREATE POLICY published_clinic_own_add ON "published_clinic" FOR INSERT TO shifa_app
  WITH CHECK (clinic_id = current_tenant_id());
--> statement-breakpoint
CREATE POLICY published_clinic_own_change ON "published_clinic" FOR UPDATE TO shifa_app
  USING (clinic_id = current_tenant_id())
  WITH CHECK (clinic_id = current_tenant_id());
--> statement-breakpoint
GRANT SELECT, INSERT ON "branch_place_check" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (state, note, branch_name, city_id, place, changed_at, changed_by_name, version)
  ON "branch_place_check" TO shifa_app;
--> statement-breakpoint
CREATE POLICY branch_place_check_tenant_isolation ON "branch_place_check" TO shifa_app
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
-- Restrictive: a clinic sends a place to be checked, it never answers one.
CREATE POLICY branch_place_check_app_add_waiting ON "branch_place_check" AS RESTRICTIVE
  FOR INSERT TO shifa_app
  WITH CHECK (state = 'waiting' AND checked_place IS NULL AND decided_at IS NULL
              AND decided_by IS NULL AND decided_by_name IS NULL);
--> statement-breakpoint
CREATE POLICY branch_place_check_app_send_waiting ON "branch_place_check" AS RESTRICTIVE
  FOR UPDATE TO shifa_app USING (true) WITH CHECK (state = 'waiting');
--> statement-breakpoint
GRANT SELECT ON "branch_place_check" TO shifa_platform;
--> statement-breakpoint
GRANT UPDATE (state, note, checked_place, decided_at, decided_by, decided_by_name, version,
  last_command_id) ON "branch_place_check" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY branch_place_check_platform_read ON "branch_place_check" FOR SELECT
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN
         ('verification.listed', 'verification.searched', 'place.viewed', 'place.checked',
          'place.returned'));
--> statement-breakpoint
CREATE POLICY branch_place_check_platform_decide ON "branch_place_check" FOR UPDATE
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN ('place.checked', 'place.returned'))
  WITH CHECK ('place.' || state = current_setting('app.admin_reason', true)
              AND decided_by = current_user_id());
