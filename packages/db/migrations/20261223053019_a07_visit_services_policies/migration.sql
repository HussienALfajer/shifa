-- A-07-06 (expand): row security and grants of the follow-ups and of «عباراتي»
-- (20261223053017_a07_visit_services).
-- * visit_follow_up (tenant, append-only): the appointments booked from a visit.
-- * doctor_phrase, doctor_hidden_phrase (global, a person's own; A-07 criterion 41, gap 11): every
--   command only on rows of app.user_id, whatever the clinic; without a user nothing is reached.
--   No grant to shifa_auth or shifa_platform.
-- That migration also adds nullable columns (invoice.visit_id, invoice_line.added_by_member_id,
-- visit.signed_at, visit_section.copied_from_visit_id) and widens two word checks; the new checks
-- hold for every row there is (no line has the source 'visit', no visit is signed yet).
-- Rollback: drop the policies, disable RLS, revoke the grants; the tables and columns go with a
-- contract migration (only the clinical and billing modules use them).
ALTER TABLE "visit_follow_up" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "visit_follow_up" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "visit_follow_up" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "visit_follow_up" TO shifa_app;
--> statement-breakpoint
CREATE POLICY visit_follow_up_tenant_isolation ON "visit_follow_up"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "doctor_phrase" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "doctor_phrase" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "doctor_phrase" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "doctor_phrase" TO shifa_app;
--> statement-breakpoint
CREATE POLICY doctor_phrase_own ON "doctor_phrase"
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id());
--> statement-breakpoint
ALTER TABLE "doctor_hidden_phrase" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "doctor_hidden_phrase" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "doctor_hidden_phrase" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "doctor_hidden_phrase" TO shifa_app;
--> statement-breakpoint
CREATE POLICY doctor_hidden_phrase_own ON "doctor_hidden_phrase"
  USING (user_id = current_user_id())
  WITH CHECK (user_id = current_user_id());
