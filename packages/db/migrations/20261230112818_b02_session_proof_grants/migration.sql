-- B-02-11 (expand): the auth role may clear the clinic of a patient's session (`proven_in`), once the
-- phone itself proved the account's number (ADR-0069). It opens nothing that role could not open: it
-- writes whole sessions already (INSERT). The migration before this one only widens the words of
-- `phone_proof.purpose`; no row is rewritten.
-- Rollback: revoke the grant; proofs of the new purpose are deleted a day after their end, and the
-- words go with a contract migration.
GRANT UPDATE (proven_in) ON "patient_session" TO shifa_auth;
