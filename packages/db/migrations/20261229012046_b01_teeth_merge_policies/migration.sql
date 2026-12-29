-- B-01-03 (expand): row security, grants and the guard of tooth_merge (20261229012045_b01_teeth_merge).
-- Runs as shifa_owner, which is NOBYPASSRLS; the trigger runs as the caller, under its row security.
-- That migration also adds two nullable columns to tooth_event and widens four word checks
-- (tooth_event twice, clinical_list_change, clinical_list_review); every row there is meets them.
-- * tooth_merge (tenant, append-only): read and add only. It has no visit_content_guard: a merge
--   names the signed visits of both charts too, and writes nothing in them.
-- Rollback: drop the trigger, the function and the policy, disable RLS, revoke the grants. The table
-- and the columns go with a contract migration; the checks narrow only once no row has the new
-- words (only the clinical module and the merge of charts use them).
CREATE FUNCTION public.tooth_merge_append_only() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$ BEGIN RAISE EXCEPTION 'tooth_merge is append-only' USING ERRCODE = '42501'; END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.tooth_merge_append_only() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER tooth_merge_append_only BEFORE UPDATE OR DELETE ON "tooth_merge"
  FOR EACH STATEMENT EXECUTE FUNCTION public.tooth_merge_append_only();
--> statement-breakpoint
ALTER TABLE "tooth_merge" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tooth_merge" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "tooth_merge" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "tooth_merge" TO shifa_app;
--> statement-breakpoint
CREATE POLICY tooth_merge_tenant_isolation ON "tooth_merge"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
