-- A-11b-04 (expand): what the reviews of the slice asked for.
-- * chart_link.phone_hmac: a file closed to an account stays closed to whoever has its number next.
-- * clinics_of_account(): the clinics that hold a row with an account's id, an ended link's and a
--   failed try's too, so that erasing an account leaves nothing behind. Ids only, for shifa_auth.
-- Rollback: drop the function, the two policies and the grants of this file.
GRANT UPDATE (phone_hmac) ON "chart_link" TO shifa_app;
--> statement-breakpoint
GRANT SELECT (consent_from) ON "chart_link" TO shifa_link;
--> statement-breakpoint
GRANT SELECT (tenant_id, account_id) ON "health_sharing" TO shifa_link;
--> statement-breakpoint
CREATE POLICY health_sharing_link_read ON "health_sharing" FOR SELECT TO shifa_link USING (true);
--> statement-breakpoint
GRANT SELECT (tenant_id, account_id) ON "chart_link_attempt" TO shifa_link;
--> statement-breakpoint
CREATE POLICY chart_link_attempt_link_read ON "chart_link_attempt" FOR SELECT TO shifa_link
  USING (true);
--> statement-breakpoint
CREATE FUNCTION public.clinics_of_account(p_account uuid) RETURNS TABLE (tenant_id uuid)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
  AS $$
  SELECT o.tenant_id FROM public.online_booking o WHERE o.account_id = p_account
  UNION
  SELECT l.tenant_id FROM public.chart_link l
   WHERE l.account_id = p_account OR l.consent_from = p_account
  UNION
  SELECT s.tenant_id FROM public.health_sharing s WHERE s.account_id = p_account
  UNION
  SELECT t.tenant_id FROM public.chart_link_attempt t WHERE t.account_id = p_account
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.clinics_of_account(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.clinics_of_account(uuid) TO shifa_auth;
--> statement-breakpoint
GRANT CREATE ON SCHEMA public TO shifa_link;
--> statement-breakpoint
ALTER FUNCTION public.clinics_of_account(uuid) OWNER TO shifa_link;
--> statement-breakpoint
REVOKE CREATE ON SCHEMA public FROM shifa_link;
