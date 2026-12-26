-- ADR-0069 (expand): a phone that a reception confirmed keeps the clinic, on the proof and on the
-- session it opens, and what it asks of an account that is there waits a day; a booking keeps the
-- session that made it. New columns, nullable or with a constant default: `online_booking` is a tenant
-- table under its policies, the others are global ones behind shifa_auth. No row is changed: a proof or
-- session from before has no clinic and is not bounded. The grants are the columns that move after the
-- row is written.
-- Rollback: revoke the grants; the columns go with a contract migration.
ALTER TABLE "phone_proof" ADD COLUMN "proven_in" uuid;--> statement-breakpoint
ALTER TABLE "online_booking" ADD COLUMN "session_id" uuid;--> statement-breakpoint
ALTER TABLE "patient_account" ADD COLUMN "asked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "patient_account" ADD COLUMN "asked_in" uuid[] DEFAULT '{}'::uuid[] NOT NULL;--> statement-breakpoint
ALTER TABLE "patient_account" ADD COLUMN "refused_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "patient_account" ADD COLUMN "refused_in" uuid[] DEFAULT '{}'::uuid[] NOT NULL;--> statement-breakpoint
ALTER TABLE "patient_session" ADD COLUMN "proven_in" uuid;--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD COLUMN "waits_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD COLUMN "waits_for" uuid;--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD COLUMN "waits_as" text;--> statement-breakpoint
ALTER TABLE "patient_account_proof" ADD COLUMN "waits_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "phone_proof" ADD CONSTRAINT "phone_proof_proven_in_check" CHECK ("proven_in" is null or "verified_at" is not null);--> statement-breakpoint
ALTER TABLE "patient_sign_in" ADD CONSTRAINT "patient_sign_in_waits_check" CHECK (num_nulls("waits_since", "waits_for", "waits_as") in (0, 3)
        and ("waits_as" is null or "waits_as" in ('holder', 'new_holder')));--> statement-breakpoint
ALTER TABLE "patient_account_proof" ADD CONSTRAINT "patient_account_proof_waits_check" CHECK ("waits_since" is null or "account_id" is not null);--> statement-breakpoint
GRANT UPDATE (asked_at, asked_in, refused_at, refused_in) ON "patient_account" TO shifa_auth;--> statement-breakpoint
GRANT UPDATE (waits_since, waits_for, waits_as) ON "patient_sign_in" TO shifa_auth;--> statement-breakpoint
GRANT UPDATE (account_id, waits_since) ON "patient_account_proof" TO shifa_auth;