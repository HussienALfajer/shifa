-- A-07-05 (expand): row security, grants and guards of the chart's history
-- (20261223045804_a07_history).
-- * history_item (tenant): changed, ended and moved in place; no DELETE.
-- * history_item_revision (tenant, append-only): what a change replaced.
-- * history_review (tenant, append-only): each «راجعتُه اليوم».
-- * patient_merged_child_guard on history_item, history_review and chart_problem (A-07-04 left it
--   out): a merged chart takes no new or changed row (A-03-08).
-- That migration also adds two nullable columns with foreign keys (visit.from_patient_id,
-- chart_problem.combined_into_id): both tables are small today, their checks scan nulls only.
-- Rollback: drop the triggers and policies, disable RLS, revoke the grants; the tables and columns
-- go with a contract migration (only the clinical and patients modules use them).
ALTER TABLE "history_item" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "history_item" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "history_item" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "history_item" TO shifa_app;
--> statement-breakpoint
CREATE POLICY history_item_tenant_isolation ON "history_item"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE ON "history_item"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
ALTER TABLE "history_item_revision" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "history_item_revision" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "history_item_revision" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "history_item_revision" TO shifa_app;
--> statement-breakpoint
CREATE POLICY history_item_revision_tenant_isolation ON "history_item_revision"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
ALTER TABLE "history_review" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "history_review" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "history_review" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "history_review" TO shifa_app;
--> statement-breakpoint
CREATE POLICY history_review_tenant_isolation ON "history_review"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE ON "history_review"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
--> statement-breakpoint
CREATE TRIGGER patient_merged_child_guard BEFORE INSERT OR UPDATE ON "chart_problem"
  FOR EACH ROW EXECUTE FUNCTION public.patient_merged_child_guard();
