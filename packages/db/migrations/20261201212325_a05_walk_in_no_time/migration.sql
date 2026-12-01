-- A-05-03 (expand; OD-174): a walk-in holds no calendar time. The two double-booking constraints
-- of A-04-04 (20261130204925_a04_appointments_policies) are made again with walk-ins left out, so a
-- walk-in in a slot shift neither blocks a later booking nor is refused by one. PostgreSQL has no
-- NOT VALID for exclusion constraints: each is dropped and added in this migration's transaction,
-- which locks `appointment` while the GiST index is built (a short lock before Release 1's data).
-- Two overlapping slot bookings of one doctor or one room are still refused.
-- Rollback: make both again without `source <> 'walk_in'` (refused once walk-ins overlap bookings).
ALTER TABLE "appointment" DROP CONSTRAINT "appointment_doctor_excl";
--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_doctor_excl"
  EXCLUDE USING gist (
    tenant_id WITH =,
    member_id WITH =,
    tstzrange(starts_at, buffer_until) WITH &&
  ) WHERE (status <> 'cancelled' AND NOT overbooked AND queue_number IS NULL AND source <> 'walk_in');
--> statement-breakpoint
ALTER TABLE "appointment" DROP CONSTRAINT "appointment_room_excl";
--> statement-breakpoint
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_room_excl"
  EXCLUDE USING gist (
    tenant_id WITH =,
    room_id WITH =,
    tstzrange(starts_at, buffer_until) WITH &&
  ) WHERE (room_id IS NOT NULL AND status <> 'cancelled' AND NOT overbooked AND queue_number IS NULL AND source <> 'walk_in');
