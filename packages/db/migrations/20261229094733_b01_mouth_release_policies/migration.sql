-- B-01-06 (expand): what may change of the columns of 20261229094732_b01_mouth_release, and who may
-- read a sent mouth. Runs as shifa_owner, which is NOBYPASSRLS; triggers run as the caller, under
-- its row security. That migration adds columns (null, or empty for `attachment.teeth`) and widens
-- four word checks (each table scanned once); every row there is meets them.
-- * attachment.teeth: corrected in place, like the attachment's type.
-- * patient_release: the mouth is the chart's (`patient_id`). The guard keeps the subject as before,
--   but lets a chart merge move this one after the visits it was sent from, at the same version and
--   with nothing else changed; a merged chart takes none. A `dental_chart` document is never shown: the patient's
--   way is the mouth itself.
-- * patient_release_version: a mouth is sent from a signed visit of the release's own chart.
-- * shifa_patient reads the row of a mouth through an open link to its chart, as the others.
-- Rollback, before the first mouth is sent or issued: restore the function and the policy of
-- 20261224234249 and 20261225045858, drop the two triggers and the function, revoke the grants; the
-- columns go with a contract migration. After it, only the code goes back: older code does not
-- read these rows.
GRANT UPDATE (teeth) ON "attachment" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (patient_id) ON "patient_release" TO shifa_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.patient_release_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  moves constant text[] := ARRAY['state', 'how', 'version', 'at', 'by', 'checked_at'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'a release is never deleted' USING ERRCODE = '42501';
  END IF;
  -- A merge of charts: to where the visits it was sent from went, and nothing else with it.
  IF TG_OP = 'UPDATE' AND NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
    IF (to_jsonb(NEW) - 'patient_id') IS DISTINCT FROM (to_jsonb(OLD) - 'patient_id')
       OR NOT EXISTS (SELECT 1 FROM public.patient_release_version x
                        JOIN public.visit v ON v.tenant_id = x.tenant_id AND v.id = x.visit_id
                       WHERE x.tenant_id = OLD.tenant_id AND x.release_id = OLD.id
                         AND v.patient_id = NEW.patient_id) THEN
      RAISE EXCEPTION 'a mouth moves with a merge of charts alone' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.version <> 1 OR NEW.state = 'withdrawn' OR NEW.checked_at IS NOT NULL THEN
      RAISE EXCEPTION 'a release starts at its first version' USING ERRCODE = '23514';
    END IF;
  ELSIF NEW.version = OLD.version THEN
    IF NEW.checked_at IS NULL
       OR (to_jsonb(NEW) - 'checked_at') IS DISTINCT FROM (to_jsonb(OLD) - 'checked_at') THEN
      RAISE EXCEPTION 'a release changes one version at a time' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.version <> OLD.version + 1 OR NEW.checked_at IS NOT NULL
     OR (to_jsonb(NEW) - moves) IS DISTINCT FROM (to_jsonb(OLD) - moves) THEN
    RAISE EXCEPTION 'a release changes one version at a time' USING ERRCODE = '42501';
  ELSIF OLD.state <> 'hidden' AND NEW.state = 'hidden' THEN
    RAISE EXCEPTION 'what was shown is withdrawn' USING ERRCODE = '23514';
  END IF;
  IF NEW.state = 'shown' AND (
    EXISTS (SELECT 1 FROM public.clinical_document d
             WHERE d.tenant_id = NEW.tenant_id AND d.id = NEW.document_id
               AND (d.cancel_reason = 'wrong_patient' OR d.kind = 'dental_chart'))
    OR EXISTS (SELECT 1 FROM public.attachment a
                WHERE a.tenant_id = NEW.tenant_id AND a.id = NEW.attachment_id
                  AND a.hidden_at IS NOT NULL)
    OR EXISTS (SELECT 1 FROM public.visit v
                WHERE v.tenant_id = NEW.tenant_id AND v.id = NEW.visit_id
                  AND v.state <> 'signed')) THEN
    RAISE EXCEPTION 'not a thing the patient may see' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE OF "patient_id"
  ON "patient_release" FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
CREATE FUNCTION public.patient_release_mouth_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.patient_release r
                   JOIN public.visit v ON v.tenant_id = r.tenant_id AND v.patient_id = r.patient_id
                  WHERE r.tenant_id = NEW.tenant_id AND r.id = NEW.release_id
                    AND v.id = NEW.visit_id AND v.state = 'signed') THEN
    RAISE EXCEPTION 'a mouth is sent from a signed visit of its chart' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.patient_release_mouth_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER patient_release_mouth_guard BEFORE INSERT ON "patient_release_version"
  FOR EACH ROW WHEN (NEW.mouth IS NOT NULL)
  EXECUTE FUNCTION public.patient_release_mouth_guard();
--> statement-breakpoint
GRANT SELECT (patient_id) ON "patient_release" TO shifa_patient;
--> statement-breakpoint
ALTER POLICY patient_release_own_file ON "patient_release"
  USING (state <> 'hidden' AND (
    EXISTS (SELECT 1 FROM "clinical_document" d
             WHERE d.tenant_id = "patient_release".tenant_id AND d.id = "patient_release".document_id)
    OR EXISTS (SELECT 1 FROM "attachment" f
                WHERE f.tenant_id = "patient_release".tenant_id AND f.id = "patient_release".attachment_id)
    OR EXISTS (SELECT 1 FROM "visit" v
                WHERE v.tenant_id = "patient_release".tenant_id AND v.id = "patient_release".visit_id)
    OR EXISTS (SELECT 1 FROM "chart_link" l
                WHERE l.tenant_id = "patient_release".tenant_id
                  AND l.patient_id = "patient_release".patient_id
                  AND l.account_id = current_account_id() AND l.ended_at IS NULL
                  AND l.access = 'file')));
