-- A-04-02 (expand): row security and grants of the scheduling setup tables
-- (20261130163721_a04_zone_rooms_types). Runs as shifa_owner, which is NOBYPASSRLS.
-- * room (tenant): a branch's rooms, chairs and devices (spec A-04 criterion 2). shifa_app reads,
--   adds and updates its own clinic's rows; a room is archived, never deleted, so no DELETE.
-- * appointment_type (tenant): the clinic's appointment types (criterion 3); archived, never
--   deleted, so no DELETE.
-- * appointment_type_doctor, appointment_type_room (tenant): the doctors who offer a type and the
--   rooms it may use; replaced by delete and add when the owner edits the type, so no UPDATE.
-- shifa_auth and shifa_platform hold nothing on any of them.
-- Rollback: drop the policies, disable RLS and revoke the grants; the tables and the branch
-- columns go with a contract migration.
ALTER TABLE "room" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "room" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "room" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "room" TO shifa_app;
--> statement-breakpoint
CREATE POLICY room_tenant_isolation ON "room"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "appointment_type" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "appointment_type" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "appointment_type" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "appointment_type" TO shifa_app;
--> statement-breakpoint
CREATE POLICY appointment_type_tenant_isolation ON "appointment_type"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "appointment_type_doctor" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "appointment_type_doctor" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "appointment_type_doctor" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "appointment_type_doctor" TO shifa_app;
--> statement-breakpoint
CREATE POLICY appointment_type_doctor_tenant_isolation ON "appointment_type_doctor"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "appointment_type_room" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "appointment_type_room" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "appointment_type_room" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "appointment_type_room" TO shifa_app;
--> statement-breakpoint
CREATE POLICY appointment_type_room_tenant_isolation ON "appointment_type_room"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
