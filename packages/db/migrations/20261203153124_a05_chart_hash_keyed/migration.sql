-- A-05-08 (migrate): the chart replay hash becomes keyed (spec A-05 criterion 28; backlog A-03-02
-- security review L3). patient.create_hash was an unkeyed SHA-256 of the registration body, so a
-- dump let someone confirm guessed names and phones offline. From this release the API stores
-- HMAC-SHA256 under a server key derived from AUTH_HMAC_KEY (never in the database), as 64 hex
-- digits: the column, its type and its check are unchanged, so there is nothing to expand or
-- contract. The key is not in the database, so the rows written before cannot be re-keyed here:
-- each is replaced by a random value that matches no body. Their only use was the replay of a
-- registration (a retry of the same request seconds later): a retry that crosses this release
-- answers 409 `patient_id_taken` instead of the chart, and the client shows the conflict.
-- Runs as shifa_owner (NOBYPASSRLS): FORCE RLS lifted for the update and set again; the chart's
-- own triggers (the merge guard refuses updates of merged charts) are paused for it, nothing else
-- changes. Rollback: none needed (the old values are gone by design; new rows are keyed).
ALTER TABLE "patient" NO FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "patient" DISABLE TRIGGER USER;
--> statement-breakpoint
UPDATE "patient"
   SET "create_hash" = encode(sha256(convert_to(gen_random_uuid()::text || id::text, 'UTF8')), 'hex');
--> statement-breakpoint
ALTER TABLE "patient" ENABLE TRIGGER USER;
--> statement-breakpoint
ALTER TABLE "patient" FORCE ROW LEVEL SECURITY;
