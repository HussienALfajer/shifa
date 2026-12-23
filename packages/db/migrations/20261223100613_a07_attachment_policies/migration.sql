-- A-07-09 (expand): row security, grants and guards of the chart's attachments and of the photo of
-- an expense's paper (20261223100606_a07_attachments). Runs as shifa_owner; the triggers run as the
-- caller, under its row security.
-- * attachment (tenant): never deleted (spec A-07 criterion 25). Its type, paper date and visit are
--   corrected in place, it is hidden and restored, and it moves with its chart in a merge; its
--   file, its uploader and when it came never change (column grants).
--   patient_merged_child_guard: a merged chart takes no attachment, nor one moved to it.
-- * cash_movement_photo (tenant, append-only): another photo is another row, and a trigger refuses
--   UPDATE and DELETE whoever runs them. cash_movement_photo_guard: only an expense takes one, and
--   only while its session is not closed (criterion 57).
-- Rollback: drop the triggers, the functions and the policies, disable RLS, revoke the grants; the
-- tables go with a contract migration (only the clinical and billing modules use them).
ALTER TABLE "attachment" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "attachment" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "attachment" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "attachment" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (patient_id, from_patient_id, type, paper_date, visit_id, after_signing, hidden_at,
  hidden_by_member_id, hidden_reason, hidden_note, version, updated_at, updated_by)
  ON "attachment" TO shifa_app;
--> statement-breakpoint
CREATE POLICY attachment_tenant_isolation ON "attachment"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE OF "patient_id" ON "attachment"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
ALTER TABLE "cash_movement_photo" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "cash_movement_photo" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "cash_movement_photo" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "cash_movement_photo" TO shifa_app;
--> statement-breakpoint
CREATE POLICY cash_movement_photo_tenant_isolation ON "cash_movement_photo"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE FUNCTION public.cash_movement_photo_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'the photo of an expense is never changed or deleted' USING ERRCODE = '42501';
  END IF;
  -- A movement this clinic cannot see is left to the tenant policy and the foreign key.
  IF EXISTS (SELECT 1 FROM public.cash_movement m
             JOIN public.cash_session s ON s.tenant_id = m.tenant_id AND s.id = m.session_id
             WHERE m.tenant_id = NEW.tenant_id AND m.id = NEW.movement_id
               AND (m.kind <> 'expense' OR s.state = 'closed')) THEN
    RAISE EXCEPTION 'only an expense of a session not closed takes a photo'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER cash_movement_photo_guard BEFORE INSERT OR UPDATE OR DELETE ON "cash_movement_photo"
  FOR EACH ROW EXECUTE FUNCTION public.cash_movement_photo_guard();
