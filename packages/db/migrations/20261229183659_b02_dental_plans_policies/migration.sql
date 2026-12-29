-- B-02-02 (expand): row security, grants and guards of the dental plans (20261229183658_b02_dental_plans).
-- Runs as shifa_owner, which is NOBYPASSRLS; the triggers run as the caller, under its row security.
-- That migration also lets a service with dental details have no price yet (`price_minor` null only
-- beside `dental`), and widens five word checks (each table scanned once; every row there meets them).
-- * dental_offer, dental_offer_item, dental_answer, dental_answer_item (tenant, append-only): read and
--   add only; a trigger refuses any change or removal to the owner too. What was offered and what was
--   said of it is corrected by another version or another answer.
-- * dental_plan, dental_plan_item (tenant): changed by column, never deleted. A plan of a merged chart
--   is refused as every child of a chart is; a plan moves to another chart after its papers did, and
--   remembers where it was made. While a treatment is accepted its terms stay (criterion 8), and what was taken off
--   or left out never comes back.
-- * patient_release_guard: a `dental_offer` document is never shown in the patient's app, as a
--   `dental_chart` is not.
-- Rollback, before the first plan is written or the first price left open: restore
-- patient_release_guard of 20261229094733, drop the triggers, the functions and the policies, revoke
-- the grants; the tables go with a contract migration. After it, only the code goes back: older code
-- does not read these tables, but it takes every service for a priced one, so services without a
-- price are first given one or switched off.
CREATE FUNCTION public.dental_plan_append_only() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$ BEGIN RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = '42501'; END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_plan_append_only() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER dental_plan_append_only BEFORE UPDATE OR DELETE ON "dental_offer"
  FOR EACH STATEMENT EXECUTE FUNCTION public.dental_plan_append_only();
--> statement-breakpoint
CREATE TRIGGER dental_plan_append_only BEFORE UPDATE OR DELETE ON "dental_offer_item"
  FOR EACH STATEMENT EXECUTE FUNCTION public.dental_plan_append_only();
--> statement-breakpoint
CREATE TRIGGER dental_plan_append_only BEFORE UPDATE OR DELETE ON "dental_answer"
  FOR EACH STATEMENT EXECUTE FUNCTION public.dental_plan_append_only();
--> statement-breakpoint
CREATE TRIGGER dental_plan_append_only BEFORE UPDATE OR DELETE ON "dental_answer_item"
  FOR EACH STATEMENT EXECUTE FUNCTION public.dental_plan_append_only();
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE OF "patient_id"
  ON "dental_plan" FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
CREATE FUNCTION public.dental_plan_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'a dental plan is never deleted' USING ERRCODE = '42501';
  END IF;
  IF NEW.version <= OLD.version OR NEW.answers_version < OLD.answers_version
     OR NEW.offered NOT IN (OLD.offered, OLD.offered + 1) THEN
    RAISE EXCEPTION 'a dental plan changes one version at a time' USING ERRCODE = '42501';
  END IF;
  -- With a merge of charts: it remembers the chart it was made on, and its papers went before it.
  IF NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
    IF NEW.from_patient_id IS DISTINCT FROM coalesce(OLD.from_patient_id, OLD.patient_id)
       OR EXISTS (SELECT 1 FROM public.dental_offer o
                    JOIN public.clinical_document d
                      ON d.tenant_id = o.tenant_id AND d.id = o.document_id
                   WHERE o.tenant_id = OLD.tenant_id AND o.plan_id = OLD.id
                     AND d.patient_id <> NEW.patient_id) THEN
      RAISE EXCEPTION 'a dental plan moves with a merge of charts alone' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.from_patient_id IS DISTINCT FROM OLD.from_patient_id THEN
    RAISE EXCEPTION 'a dental plan moves with a merge of charts alone' USING ERRCODE = '42501';
  END IF;
  IF OLD.stopped_at IS NOT NULL AND (
       to_jsonb(NEW) - ARRAY['patient_id', 'from_patient_id', 'version', 'updated_at']) IS DISTINCT FROM (
       to_jsonb(OLD) - ARRAY['patient_id', 'from_patient_id', 'version', 'updated_at']) THEN
    RAISE EXCEPTION 'a stopped dental plan stays as it is' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_plan_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER dental_plan_guard BEFORE UPDATE OR DELETE ON "dental_plan"
  FOR EACH ROW EXECUTE FUNCTION public.dental_plan_guard();
--> statement-breakpoint
CREATE FUNCTION public.dental_plan_item_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'a treatment that was offered is never deleted' USING ERRCODE = '42501';
  END IF;
  IF OLD.answer = 'yes' AND NEW.offer_item_id IS DISTINCT FROM OLD.offer_item_id THEN
    RAISE EXCEPTION 'an accepted treatment keeps its terms' USING ERRCODE = '42501';
  END IF;
  IF (OLD.cancelled_at IS NOT NULL OR OLD.dropped_at IS NOT NULL) AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'a treatment taken off a plan stays off' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_plan_item_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER dental_plan_item_guard BEFORE UPDATE OR DELETE ON "dental_plan_item"
  FOR EACH ROW EXECUTE FUNCTION public.dental_plan_item_guard();
--> statement-breakpoint
ALTER TABLE "dental_plan" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_plan" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_plan" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_plan" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (patient_id, from_patient_id, dentist_member_id, name, draft, offered, version, answers_version,
  stopped_at, stopped_by, stop_reason, updated_at) ON "dental_plan" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_plan_tenant_isolation ON "dental_plan"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_plan_item" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_plan_item" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_plan_item" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_plan_item" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (offer_item_id, answer, phase, position, cancelled_at, cancelled_by, cancel_reason, dropped_at, done_on) ON "dental_plan_item" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_plan_item_tenant_isolation ON "dental_plan_item"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_offer" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_offer" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_offer" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_offer" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_offer_tenant_isolation ON "dental_offer"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_offer_item" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_offer_item" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_offer_item" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_offer_item" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_offer_item_tenant_isolation ON "dental_offer_item"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_answer" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_answer" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_answer" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_answer" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_answer_tenant_isolation ON "dental_answer"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "dental_answer_item" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_answer_item" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_answer_item" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_answer_item" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_answer_item_tenant_isolation ON "dental_answer_item"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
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
               AND (d.cancel_reason = 'wrong_patient' OR d.kind IN ('dental_chart', 'dental_offer')))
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
