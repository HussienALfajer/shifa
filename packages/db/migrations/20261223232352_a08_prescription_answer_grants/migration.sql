-- A-08-03: what a reason answered (how often each allergy had been changed, what the drug was found
-- to be) is written with the reason, and a line's tick for the current medications when it is issued.
-- The guard of issued lines refuses both afterwards, as it refuses every change.
GRANT UPDATE (ack_item_revisions, ack_state, to_medications) ON "prescription_line" TO shifa_app;
