-- A-10-03 (expand): row security and grants of a branch's voice, the call results and the plans'
-- `queue.voice` (20261224131219_a10_branch_voice). Runs as shifa_owner, which is NOBYPASSRLS.
-- * queue_voice, queue_voice_room, queue_voice_screen (tenant): shifa_app reads, adds and changes
--   its clinic's rows and never deletes one.
-- * queue_call_result (tenant, append-only): shifa_app reads and adds.
-- * plan_feature: calling by voice in all three plans (A-10 criterion 28); a clinic's own answer is
--   an override. FORCE is lifted for the insert alone: the owner has no policy to write there.
-- * voice_pack_screens(version): owned by the no-login role shifa_voice, which reads three columns
--   of queue_voice_screen and four of queue_screen. EXECUTE for shifa_platform alone, only outside
--   a clinic and in voice pack actions; it returns how many screens hold a version, never which.
-- Rollback: drop the function and the policies, disable RLS, revoke the grants, delete the three
-- `queue.voice` rows; the tables and queue_call.voice go with a contract migration.
ALTER TABLE "queue_voice" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_voice" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_voice" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "queue_voice" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_voice_tenant_isolation ON "queue_voice"
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "queue_voice_room" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_voice_room" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_voice_room" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "queue_voice_room" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_voice_room_tenant_isolation ON "queue_voice_room"
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "queue_voice_screen" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_voice_screen" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_voice_screen" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "queue_voice_screen" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_voice_screen_tenant_isolation ON "queue_voice_screen"
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "queue_call_result" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "queue_call_result" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "queue_call_result" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "queue_call_result" TO shifa_app;
--> statement-breakpoint
CREATE POLICY queue_call_result_tenant_isolation ON "queue_call_result"
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "plan_feature" NO FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
DO $$
DECLARE
  n integer;
BEGIN
  INSERT INTO "plan_feature" ("plan_type", "key", "value")
    SELECT p.type, 'queue.voice', 'true'::jsonb FROM "plan" p
     WHERE p.type IN ('solo', 'multi_doctor', 'multi_branch');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 3 THEN
    RAISE EXCEPTION 'queue.voice went to % plans, not 3', n;
  END IF;
END
$$;
--> statement-breakpoint
ALTER TABLE "plan_feature" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
GRANT SELECT (tenant_id, screen_id, pack_version) ON "queue_voice_screen" TO shifa_voice;
--> statement-breakpoint
CREATE POLICY queue_voice_screen_voice_count ON "queue_voice_screen" FOR SELECT TO shifa_voice
  USING (true);
--> statement-breakpoint
CREATE FUNCTION public.voice_pack_screens(p_version text) RETURNS integer
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT count(*)::integer
    FROM public.queue_voice_screen v
    JOIN public.queue_screen s ON s.tenant_id = v.tenant_id AND s.id = v.screen_id
   WHERE v.pack_version = p_version
     AND s.paired_at IS NOT NULL AND s.revoked_at IS NULL
     AND nullif(current_setting('app.tenant_id', true), '') IS NULL
     AND starts_with(current_setting('app.admin_reason', true), 'voice_pack.')
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.voice_pack_screens(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.voice_pack_screens(text) TO shifa_platform;
--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO shifa_voice;
--> statement-breakpoint
ALTER FUNCTION public.voice_pack_screens(text) OWNER TO shifa_voice;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM shifa_voice;
