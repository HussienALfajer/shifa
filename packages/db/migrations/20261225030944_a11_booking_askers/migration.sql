ALTER TABLE "booking_hold" ADD COLUMN "asker_hmac" text;--> statement-breakpoint
ALTER TABLE "patient_account" ADD COLUMN "earlier_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL;--> statement-breakpoint
ALTER TABLE "booking_hold" ADD CONSTRAINT "booking_hold_asker_check" CHECK ("asker_hmac" ~ '^[0-9a-f]{64}$');--> statement-breakpoint
-- A-11a-04 (security review): a number's bookings count in one limit, whoever says it is new to them.
GRANT SELECT (earlier_ids) ON "patient_account" TO shifa_patient;--> statement-breakpoint
-- A device that signs in: what it holds counts as its account's.
GRANT UPDATE (asker_hmac) ON "booking_hold" TO shifa_patient;
