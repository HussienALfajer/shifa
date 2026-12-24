-- A-12-03 (expand): row security, grants and guards of the doctors' statements, their payouts and the
-- report files (20261224145810_a12_statements_and_files). Runs as shifa_owner, which is NOBYPASSRLS;
-- the triggers run as the caller, under its row security.
-- * doctor_statement, doctor_statement_line, doctor_payout (tenant, append-only): read and add only;
--   receipt_append_only refuses UPDATE and DELETE for every role: an approved month is frozen.
-- * doctor_payout_reversal: a reversal undoes exactly the payment it names (the same statement,
--   currency, rate and source, the opposite amounts), and is not itself reversed.
-- * report_file (tenant): the API changes its state alone, never what was asked or by whom; its row
--   goes a day after its file.
-- Rollback: drop the triggers, the function and the policies; disable RLS and revoke the grants (the
-- tables go with a contract migration).
ALTER TABLE "doctor_statement" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "doctor_statement" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "doctor_statement" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "doctor_statement" TO shifa_app;
--> statement-breakpoint
CREATE POLICY doctor_statement_tenant_isolation ON "doctor_statement"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE TRIGGER doctor_statement_append_only BEFORE UPDATE OR DELETE ON "doctor_statement"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_append_only();
--> statement-breakpoint
ALTER TABLE "doctor_statement_line" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "doctor_statement_line" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "doctor_statement_line" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "doctor_statement_line" TO shifa_app;
--> statement-breakpoint
CREATE POLICY doctor_statement_line_tenant_isolation ON "doctor_statement_line"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE TRIGGER doctor_statement_line_append_only BEFORE UPDATE OR DELETE ON "doctor_statement_line"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_append_only();
--> statement-breakpoint
ALTER TABLE "doctor_payout" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "doctor_payout" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "doctor_payout" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT ON "doctor_payout" TO shifa_app;
--> statement-breakpoint
CREATE POLICY doctor_payout_tenant_isolation ON "doctor_payout"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
--> statement-breakpoint
CREATE TRIGGER doctor_payout_append_only BEFORE UPDATE OR DELETE ON "doctor_payout"
  FOR EACH ROW EXECUTE FUNCTION public.receipt_append_only();
--> statement-breakpoint
CREATE FUNCTION public.doctor_payout_reversal() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public
  AS $$
BEGIN
  IF NEW.reverses_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.doctor_payout p
     WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.reverses_id
       AND p.reverses_id IS NULL AND p.statement_id = NEW.statement_id
       AND p.source = NEW.source AND p.currency = NEW.currency AND p.rate = NEW.rate
       AND p.amount_minor = -NEW.amount_minor
       AND p.base_equivalent_minor = -NEW.base_equivalent_minor
       AND p.fraction_minor = -NEW.fraction_minor
  ) THEN
    RAISE EXCEPTION 'a reversal is the opposite of its payment'
      USING ERRCODE = '23514', CONSTRAINT = 'doctor_payout_reversal_check';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.doctor_payout_reversal() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER doctor_payout_reversal BEFORE INSERT ON "doctor_payout"
  FOR EACH ROW EXECUTE FUNCTION public.doctor_payout_reversal();
--> statement-breakpoint
ALTER TABLE "report_file" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "report_file" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON "report_file" FROM shifa_app, shifa_auth, shifa_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "report_file" TO shifa_app;
--> statement-breakpoint
GRANT UPDATE (state, bytes, file_id, attempts, next_attempt_at, expires_at) ON "report_file"
  TO shifa_app;
--> statement-breakpoint
CREATE POLICY report_file_tenant_isolation ON "report_file"
  USING (tenant_id = current_tenant_id())
  WITH CHECK (tenant_id = current_tenant_id());
