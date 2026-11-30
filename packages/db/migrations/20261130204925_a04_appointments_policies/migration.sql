-- A-04-04 (expand): row security, grants, the double-booking constraints and the merged-chart guard
-- of the appointment tables (20261130204924_a04_appointments). Runs as shifa_owner, which is
-- NOBYPASSRLS.
-- * appointment (tenant): a booking (spec A-04 criteria 10–14). shifa_app reads, adds and updates
--   its own clinic's rows; a cancellation is a status, so no DELETE. Two exclusion constraints
--   (btree_gist, baseline) refuse an overlap of the busy range (start to end + buffer) of active,
--   not overbooked slot bookings of one doctor, or of one room, whatever the branch (criterion
--   12); queue bookings (a number, no range) and overbookings (criterion 14) are left out.
--   patient_merged_child_guard (A-03-08): no new or changed booking of a merged chart.
-- * appointment_event (tenant, append-only): a booking's history, codes only; SELECT and INSERT.
-- * appointment_queue_counter (tenant): the last number of a queue shift occurrence, taken with
--   INSERT … ON CONFLICT DO UPDATE in the booking's transaction (criterion 13); never deleted.
-- shifa_auth and shifa_platform hold nothing on any of them.
-- Rollback: drop the trigger, the constraints and the policies, disable RLS and revoke the
-- grants; the tables go with a contract migration.
ALTER TABLE "appointment" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "appointment" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "appointment" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "appointment" TO shifa_app;
--> statement-breakpoint
CREATE POLICY appointment_tenant_isolation ON "appointment"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_doctor_excl"
  EXCLUDE USING gist (
    tenant_id WITH =,
    member_id WITH =,
    tstzrange(starts_at, buffer_until) WITH &&
  ) WHERE (status <> 'cancelled' AND NOT overbooked AND queue_number IS NULL);
--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_room_excl"
  EXCLUDE USING gist (
    tenant_id WITH =,
    room_id WITH =,
    tstzrange(starts_at, buffer_until) WITH &&
  ) WHERE (room_id IS NOT NULL AND status <> 'cancelled' AND NOT overbooked AND queue_number IS NULL);
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE ON "appointment"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
ALTER TABLE "appointment_event" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "appointment_event" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "appointment_event" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "appointment_event" TO shifa_app;
--> statement-breakpoint
CREATE POLICY appointment_event_tenant_isolation ON "appointment_event"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "appointment_queue_counter" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "appointment_queue_counter" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "appointment_queue_counter" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "appointment_queue_counter" TO shifa_app;
--> statement-breakpoint
CREATE POLICY appointment_queue_counter_tenant_isolation ON "appointment_queue_counter"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
