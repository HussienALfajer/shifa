-- A-03-08 (expand; spec A-03 criterion 8, OD-139): a merged chart in the database. Runs as
-- shifa_owner. No new table or column: `patient.merged_into_id` and `patient_merged_check` exist
-- since A-03-02. Two invoker triggers (no SECURITY DEFINER; RLS applies to their lookups):
-- - patient_merge_guard (BEFORE INSERT OR UPDATE ON patient): a merged chart's row is never
--   updated again, and a chart written as merged must lead to an active chart (same clinic:
--   patient_merged_into_fk holds tenant_id). Both refuse with SQLSTATE 23514 and a named
--   constraint. A later data migration that updates every chart must skip merged ones.
-- - patient_merged_child_guard (BEFORE INSERT OR UPDATE on every chart table of A-03): no new or
--   changed row of a merged chart. Deletes stay allowed (merge steps, the custom field purge).
--   Later chart tables (A-04 to A-07) add this trigger with their merge step.
-- Rollback: DROP TRIGGER patient_merge_guard ON patient; DROP TRIGGER patient_merged_child_guard
-- ON patient_name_token, patient_treating_doctor, patient_field_value; DROP FUNCTION
-- public.patient_merge_guard(), public.patient_merged_child_guard().
CREATE FUNCTION public.patient_merge_guard() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.state = 'merged' THEN
    RAISE EXCEPTION 'a merged chart is read-only'
      USING ERRCODE = '23514', CONSTRAINT = 'patient_merged_read_only';
  END IF;
  IF NEW.state = 'merged' THEN
    -- FOR SHARE: a concurrent merge of the target waits, so two charts never merge into each
    -- other (security review L1).
    PERFORM 1 FROM public.patient p
     WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.merged_into_id AND p.state = 'active'
       FOR SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'a chart is merged into an active chart only'
        USING ERRCODE = '23514', CONSTRAINT = 'patient_merged_into_active';
    END IF;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.patient_merge_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER patient_merge_guard BEFORE INSERT OR UPDATE ON "patient"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merge_guard();
--> statement-breakpoint
CREATE FUNCTION public.patient_merged_child_guard() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
DECLARE
  chart_state text;
BEGIN
  -- FOR SHARE: a merge of this chart in progress is waited for, then its state is seen.
  SELECT p.state INTO chart_state FROM public.patient p
   WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.patient_id
     FOR SHARE;
  IF chart_state = 'merged' THEN
    RAISE EXCEPTION 'a merged chart is read-only'
      USING ERRCODE = '23514', CONSTRAINT = 'patient_merged_read_only';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.patient_merged_child_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE ON "patient_name_token"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE ON "patient_treating_doctor"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE ON "patient_field_value"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
