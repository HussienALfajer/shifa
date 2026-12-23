-- A-08-02 (expand): row security and grants of what documents are printed with
-- (20261223210009_a08_print). Runs as shifa_owner, which is NOBYPASSRLS. That migration also widens
-- the purposes of upload_session and stored_file (each scanned once; small today).
-- * clinic_branding, branch_branding, doctor_print_profile (tenant): changed in place, never
--   deleted. Row security shows the clinic's rows; that a doctor's signature is read by them alone
--   is the API's to keep (modules/print).
-- * print_layout (tenant): written once, since an issued document names its version.
-- Rollback: drop the policies, disable RLS, revoke the grants; the tables go with a contract
-- migration (only the print module uses them).
ALTER TABLE "clinic_branding" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "clinic_branding" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "clinic_branding" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "clinic_branding" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (printed_name, second_line, footer, show_address, show_phones, logo_file_id,
  version, updated_by, updated_at) ON "clinic_branding" TO shifa_app;
--> statement-breakpoint
CREATE POLICY clinic_branding_tenant_isolation ON "clinic_branding"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "branch_branding" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "branch_branding" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "branch_branding" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "branch_branding" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (second_line, footer) ON "branch_branding" TO shifa_app;
--> statement-breakpoint
CREATE POLICY branch_branding_tenant_isolation ON "branch_branding"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "print_layout" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "print_layout" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "print_layout" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "print_layout" TO shifa_app;
--> statement-breakpoint
CREATE POLICY print_layout_tenant_isolation ON "print_layout"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "doctor_print_profile" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "doctor_print_profile" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "doctor_print_profile" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "doctor_print_profile" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (title, specialty, licence_kind, licence, signature_file_id, signature_clean,
  stamp_file_id, stamp_clean, default_signing, version, updated_at) ON "doctor_print_profile" TO shifa_app;
--> statement-breakpoint
CREATE POLICY doctor_print_profile_tenant_isolation ON "doctor_print_profile"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
