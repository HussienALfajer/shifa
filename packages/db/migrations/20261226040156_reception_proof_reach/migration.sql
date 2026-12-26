-- ADR-0069 (expand): a phone that a reception confirmed keeps the clinic, on the proof and on the
-- session it opens, and the sign-in to an account that is there waits a day. New nullable columns on
-- global tables behind shifa_auth alone; no row is changed. The grants are the columns that move
-- after the row is written.
-- Rollback: revoke the two grants; the columns go with a contract migration.
ALTER TABLE "phone_proof" ADD COLUMN "proven_in" uuid;--> statement-breakpoint
ALTER TABLE "patient_session" ADD COLUMN "proven_in" uuid;--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD COLUMN "waits_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD COLUMN "waits_for" uuid;--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD COLUMN "waits_as" text;--> statement-breakpoint
ALTER TABLE "phone_proof" ADD CONSTRAINT "phone_proof_proven_in_check" CHECK ("proven_in" is null or "verified_at" is not null);--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD CONSTRAINT "patient_sign_in_waits_check" CHECK (num_nulls("waits_since", "waits_for", "waits_as") in (0, 3)
        and ("waits_as" is null or "waits_as" in ('holder', 'new_holder')));--> statement-breakpoint
GRANT UPDATE (waits_since, waits_for, waits_as) ON "patient_sign_in" TO shifa_auth;--> statement-breakpoint
GRANT UPDATE (proven_in) ON "patient_session" TO shifa_auth;