-- A-07-04 (expand): row security and grants of the diagnoses, the problem list, a doctor's
-- favourites and the platform's clinical lists (20261223031455_a07_diagnoses). Runs as shifa_owner,
-- which is NOBYPASSRLS. That migration also widens clinical_command's kind check (its rows are
-- scanned once; small today).
-- * visit_diagnosis (tenant): added, changed and removed while its visit is a draft.
-- * visit_diagnosis_revision (tenant, append-only): what a change or a removal replaced.
-- * chart_problem (tenant): added by a signing, resolved in place; no DELETE.
-- * doctor_diagnosis_favourite (tenant): added and removed, never changed.
-- * clinical_list_review, clinical_list_change (global, no clinic data): shifa_platform reads them
--   in clinical list actions and adds only as itself in the matching action; a version is enabled
--   only once its review is recorded; no role changes or deletes one. shifa_app reads by column
--   which version is live and its review, never who decided or the reason.
-- Rollback: drop the policies, disable RLS, revoke the grants; the tables go with a contract
-- migration (only the clinical modules use them).
ALTER TABLE "visit_diagnosis" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "visit_diagnosis" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "visit_diagnosis" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "visit_diagnosis" TO shifa_app;
--> statement-breakpoint
CREATE POLICY visit_diagnosis_tenant_isolation ON "visit_diagnosis"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "visit_diagnosis_revision" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "visit_diagnosis_revision" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "visit_diagnosis_revision" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "visit_diagnosis_revision" TO shifa_app;
--> statement-breakpoint
CREATE POLICY visit_diagnosis_revision_tenant_isolation ON "visit_diagnosis_revision"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "chart_problem" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "chart_problem" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "chart_problem" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "chart_problem" TO shifa_app;
--> statement-breakpoint
CREATE POLICY chart_problem_tenant_isolation ON "chart_problem"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "doctor_diagnosis_favourite" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "doctor_diagnosis_favourite" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "doctor_diagnosis_favourite" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "doctor_diagnosis_favourite" TO shifa_app;
--> statement-breakpoint
CREATE POLICY doctor_diagnosis_favourite_tenant_isolation ON "doctor_diagnosis_favourite"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "clinical_list_review" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "clinical_list_review" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "clinical_list_review" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT (list_key, version, reviewer_name, reviewed_on) ON "clinical_list_review" TO shifa_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON "clinical_list_review" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY clinical_list_review_clinic_read ON "clinical_list_review" FOR SELECT TO shifa_app
  USING (current_tenant_id() IS NOT NULL);
--> statement-breakpoint
CREATE POLICY clinical_list_review_platform_read ON "clinical_list_review" FOR SELECT
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN
         ('clinical_list.listed', 'clinical_list.viewed', 'clinical_list.reviewed',
          'clinical_list.enabled', 'clinical_list.hidden'));
--> statement-breakpoint
CREATE POLICY clinical_list_review_platform_record ON "clinical_list_review" FOR INSERT
  TO shifa_platform
  WITH CHECK (current_setting('app.admin_reason', true) = 'clinical_list.reviewed'
              AND recorded_by = current_user_id()
              AND recorded_at BETWEEN now() - interval '5 minutes' AND now() + interval '5 minutes');
--> statement-breakpoint
ALTER TABLE "clinical_list_change" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "clinical_list_change" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "clinical_list_change" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT (list_key, seq, action, version) ON "clinical_list_change" TO shifa_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON "clinical_list_change" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY clinical_list_change_clinic_read ON "clinical_list_change" FOR SELECT TO shifa_app
  USING (current_tenant_id() IS NOT NULL);
--> statement-breakpoint
CREATE POLICY clinical_list_change_platform_read ON "clinical_list_change" FOR SELECT
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN
         ('clinical_list.listed', 'clinical_list.viewed', 'clinical_list.reviewed',
          'clinical_list.enabled', 'clinical_list.hidden'));
--> statement-breakpoint
CREATE POLICY clinical_list_change_platform_write ON "clinical_list_change" FOR INSERT
  TO shifa_platform
  WITH CHECK (changed_by = current_user_id()
              AND at BETWEEN now() - interval '5 minutes' AND now() + interval '5 minutes'
              AND ((action = 'hide'
                    AND current_setting('app.admin_reason', true) = 'clinical_list.hidden')
                   OR (action = 'enable'
                       AND current_setting('app.admin_reason', true) = 'clinical_list.enabled'
                       AND EXISTS (SELECT 1 FROM "clinical_list_review" r
                                    WHERE r.list_key = "clinical_list_change".list_key
                                      AND r.version = "clinical_list_change".version))));
