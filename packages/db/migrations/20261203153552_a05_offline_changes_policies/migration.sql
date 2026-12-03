-- A-05-08 (expand): row security, grants and the commit-time triggers of offline_counter and
-- offline_change (20261203153550_a05_offline_changes). Runs as shifa_owner, which is NOBYPASSRLS.
-- * offline_counter (tenant): one row per clinic. shifa_app reads, adds and moves its own clinic's
--   row (tenant policy); never deletes one.
-- * offline_change (tenant): shifa_app reads, adds and deletes (after 36 h) its own clinic's rows;
--   never updates one.
-- * The triggers: a DEFERRABLE INITIALLY DEFERRED constraint trigger per row of the day's tables
--   (appointment, queue_occurrence, queue_entry, queue_call, queue_delay, queue_doctor_room,
--   patient) runs at COMMIT, as the writing member (SECURITY INVOKER: the tenant policy applies;
--   the row's own tenant_id is used, which the table's policy already checked). It takes the
--   clinic's next number with INSERT … ON CONFLICT DO UPDATE on offline_counter, whose row lock is
--   held until the commit is visible: numbers follow commit order, so a cursor never passes a
--   change still in flight (criterion 21's visibility race). Taken at commit, after every other
--   lock, it adds no lock-order cycle. A row that moves to another branch or day is noted for
--   both, so the device of the day it left sees it leave.
-- Rollback: drop the triggers and functions, the policies, disable RLS, revoke the grants; the
-- tables go with a contract migration (rows live 36 h: nothing to keep).
ALTER TABLE "offline_counter" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "offline_counter" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "offline_counter" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "offline_counter" TO shifa_app;
--> statement-breakpoint
CREATE POLICY offline_counter_tenant_isolation ON "offline_counter"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "offline_change" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "offline_change" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "offline_change" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "offline_change" TO shifa_app;
--> statement-breakpoint
CREATE POLICY offline_change_tenant_isolation ON "offline_change"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE FUNCTION public.offline_change_note(p_tenant uuid, p_entity text, p_id uuid,
                                           p_branch uuid, p_date date) RETURNS void
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
DECLARE
  n bigint;
BEGIN
  INSERT INTO public.offline_counter AS c (tenant_id, value) VALUES (p_tenant, 1)
  ON CONFLICT (tenant_id) DO UPDATE SET value = c.value + 1, updated_at = now()
  RETURNING c.value INTO n;
  INSERT INTO public.offline_change (tenant_id, seq, entity, entity_id, branch_id, change_date)
  VALUES (p_tenant, n, p_entity, p_id, p_branch, p_date);
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_note(uuid, text, uuid, uuid, date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.offline_change_note(uuid, text, uuid, uuid, date) TO shifa_app;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_in_queue(p_tenant uuid, p_queue uuid, p_entity text,
                                               p_id uuid) RETURNS void
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
DECLARE
  o_branch uuid;
  o_date date;
BEGIN
  SELECT o.branch_id, o.queue_date INTO o_branch, o_date FROM public.queue_occurrence o
   WHERE o.tenant_id = p_tenant AND o.id = p_queue;
  IF o_branch IS NOT NULL THEN
    PERFORM public.offline_change_note(p_tenant, p_entity, p_id, o_branch, o_date);
  END IF;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_in_queue(uuid, uuid, text, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.offline_change_in_queue(uuid, uuid, text, uuid) TO shifa_app;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_appointment() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
DECLARE
  old_date date;
  new_date date;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    SELECT (OLD.starts_at AT TIME ZONE b.time_zone)::date INTO old_date FROM public.branch b
     WHERE b.tenant_id = OLD.tenant_id AND b.id = OLD.branch_id;
    PERFORM public.offline_change_note(OLD.tenant_id, 'appointment', OLD.id, OLD.branch_id,
                                       old_date);
  END IF;
  IF TG_OP <> 'DELETE' THEN
    SELECT (NEW.starts_at AT TIME ZONE b.time_zone)::date INTO new_date FROM public.branch b
     WHERE b.tenant_id = NEW.tenant_id AND b.id = NEW.branch_id;
    IF TG_OP = 'INSERT' OR NEW.branch_id IS DISTINCT FROM OLD.branch_id
       OR new_date IS DISTINCT FROM old_date THEN
      PERFORM public.offline_change_note(NEW.tenant_id, 'appointment', NEW.id, NEW.branch_id,
                                         new_date);
    END IF;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    -- The doctor it left: their card drops it in the same commit.
    IF NEW.member_id IS DISTINCT FROM OLD.member_id THEN
      PERFORM public.offline_change_note(OLD.tenant_id, 'doctor_day', OLD.member_id,
                                         OLD.branch_id, old_date);
    END IF;
    -- A chart's no-show count (any branch's devices) and a chart it left (a merge).
    IF (NEW.status = 'no_show') IS DISTINCT FROM (OLD.status = 'no_show')
       OR NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
      PERFORM public.offline_change_note(NEW.tenant_id, 'patient', NEW.patient_id, NULL, NULL);
    END IF;
    IF NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
      PERFORM public.offline_change_note(OLD.tenant_id, 'patient', OLD.patient_id, NULL, NULL);
    END IF;
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_appointment() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_occurrence() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.offline_change_note(OLD.tenant_id, 'queue', OLD.id, OLD.branch_id,
                                       OLD.queue_date);
  ELSE
    PERFORM public.offline_change_note(NEW.tenant_id, 'queue', NEW.id, NEW.branch_id,
                                       NEW.queue_date);
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_occurrence() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_entry() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    PERFORM public.offline_change_in_queue(OLD.tenant_id, OLD.queue_id, 'appointment',
                                           OLD.appointment_id);
  END IF;
  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.queue_id IS DISTINCT FROM OLD.queue_id) THEN
    PERFORM public.offline_change_in_queue(NEW.tenant_id, NEW.queue_id, 'appointment',
                                           NEW.appointment_id);
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_entry() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_queue_row() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.offline_change_in_queue(OLD.tenant_id, OLD.queue_id, 'queue', OLD.queue_id);
  ELSE
    PERFORM public.offline_change_in_queue(NEW.tenant_id, NEW.queue_id, 'queue', NEW.queue_id);
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_queue_row() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_doctor_room() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.offline_change_note(OLD.tenant_id, 'doctor_day', OLD.member_id, OLD.branch_id,
                                       OLD.room_date);
  ELSE
    PERFORM public.offline_change_note(NEW.tenant_id, 'doctor_day', NEW.member_id, NEW.branch_id,
                                       NEW.room_date);
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_doctor_room() FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION public.offline_change_patient() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.offline_change_note(OLD.tenant_id, 'patient', OLD.id, NULL, NULL);
  ELSE
    PERFORM public.offline_change_note(NEW.tenant_id, 'patient', NEW.id, NULL, NULL);
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.offline_change_patient() FROM PUBLIC;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT OR UPDATE OR DELETE ON "appointment"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_appointment();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT OR UPDATE OR DELETE ON "queue_occurrence"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_occurrence();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT OR UPDATE OR DELETE ON "queue_entry"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_entry();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT OR UPDATE OR DELETE ON "queue_call"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_queue_row();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT OR UPDATE OR DELETE ON "queue_delay"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_queue_row();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT OR UPDATE OR DELETE ON "queue_doctor_room"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_doctor_room();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER offline_change AFTER INSERT OR UPDATE OR DELETE ON "patient"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.offline_change_patient();
