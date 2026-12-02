-- A-05-06 (expand): row security and grants of the screen tables (20261202141833_a05_screens).
-- Runs as shifa_owner, which is NOBYPASSRLS.
-- * queue_screen (tenant): a branch's waiting-room screens (spec A-05 criteria 19, 29). shifa_app
--   reads, adds and updates (rename, pair, last seen, revoke) its own clinic's rows; never deleted.
-- * screen_pairing (system): TV pairing codes before any clinic is known. shifa_auth alone, as
--   auth_throttle: a TV's code and poll, the owner's pairing by the code's HMAC, the clean-up.
-- Rollback: drop the policies, disable RLS and revoke the grants; the tables go with a contract
-- migration.
ALTER TABLE "queue_screen" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_screen" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_screen" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "queue_screen" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_screen_tenant_isolation ON "queue_screen"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "screen_pairing" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "screen_pairing" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "screen_pairing" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "screen_pairing" TO shifa_auth;
--> statement-breakpoint
CREATE POLICY screen_pairing_auth_all ON "screen_pairing" TO shifa_auth
  USING (true) WITH CHECK (true);
