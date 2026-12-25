-- A-11a-04 (spec A-11a criterion 4): a doctor's bell tells once of a licence near its end. The
-- platform's daily job marks which end was told, in an audited action of its own, and nothing else.
GRANT UPDATE (licence_told_for) ON "doctor_verification" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY doctor_verification_platform_told ON "doctor_verification" FOR UPDATE
  TO shifa_platform
  USING (current_setting('app.admin_reason', true) = 'verification.licences_told'
         AND approved_licence_ends_on IS NOT NULL)
  WITH CHECK (current_setting('app.admin_reason', true) = 'verification.licences_told'
              AND licence_told_for = approved_licence_ends_on);
