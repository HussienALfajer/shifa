-- A-08-02 (expand): row security and grants of a clinic's own drugs and a doctor's favourite ones
-- (20261223203555_a08_drugs). Runs as shifa_owner, which is NOBYPASSRLS. That migration also widens
-- the checks of clinical_command, clinical_list_review and clinical_list_change (each scanned once;
-- small today) and adds clinical_list_review.reviewer_role, which only shifa_platform reads.
-- * clinic_drug (tenant): edited, archived and restored in place, never deleted; who added it and
--   when never change (column grants).
-- * doctor_drug_favourite (tenant): added and removed; only its dose changes.
-- Rollback: drop the policies, disable RLS, revoke the grants; the tables go with a contract
-- migration (only the clinical module uses them).
ALTER TABLE "clinic_drug" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "clinic_drug" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "clinic_drug" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "clinic_drug" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (name, strength, form, trade_name, group_key, match_key, version, archived_at,
  updated_by, updated_at) ON "clinic_drug" TO shifa_app;
--> statement-breakpoint
CREATE POLICY clinic_drug_tenant_isolation ON "clinic_drug"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "doctor_drug_favourite" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "doctor_drug_favourite" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "doctor_drug_favourite" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "doctor_drug_favourite" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (dose, updated_at) ON "doctor_drug_favourite" TO shifa_app;
--> statement-breakpoint
CREATE POLICY doctor_drug_favourite_tenant_isolation ON "doctor_drug_favourite"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
