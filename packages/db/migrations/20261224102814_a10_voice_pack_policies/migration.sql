-- A-10-02 (expand): row security, grants, guards and the screens' signal of the voice packs
-- (20261224102813_a10_voice_packs). Runs as shifa_owner, which is NOBYPASSRLS. New, empty tables
-- of platform data (global): no clinic, no patient.
-- * shifa_platform reads them in voice pack actions only and writes each in its own action, as
--   itself, stamped now: an upload is its sender's; a pack is added while `checking` and its check
--   recorded once; its clips and sounds are added with it; a mark names a clip of a checked pack; a
--   checked pack is released, returned to only after it was published. Nothing but an upload is
--   ever deleted.
-- * shifa_app, for the screens and the public clip route, reads by column what was released: the
--   versions, their clips and sounds, and the verdicts; never a listener, a super admin or an
--   upload.
-- * voice_pack_guard, voice_frozen_guard: a pack changes only from `checking`, to its result, and
--   its clips, sounds, marks and releases never do, for the owner too.
-- * voice_pack_signal(version): owned by the no-login role shifa_voice (sql/roles.sql, run before
--   this migration), which reads three columns of queue_screen and adds `voice` signals to
--   realtime_outbox. EXECUTE for shifa_platform alone, only outside a clinic and in the actions
--   that change what screens may play; it returns how many screens it told, never which.
-- Rollback: drop the function, triggers and policies, disable RLS, revoke the grants; the tables go
-- with a contract migration (a pack is kept on the owner's machine and can be sent again).
ALTER TABLE "voice_pack_upload" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "voice_pack_upload" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "voice_pack_upload" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "voice_pack_upload" TO shifa_platform;
--> statement-breakpoint
GRANT UPDATE (content) ON "voice_pack_upload" TO shifa_platform;
--> statement-breakpoint
CREATE POLICY voice_pack_upload_platform_read ON "voice_pack_upload" FOR SELECT TO shifa_platform
  USING (current_setting('app.admin_reason', true) IN
         ('voice_pack.upload_started', 'voice_pack.upload_continued', 'voice_pack.uploaded'));
--> statement-breakpoint
CREATE POLICY voice_pack_upload_platform_start ON "voice_pack_upload" FOR INSERT TO shifa_platform
  WITH CHECK (current_setting('app.admin_reason', true) = 'voice_pack.upload_started'
              AND created_by = current_user_id()
              AND octet_length(content) = 0
              AND expires_at BETWEEN now() AND now() + interval '25 hours');
--> statement-breakpoint
CREATE POLICY voice_pack_upload_platform_continue ON "voice_pack_upload" FOR UPDATE TO shifa_platform
  USING (current_setting('app.admin_reason', true) = 'voice_pack.upload_continued'
         AND created_by = current_user_id())
  WITH CHECK (created_by = current_user_id());
--> statement-breakpoint
CREATE POLICY voice_pack_upload_platform_end ON "voice_pack_upload" FOR DELETE TO shifa_platform
  USING ((created_by = current_user_id() OR expires_at < now())
         AND current_setting('app.admin_reason', true) IN ('voice_pack.upload_started', 'voice_pack.uploaded'));
--> statement-breakpoint
ALTER TABLE "voice_pack" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "voice_pack" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "voice_pack" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "voice_pack" TO shifa_platform;
--> statement-breakpoint
GRANT UPDATE (state, checks, checked_at) ON "voice_pack" TO shifa_platform;
--> statement-breakpoint
GRANT SELECT (id, version) ON "voice_pack" TO shifa_app;
--> statement-breakpoint
CREATE POLICY voice_pack_platform_read ON "voice_pack" FOR SELECT TO shifa_platform
  USING (starts_with(current_setting('app.admin_reason', true), 'voice_pack.'));
--> statement-breakpoint
CREATE POLICY voice_pack_platform_add ON "voice_pack" FOR INSERT TO shifa_platform
  WITH CHECK (current_setting('app.admin_reason', true) = 'voice_pack.uploaded'
              AND state = 'checking'
              AND uploaded_by = current_user_id()
              AND uploaded_at BETWEEN now() - interval '5 minutes' AND now() + interval '5 minutes');
--> statement-breakpoint
CREATE POLICY voice_pack_platform_check ON "voice_pack" FOR UPDATE TO shifa_platform
  USING (current_setting('app.admin_reason', true) = 'voice_pack.checked' AND state = 'checking')
  WITH CHECK (state <> 'checking' AND checked_at BETWEEN now() - interval '5 minutes' AND now() + interval '5 minutes');
--> statement-breakpoint
CREATE POLICY voice_pack_released_read ON "voice_pack" FOR SELECT TO shifa_app
  USING (EXISTS (SELECT 1 FROM "voice_pack_release" r WHERE r.pack_id = "voice_pack".id));
--> statement-breakpoint
ALTER TABLE "voice_clip_audio" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "voice_clip_audio" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "voice_clip_audio" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "voice_clip_audio" TO shifa_platform;
--> statement-breakpoint
GRANT SELECT ON "voice_clip_audio" TO shifa_app;
--> statement-breakpoint
CREATE POLICY voice_clip_audio_platform_read ON "voice_clip_audio" FOR SELECT TO shifa_platform
  USING (starts_with(current_setting('app.admin_reason', true), 'voice_pack.'));
--> statement-breakpoint
CREATE POLICY voice_clip_audio_platform_add ON "voice_clip_audio" FOR INSERT TO shifa_platform
  WITH CHECK (current_setting('app.admin_reason', true) = 'voice_pack.uploaded');
--> statement-breakpoint
CREATE POLICY voice_clip_audio_released_read ON "voice_clip_audio" FOR SELECT TO shifa_app
  USING (EXISTS (SELECT 1 FROM "voice_pack_clip" c
                 JOIN "voice_pack_release" r ON r.pack_id = c.pack_id
                 WHERE c.sha256 = "voice_clip_audio".sha256));
--> statement-breakpoint
ALTER TABLE "voice_pack_clip" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "voice_pack_clip" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "voice_pack_clip" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "voice_pack_clip" TO shifa_platform;
--> statement-breakpoint
GRANT SELECT ON "voice_pack_clip" TO shifa_app;
--> statement-breakpoint
CREATE POLICY voice_pack_clip_platform_read ON "voice_pack_clip" FOR SELECT TO shifa_platform
  USING (starts_with(current_setting('app.admin_reason', true), 'voice_pack.'));
--> statement-breakpoint
CREATE POLICY voice_pack_clip_platform_add ON "voice_pack_clip" FOR INSERT TO shifa_platform
  WITH CHECK (current_setting('app.admin_reason', true) = 'voice_pack.uploaded'
              AND EXISTS (SELECT 1 FROM "voice_pack" p
                           WHERE p.id = "voice_pack_clip".pack_id AND p.state = 'checking'));
--> statement-breakpoint
CREATE POLICY voice_pack_clip_released_read ON "voice_pack_clip" FOR SELECT TO shifa_app
  USING (EXISTS (SELECT 1 FROM "voice_pack_release" r WHERE r.pack_id = "voice_pack_clip".pack_id));
--> statement-breakpoint
ALTER TABLE "voice_clip_mark" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "voice_clip_mark" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "voice_clip_mark" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "voice_clip_mark" TO shifa_platform;
--> statement-breakpoint
GRANT SELECT (seq, clip_key, sha256, verdict) ON "voice_clip_mark" TO shifa_app;
--> statement-breakpoint
CREATE POLICY voice_clip_mark_platform_read ON "voice_clip_mark" FOR SELECT TO shifa_platform
  USING (starts_with(current_setting('app.admin_reason', true), 'voice_pack.'));
--> statement-breakpoint
CREATE POLICY voice_clip_mark_platform_mark ON "voice_clip_mark" FOR INSERT TO shifa_platform
  WITH CHECK (current_setting('app.admin_reason', true) = 'voice_pack.clip_marked'
              AND marked_by = current_user_id()
              AND at BETWEEN now() - interval '5 minutes' AND now() + interval '5 minutes'
              AND EXISTS (SELECT 1 FROM "voice_pack" p
                           WHERE p.id = "voice_clip_mark".pack_id AND p.state = 'checked'));
--> statement-breakpoint
CREATE POLICY voice_clip_mark_verdict_read ON "voice_clip_mark" FOR SELECT TO shifa_app
  USING (true);
--> statement-breakpoint
ALTER TABLE "voice_pack_release" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "voice_pack_release" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "voice_pack_release" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "voice_pack_release" TO shifa_platform;
--> statement-breakpoint
GRANT SELECT (seq, pack_id) ON "voice_pack_release" TO shifa_app;
--> statement-breakpoint
CREATE POLICY voice_pack_release_platform_read ON "voice_pack_release" FOR SELECT TO shifa_platform
  USING (starts_with(current_setting('app.admin_reason', true), 'voice_pack.'));
--> statement-breakpoint
CREATE POLICY voice_pack_release_platform_release ON "voice_pack_release" FOR INSERT TO shifa_platform
  WITH CHECK (released_by = current_user_id()
              AND at BETWEEN now() - interval '5 minutes' AND now() + interval '5 minutes'
              AND current_setting('app.admin_reason', true) = CASE action WHEN 'publish' THEN 'voice_pack.published'
                                    ELSE 'voice_pack.restored' END
              AND EXISTS (SELECT 1 FROM "voice_pack" p
                           WHERE p.id = "voice_pack_release".pack_id AND p.state = 'checked'));
--> statement-breakpoint
CREATE POLICY voice_pack_release_released_read ON "voice_pack_release" FOR SELECT TO shifa_app
  USING (true);
--> statement-breakpoint
CREATE FUNCTION public.voice_frozen_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  RAISE EXCEPTION 'a voice pack''s clips, sounds, marks and releases never change'
    USING ERRCODE = '42501';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER voice_clip_audio_frozen BEFORE UPDATE OR DELETE ON "voice_clip_audio"
  FOR EACH ROW EXECUTE FUNCTION public.voice_frozen_guard();
--> statement-breakpoint
CREATE TRIGGER voice_pack_clip_frozen BEFORE UPDATE OR DELETE ON "voice_pack_clip"
  FOR EACH ROW EXECUTE FUNCTION public.voice_frozen_guard();
--> statement-breakpoint
CREATE TRIGGER voice_clip_mark_frozen BEFORE UPDATE OR DELETE ON "voice_clip_mark"
  FOR EACH ROW EXECUTE FUNCTION public.voice_frozen_guard();
--> statement-breakpoint
CREATE TRIGGER voice_pack_release_frozen BEFORE UPDATE OR DELETE ON "voice_pack_release"
  FOR EACH ROW EXECUTE FUNCTION public.voice_frozen_guard();
--> statement-breakpoint
CREATE FUNCTION public.voice_pack_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF TG_OP = 'DELETE' OR OLD.state <> 'checking'
     OR (to_jsonb(NEW) - '{state,checks,checked_at}'::text[])
        IS DISTINCT FROM (to_jsonb(OLD) - '{state,checks,checked_at}'::text[]) THEN
    RAISE EXCEPTION 'a voice pack never changes but for the result of its check'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER voice_pack_guard BEFORE UPDATE OR DELETE ON "voice_pack"
  FOR EACH ROW EXECUTE FUNCTION public.voice_pack_guard();
--> statement-breakpoint
CREATE FUNCTION public.voice_release_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF NEW.action = 'restore' AND NOT EXISTS
     (SELECT 1 FROM public.voice_pack_release r WHERE r.pack_id = NEW.pack_id) THEN
    RAISE EXCEPTION 'only a version published before is returned to' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER voice_pack_release_guard BEFORE INSERT ON "voice_pack_release"
  FOR EACH ROW EXECUTE FUNCTION public.voice_release_guard();
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.voice_frozen_guard() FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.voice_pack_guard() FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.voice_release_guard() FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO shifa_voice;
--> statement-breakpoint
-- The tenant policies of both tables call it.
GRANT EXECUTE ON FUNCTION public.current_tenant_id() TO shifa_voice;
--> statement-breakpoint
GRANT SELECT (tenant_id, id, paired_at, revoked_at, last_seen_at) ON "queue_screen" TO shifa_voice;
--> statement-breakpoint
GRANT INSERT (tenant_id, channel, payload) ON "realtime_outbox" TO shifa_voice;
--> statement-breakpoint
CREATE POLICY queue_screen_voice_signal ON "queue_screen" FOR SELECT TO shifa_voice
  USING (true);
--> statement-breakpoint
CREATE POLICY realtime_outbox_voice_signal ON "realtime_outbox" FOR INSERT TO shifa_voice
  WITH CHECK (starts_with(channel, 'screen:') AND payload ->> 'kind' = 'voice');
--> statement-breakpoint
CREATE FUNCTION public.voice_pack_signal(p_version integer) RETURNS integer
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  WITH told AS (
    INSERT INTO public.realtime_outbox (tenant_id, channel, payload)
    SELECT s.tenant_id, 'screen:' || s.tenant_id || ':' || s.id,
           jsonb_build_object('kind', 'voice', 'version', p_version)
      FROM public.queue_screen s
     WHERE s.paired_at IS NOT NULL AND s.revoked_at IS NULL
       AND s.last_seen_at > now() - interval '1 day'
       AND p_version >= 0
       AND nullif(current_setting('app.tenant_id', true), '') IS NULL
       AND current_setting('app.admin_reason', true) IN
           ('voice_pack.published', 'voice_pack.restored', 'voice_pack.clip_marked')
    RETURNING 1)
  SELECT count(*)::integer FROM told
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.voice_pack_signal(integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.voice_pack_signal(integer) TO shifa_platform;
--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO shifa_voice;
--> statement-breakpoint
ALTER FUNCTION public.voice_pack_signal(integer) OWNER TO shifa_voice;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM shifa_voice;
