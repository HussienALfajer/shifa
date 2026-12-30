-- B-02-09 (expand): row security, grants and guards of what 20261230075705_b02_consents added. Runs as
-- shifa_owner, which is NOBYPASSRLS; the triggers run as the caller, under its row security. That
-- migration adds four tables and two nullable columns of `session`, widens word checks (each table
-- scanned once; every row there meets them), and gives the list `consent_texts` a review for each
-- profession: the unique of a review becomes two partial ones, no weaker for the other lists.
-- * consent_text, dental_consent_item, dental_done_consent (tenant, append-only): read and add only; a
--   trigger refuses any change or removal to the owner too.
-- * dental_consent (tenant): changed by column, never deleted. What it names and says never changes;
--   it goes one way (waiting; signed, on paper or refused; withdrawn; cancelled once), each act stays
--   as it was recorded, and it moves only with a merge of charts, after its paper and its photo.
-- * clinical_list_change: a version of `consent_texts` is enabled only with both reviews, and the
--   second review enables it itself (its own reason, `clinical_list.reviewed`).
-- * session.with_patient_id and with_patient_at are written and read by shifa_auth alone, which holds
--   the table; shifa_app has columns of it, and not these.
-- Rollback, before the first consent: restore clinical_list_change_platform_write of 20261223031458,
-- drop the policies, triggers and the function, revoke the grants; tables and columns go with a
-- contract migration. After it, only the code goes back: older code does not read these tables, and a
-- session that is with a patient then opens again, so those are ended first
-- (`with_patient_id is not null`).
CREATE FUNCTION public.dental_consent_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  waits constant boolean := OLD.state IN ('draft', 'with_patient');
  -- What an act may write; while it waits also who hands it over, who signs and with what.
  acts constant text[] := ARRAY['patient_id', 'from_patient_id', 'state', 'version', 'updated_at',
    'said_on', 'said_at', 'said_by', 'said_reason',
    'cancelled_on', 'cancelled_at', 'cancelled_by', 'cancel_reason'];
  waiting constant text[] := ARRAY['hand_over_id', 'left_at', 'present_member_id', 'signer_name',
    'signer_relation', 'signer_reason', 'signed_at', 'signed_on', 'signature_file_id', 'photo_id',
    'document_id'];
  moves constant text[] := CASE WHEN waits THEN acts || waiting ELSE acts END;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'a consent is never deleted' USING ERRCODE = '42501';
  END IF;
  IF NEW.version <= OLD.version THEN
    RAISE EXCEPTION 'a consent changes one version at a time' USING ERRCODE = '42501';
  END IF;
  IF (to_jsonb(NEW) - moves) IS DISTINCT FROM (to_jsonb(OLD) - moves) THEN
    RAISE EXCEPTION 'a consent keeps what it names, what it says and how it was signed'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.state <> OLD.state AND (OLD.state || ' ' || NEW.state) NOT IN (
       'draft with_patient', 'draft on_paper', 'draft refused', 'draft cancelled',
       'with_patient draft', 'with_patient signed', 'with_patient on_paper', 'with_patient refused',
       'with_patient cancelled', 'signed withdrawn', 'signed cancelled', 'on_paper withdrawn',
       'on_paper cancelled', 'refused cancelled', 'withdrawn cancelled') THEN
    RAISE EXCEPTION 'a consent goes one way' USING ERRCODE = '42501';
  END IF;
  -- What was said, and a cancelling, are written once, with the state they bring.
  IF (OLD.said_at IS NOT NULL OR NEW.state NOT IN ('refused', 'withdrawn') OR NEW.state = OLD.state)
     AND (NEW.said_on, NEW.said_at, NEW.said_by, NEW.said_reason)
         IS DISTINCT FROM (OLD.said_on, OLD.said_at, OLD.said_by, OLD.said_reason) THEN
    RAISE EXCEPTION 'what a patient said of a consent stays as it was recorded'
      USING ERRCODE = '42501';
  END IF;
  IF OLD.cancelled_at IS NOT NULL
     AND (NEW.cancelled_on, NEW.cancelled_at, NEW.cancelled_by, NEW.cancel_reason)
         IS DISTINCT FROM (OLD.cancelled_on, OLD.cancelled_at, OLD.cancelled_by, OLD.cancel_reason) THEN
    RAISE EXCEPTION 'a cancelled consent stays as it was cancelled' USING ERRCODE = '42501';
  END IF;
  -- With a merge of charts: it remembers the chart it was made on, and its papers went before it.
  IF NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
    IF NEW.from_patient_id IS DISTINCT FROM coalesce(OLD.from_patient_id, OLD.patient_id)
       OR EXISTS (SELECT 1 FROM public.clinical_document d
                   WHERE d.tenant_id = OLD.tenant_id AND d.id = OLD.document_id
                     AND d.patient_id <> NEW.patient_id) THEN
      RAISE EXCEPTION 'a consent moves with a merge of charts alone' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.from_patient_id IS DISTINCT FROM OLD.from_patient_id THEN
    RAISE EXCEPTION 'a consent moves with a merge of charts alone' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_consent_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER dental_consent_guard BEFORE UPDATE OR DELETE ON "dental_consent"
  FOR EACH ROW EXECUTE FUNCTION public.dental_consent_guard();
--> statement-breakpoint
CREATE FUNCTION public.dental_consent_paper() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF NEW.document_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.clinical_document d
     WHERE d.tenant_id = NEW.tenant_id AND d.id = NEW.document_id AND d.kind = 'dental_consent'
       AND d.patient_id = NEW.patient_id
       AND d.signature_file_id IS NOT DISTINCT FROM NEW.signature_file_id) THEN
    RAISE EXCEPTION 'a consent is on a paper of its own, with its own signature'
      USING ERRCODE = '23514', CONSTRAINT = 'dental_consent_document_of_consent';
  END IF;
  IF NEW.photo_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.attachment a
     WHERE a.tenant_id = NEW.tenant_id AND a.id = NEW.photo_id AND a.patient_id = NEW.patient_id) THEN
    RAISE EXCEPTION 'the photo of a consent is a file of the same chart'
      USING ERRCODE = '23514', CONSTRAINT = 'dental_consent_photo_of_chart';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_consent_paper() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER dental_consent_paper AFTER INSERT OR UPDATE ON "dental_consent"
  FOR EACH ROW EXECUTE FUNCTION public.dental_consent_paper();
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE OF "patient_id"
  ON "dental_consent" FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
CREATE TRIGGER dental_plan_append_only BEFORE UPDATE OR DELETE ON "consent_text"
  FOR EACH STATEMENT EXECUTE FUNCTION public.dental_plan_append_only();
--> statement-breakpoint
CREATE TRIGGER dental_plan_append_only BEFORE UPDATE OR DELETE ON "dental_consent_item"
  FOR EACH STATEMENT EXECUTE FUNCTION public.dental_plan_append_only();
--> statement-breakpoint
CREATE TRIGGER dental_plan_append_only BEFORE UPDATE OR DELETE ON "dental_done_consent"
  FOR EACH STATEMENT EXECUTE FUNCTION public.dental_plan_append_only();
--> statement-breakpoint
ALTER TABLE "consent_text" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "consent_text" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "consent_text" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "consent_text" TO shifa_app;
--> statement-breakpoint
CREATE POLICY consent_text_tenant_isolation ON "consent_text"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_consent" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_consent" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_consent" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_consent" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (patient_id, from_patient_id, state, version, hand_over_id, left_at, present_member_id,
  signer_name, signer_relation, signer_reason, signed_at, signed_on, signature_file_id, photo_id,
  document_id, said_on, said_at, said_by, said_reason, cancelled_on, cancelled_at, cancelled_by,
  cancel_reason, updated_at) ON "dental_consent" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_consent_tenant_isolation ON "dental_consent"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_consent_item" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_consent_item" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_consent_item" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_consent_item" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_consent_item_tenant_isolation ON "dental_consent_item"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_done_consent" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_done_consent" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_done_consent" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_done_consent" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_done_consent_tenant_isolation ON "dental_done_consent"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
DROP POLICY clinical_list_change_platform_write ON "clinical_list_change";
--> statement-breakpoint
CREATE POLICY clinical_list_change_platform_write ON "clinical_list_change" FOR INSERT
  TO shifa_platform
  WITH CHECK (changed_by = current_user_id()
              AND at BETWEEN now() - interval '5 minutes' AND now() + interval '5 minutes'
              AND ((action = 'hide'
                    AND current_setting('app.admin_reason', true) = 'clinical_list.hidden')
                   OR (action = 'enable'
                       AND list_key <> 'consent_texts'
                       AND current_setting('app.admin_reason', true) = 'clinical_list.enabled'
                       AND EXISTS (SELECT 1 FROM "clinical_list_review" r
                                    WHERE r.list_key = "clinical_list_change".list_key
                                      AND r.version = "clinical_list_change".version))
                   OR (action = 'enable'
                       AND list_key = 'consent_texts'
                       AND current_setting('app.admin_reason', true) IN
                           ('clinical_list.enabled', 'clinical_list.reviewed')
                       AND (SELECT count(DISTINCT r.reviewer_role) FROM "clinical_list_review" r
                             WHERE r.list_key = "clinical_list_change".list_key
                               AND r.version = "clinical_list_change".version) = 2)));
