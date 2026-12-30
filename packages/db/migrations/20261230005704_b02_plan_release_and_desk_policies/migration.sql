-- B-02-04 (expand): row security, grants and guards of what 20261230005659_b02_plan_release_and_desk
-- added. Runs as shifa_owner, which is NOBYPASSRLS; the triggers run as the caller, under its row
-- security. That migration adds nullable columns and two tables, and widens two word checks (each
-- table scanned once; every row there meets them).
-- * patient_release: a dental plan is a subject of its own (`plan_id`). It is never shown before it was
--   offered, and each version that is shown names the offer that was sent, of that very plan. Its
--   chart is the plan's, so a merge of charts moves it with the plan.
-- * dental_plan: shifa_patient reads the ids alone, through an open link to its chart, as of a visit;
--   that is what lets the policy of patient_release answer for a plan.
-- * dental_app_answer (tenant): an answer that came from the app, of an `app` answer of the same plan.
--   Following it up is written once; nothing else changes and nothing is deleted.
-- * dental_item_booking (tenant, append-only): only of an accepted treatment, for an appointment of
--   the same patient. Whether it holds is the appointment's status, never a change here.
-- Rollback, before the first plan is sent or booked: restore patient_release_guard of
-- 20261229183659 and the policy of 20261229094733, drop the policy, the triggers and the functions,
-- revoke the grants; tables and columns go with a contract migration. After it, only the code goes
-- back: older code lists the releases of the subjects it knows and gives an appointment moved by it
-- its type's length.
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
                  AND v.state <> 'signed')
    OR EXISTS (SELECT 1 FROM public.dental_plan p
                WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.plan_id AND p.offered = 0)) THEN
    RAISE EXCEPTION 'not a thing the patient may see' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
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
                  AND l.access = 'file')
    OR EXISTS (SELECT 1 FROM "dental_plan" p
                WHERE p.tenant_id = "patient_release".tenant_id AND p.id = "patient_release".plan_id)));
--> statement-breakpoint
GRANT SELECT (plan_id) ON "patient_release" TO shifa_patient;
--> statement-breakpoint
GRANT SELECT (tenant_id, id, patient_id) ON "dental_plan" TO shifa_patient;
--> statement-breakpoint
CREATE POLICY dental_plan_own_file ON "dental_plan" AS RESTRICTIVE TO shifa_patient
  USING (EXISTS (SELECT 1 FROM "chart_link" l
                  WHERE l.tenant_id = "dental_plan".tenant_id
                    AND l.patient_id = "dental_plan".patient_id
                    AND l.account_id = current_account_id() AND l.ended_at IS NULL
                    AND l.access = 'file'))
  WITH CHECK (false);
--> statement-breakpoint
CREATE FUNCTION public.patient_release_plan_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  plan uuid;
BEGIN
  SELECT r.plan_id INTO plan FROM public.patient_release r
   WHERE r.tenant_id = NEW.tenant_id AND r.id = NEW.release_id;
  IF (plan IS NULL) <> (NEW.offer_id IS NULL)
     OR (plan IS NOT NULL AND NOT EXISTS (
          SELECT 1 FROM public.dental_offer o
           WHERE o.tenant_id = NEW.tenant_id AND o.id = NEW.offer_id AND o.plan_id = plan)) THEN
    RAISE EXCEPTION 'a plan is shown as one of its offers' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.patient_release_plan_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER patient_release_plan_guard BEFORE INSERT ON "patient_release_version"
  FOR EACH ROW WHEN (NEW.state = 'shown')
  EXECUTE FUNCTION public.patient_release_plan_guard();
--> statement-breakpoint
CREATE FUNCTION public.dental_app_answer_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  followed constant text[] := ARRAY['handled_at', 'handled_by', 'handled_command_id'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'an answer from the app is never deleted' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.handled_at IS NOT NULL OR NOT EXISTS (
         SELECT 1 FROM public.dental_answer a
          WHERE a.tenant_id = NEW.tenant_id AND a.id = NEW.answer_id AND a.plan_id = NEW.plan_id
            AND a.how = 'app') THEN
      RAISE EXCEPTION 'an answer from the app begins as one' USING ERRCODE = '23514';
    END IF;
  ELSIF OLD.handled_at IS NOT NULL OR NEW.handled_at IS NULL
     OR (to_jsonb(NEW) - followed) IS DISTINCT FROM (to_jsonb(OLD) - followed) THEN
    RAISE EXCEPTION 'an answer from the app is followed up once' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_app_answer_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER dental_app_answer_guard BEFORE UPDATE OR DELETE ON "dental_app_answer"
  FOR EACH ROW EXECUTE FUNCTION public.dental_app_answer_guard();
--> statement-breakpoint
-- After the row, here and below: another clinic's row is then refused by its policy, not by this.
CREATE TRIGGER dental_app_answer_begins AFTER INSERT ON "dental_app_answer"
  FOR EACH ROW EXECUTE FUNCTION public.dental_app_answer_guard();
--> statement-breakpoint
ALTER TABLE "dental_app_answer" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_app_answer" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_app_answer" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_app_answer" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (handled_at, handled_by, handled_command_id) ON "dental_app_answer" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_app_answer_tenant_isolation ON "dental_app_answer"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE TRIGGER dental_plan_append_only BEFORE UPDATE OR DELETE ON "dental_item_booking"
  FOR EACH STATEMENT EXECUTE FUNCTION public.dental_plan_append_only();
--> statement-breakpoint
CREATE FUNCTION public.dental_item_booking_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.dental_plan_item i
                   JOIN public.dental_plan p ON p.tenant_id = i.tenant_id AND p.id = i.plan_id
                   JOIN public.appointment a
                     ON a.tenant_id = p.tenant_id AND a.patient_id = p.patient_id
                  WHERE i.tenant_id = NEW.tenant_id AND i.id = NEW.item_id
                    AND i.plan_id = NEW.plan_id AND a.id = NEW.appointment_id
                    AND i.answer = 'yes' AND i.cancelled_at IS NULL AND i.done_on IS NULL
                    AND p.stopped_at IS NULL) THEN
    RAISE EXCEPTION 'an appointment is booked for an accepted treatment of its patient'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.dental_item_booking_guard() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER dental_item_booking_guard AFTER INSERT ON "dental_item_booking"
  FOR EACH ROW EXECUTE FUNCTION public.dental_item_booking_guard();
--> statement-breakpoint
ALTER TABLE "dental_item_booking" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "dental_item_booking" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "dental_item_booking" FROM shifa_app, shifa_auth, shifa_platform, shifa_patient;
--> statement-breakpoint
GRANT SELECT, INSERT ON "dental_item_booking" TO shifa_app;
--> statement-breakpoint
CREATE POLICY dental_item_booking_tenant_isolation ON "dental_item_booking"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
