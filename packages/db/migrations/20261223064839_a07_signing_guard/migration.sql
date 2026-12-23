-- A-07-07 (expand): row security, grants and guards of signing (20261223064837_a07_signing). Runs as
-- shifa_owner, which is NOBYPASSRLS; the triggers run as the caller, under its row security.
-- That migration also adds nullable columns to `visit`, rebuilds one partial unique index of it with
-- a narrower predicate and adds one (brief on today's table), and widens one word check; the new
-- checks hold for every row there is (no visit is signed yet).
-- * visit_guard (CLN-25): a signed visit, and a deleted empty draft, never changes again. Only a
--   chart merge still moves it: its chart, the chart it came from, version, stamp and who.
-- * visit_content_guard: the note, vitals, diagnoses, what they replaced and what signing extracted
--   are written only while their visit is a draft. The visit is read `for share`, so a write and a
--   signing at once wait for each other. Extraction runs before the visit turns signed, in the
--   signing's transaction.
-- * visit_addendum_guard: an addendum only on a signed visit.
-- * Not covered, on purpose: follow-ups (A-07-06) and attachments (A-07-09) after signing, and the
--   invoices, whose services a signed visit keeps its own copy of (visit_service).
-- * Grants: the signing tables and addenda read and add only; a notice is also marked seen.
-- Rollback: drop the triggers, functions and policies, disable RLS, revoke the grants; the tables
-- and columns go with a contract migration (only the clinical module uses them).
CREATE FUNCTION public.visit_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  moves constant text[] := ARRAY['patient_id', 'from_patient_id', 'version', 'updated_at', 'updated_by'];
BEGIN
  IF OLD.state = 'draft' AND OLD.discarded_at IS NULL THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;
  -- A move to another chart says where the visit was first written, and the version never goes back.
  IF TG_OP = 'UPDATE' AND (to_jsonb(NEW) - moves) = (to_jsonb(OLD) - moves)
     AND NEW.version >= OLD.version
     AND ((NEW.patient_id = OLD.patient_id
           AND NEW.from_patient_id IS NOT DISTINCT FROM OLD.from_patient_id)
          OR (NEW.patient_id <> OLD.patient_id
              AND NEW.version > OLD.version
              AND NEW.from_patient_id = coalesce(OLD.from_patient_id, OLD.patient_id))) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'a signed or deleted visit does not change' USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER visit_guard BEFORE UPDATE OR DELETE ON "visit"
  FOR EACH ROW EXECUTE FUNCTION public.visit_guard();
--> statement-breakpoint
CREATE FUNCTION public.visit_content_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  -- The row as it was and as it will be: none leaves a closed visit, and none joins one.
  written jsonb[];
  one jsonb;
  held uuid;
  is_open boolean;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    written := written || to_jsonb(OLD);
  END IF;
  IF TG_OP <> 'DELETE' THEN
    written := written || to_jsonb(NEW);
  END IF;
  FOREACH one IN ARRAY written LOOP
    IF TG_TABLE_NAME = 'vital_set_revision' THEN
      SELECT s.visit_id INTO held FROM public.vital_set s
       WHERE s.tenant_id = (one ->> 'tenant_id')::uuid AND s.id = (one ->> 'vital_set_id')::uuid;
    ELSE
      held := (one ->> 'visit_id')::uuid;
    END IF;
    SELECT v.state = 'draft' AND v.discarded_at IS NULL INTO is_open FROM public.visit v
     WHERE v.tenant_id = (one ->> 'tenant_id')::uuid AND v.id = held
       FOR SHARE;
    -- No visit: the foreign key refuses the row.
    IF is_open IS FALSE THEN
      RAISE EXCEPTION 'the content of a signed or deleted visit does not change'
        USING ERRCODE = '42501';
    END IF;
  END LOOP;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE FUNCTION public.visit_addendum_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
DECLARE
  visit_state text;
BEGIN
  SELECT v.state INTO visit_state FROM public.visit v
   WHERE v.tenant_id = NEW.tenant_id AND v.id = NEW.visit_id;
  IF visit_state = 'draft' THEN
    RAISE EXCEPTION 'an addendum is written on a signed visit' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER visit_content_guard BEFORE INSERT OR UPDATE OR DELETE ON "visit_section"
  FOR EACH ROW EXECUTE FUNCTION public.visit_content_guard();
--> statement-breakpoint
CREATE TRIGGER visit_content_guard BEFORE INSERT OR UPDATE OR DELETE ON "visit_section_revision"
  FOR EACH ROW EXECUTE FUNCTION public.visit_content_guard();
--> statement-breakpoint
CREATE TRIGGER visit_content_guard BEFORE INSERT OR UPDATE OR DELETE ON "vital_set"
  FOR EACH ROW EXECUTE FUNCTION public.visit_content_guard();
--> statement-breakpoint
CREATE TRIGGER visit_content_guard BEFORE INSERT OR UPDATE OR DELETE ON "vital_set_revision"
  FOR EACH ROW EXECUTE FUNCTION public.visit_content_guard();
--> statement-breakpoint
CREATE TRIGGER visit_content_guard BEFORE INSERT OR UPDATE OR DELETE ON "visit_diagnosis"
  FOR EACH ROW EXECUTE FUNCTION public.visit_content_guard();
--> statement-breakpoint
CREATE TRIGGER visit_content_guard BEFORE INSERT OR UPDATE OR DELETE ON "visit_diagnosis_revision"
  FOR EACH ROW EXECUTE FUNCTION public.visit_content_guard();
--> statement-breakpoint
CREATE TRIGGER visit_content_guard BEFORE INSERT OR UPDATE OR DELETE ON "visit_service"
  FOR EACH ROW EXECUTE FUNCTION public.visit_content_guard();
--> statement-breakpoint
CREATE TRIGGER visit_content_guard BEFORE INSERT OR UPDATE OR DELETE ON "visit_observation"
  FOR EACH ROW EXECUTE FUNCTION public.visit_content_guard();
--> statement-breakpoint
CREATE TRIGGER visit_content_guard BEFORE INSERT OR UPDATE OR DELETE ON "visit_condition"
  FOR EACH ROW EXECUTE FUNCTION public.visit_content_guard();
--> statement-breakpoint
CREATE TRIGGER visit_addendum_guard BEFORE INSERT ON "visit_addendum"
  FOR EACH ROW EXECUTE FUNCTION public.visit_addendum_guard();
--> statement-breakpoint
ALTER TABLE "visit_service" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "visit_service" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "visit_service" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "visit_service" TO shifa_app;
--> statement-breakpoint
CREATE POLICY visit_service_tenant_isolation ON "visit_service"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "visit_observation" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "visit_observation" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "visit_observation" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "visit_observation" TO shifa_app;
--> statement-breakpoint
CREATE POLICY visit_observation_tenant_isolation ON "visit_observation"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "visit_condition" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "visit_condition" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "visit_condition" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "visit_condition" TO shifa_app;
--> statement-breakpoint
CREATE POLICY visit_condition_tenant_isolation ON "visit_condition"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "visit_addendum" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "visit_addendum" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "visit_addendum" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "visit_addendum" TO shifa_app;
--> statement-breakpoint
CREATE POLICY visit_addendum_tenant_isolation ON "visit_addendum"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "visit_addendum_notice" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "visit_addendum_notice" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "visit_addendum_notice" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "visit_addendum_notice" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (seen_at) ON "visit_addendum_notice" TO shifa_app;
--> statement-breakpoint
CREATE POLICY visit_addendum_notice_tenant_isolation ON "visit_addendum_notice"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
