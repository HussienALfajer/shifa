-- Cluster-level roles (not in Drizzle migrations: roles are shared by every database in a
-- cluster). Idempotent; run by the test harness and later by deployment, as a superuser.
--
-- shifa_owner:    owns the schema and runs migrations. NOLOGIN in production (a deploy job
--                 switches to it); the test harness gives it a password.
-- shifa_app:      what the application connects as for tenant work (withTenant()). Never
--                 superuser, never BYPASSRLS, owns nothing, so FORCE ROW LEVEL SECURITY always
--                 applies to it (ADR-0004).
-- shifa_auth:     the identity path (Better Auth adapter, setup-link lookup, a person's own
--                 memberships across tenants); ADR-0043.
-- shifa_platform: the super-admin path (withPlatformAdmin(), audited); ADR-0043, ADR-0005.
-- shifa_patient:  the signed-in patient's path and the times a device holds (A-11a-04, ADR-0063):
--                 their own account, and one clinic at a time what they booked there; reads only
--                 in a clinic.
-- shifa_realtime: NOLOGIN owner of the realtime relay's functions (A-05-05), below.
-- shifa_ticket:   NOLOGIN owner of the public ticket lookup (A-05-07), below.
-- shifa_gateway:  NOLOGIN owner of the WhatsApp health check's list (A-09-02), below.
-- shifa_voice:    NOLOGIN owner of the voice pack's signal to the screens (A-10-02), below.
-- shifa_link:     NOLOGIN owner of the patients' lookups across clinics (A-11a-04), below.
-- The four application roles have the same safety attributes; what each reaches is set by
-- table privileges and policies in the migrations.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shifa_owner') THEN
    CREATE ROLE shifa_owner NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shifa_app') THEN
    CREATE ROLE shifa_app LOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shifa_auth') THEN
    CREATE ROLE shifa_auth LOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shifa_platform') THEN
    CREATE ROLE shifa_platform LOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shifa_patient') THEN
    CREATE ROLE shifa_patient LOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shifa_link') THEN
    CREATE ROLE shifa_link NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shifa_realtime') THEN
    CREATE ROLE shifa_realtime NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shifa_ticket') THEN
    CREATE ROLE shifa_ticket NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shifa_gateway') THEN
    CREATE ROLE shifa_gateway NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shifa_voice') THEN
    CREATE ROLE shifa_voice NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'shifa_export') THEN
    CREATE ROLE shifa_export NOLOGIN;
  END IF;
END
$$;

-- shifa_realtime (A-05-05): never logs in; it owns the realtime relay's SECURITY DEFINER
-- functions and reaches realtime_outbox alone. shifa_owner may SET ROLE to it (to hand the
-- functions over in a migration) without inheriting its rights.
ALTER ROLE shifa_realtime NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
GRANT shifa_realtime TO shifa_owner WITH INHERIT FALSE, SET TRUE;

-- shifa_ticket (A-05-07): never logs in; it owns queue_ticket_lookup(), the public QR read's
-- lookup of a ticket token by its hash across clinics, and reads queue_ticket_token alone. As
-- shifa_realtime, shifa_owner may SET ROLE to it without inheriting its rights.
ALTER ROLE shifa_ticket NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
GRANT shifa_ticket TO shifa_owner WITH INHERIT FALSE, SET TRUE;

-- shifa_gateway (A-09-02, A-09-03): never logs in; it owns whatsapp_sessions_due(), messages_due(),
-- installments_due_clinics() and messages_waiting_count(), which give clinics' ids or one number,
-- and reads a few columns of whatsapp_session, tenant, message and installment alone. As
-- shifa_ticket, shifa_owner may SET ROLE to it without inheriting its rights.
ALTER ROLE shifa_gateway NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
GRANT shifa_gateway TO shifa_owner WITH INHERIT FALSE, SET TRUE;

-- shifa_voice (A-10-02): never logs in; it owns voice_pack_signal(), which tells every paired
-- screen that what it may play changed, and reads queue_screen by column and adds to
-- realtime_outbox alone. As shifa_ticket, shifa_owner may SET ROLE to it without inheriting.
ALTER ROLE shifa_voice NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
GRANT shifa_voice TO shifa_owner WITH INHERIT FALSE, SET TRUE;

-- shifa_export (A-12-04): never logs in; it owns made_files_due(), the clinics with a made file to go
-- on with or delete, and clinic_exports_ahead(), an export's place in the platform's line. It reads
-- ids, states and times of report_file and clinic_export alone, by column. As shifa_ticket,
-- shifa_owner may SET ROLE to it without inheriting.
ALTER ROLE shifa_export NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
GRANT shifa_export TO shifa_owner WITH INHERIT FALSE, SET TRUE;

-- shifa_link (A-11a-04): never logs in; it owns patient_clinics(), account_active_bookings() and
-- online_requests_due(), which give clinics' ids or one number, and reads a few columns of
-- online_booking, chart_link and appointment alone. As shifa_ticket, shifa_owner may SET ROLE to it
-- without inheriting.
ALTER ROLE shifa_link NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
GRANT shifa_link TO shifa_owner WITH INHERIT FALSE, SET TRUE;

-- Re-assert the safety attributes on every run, in case someone changed them by hand.
ALTER ROLE shifa_owner NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION;
ALTER ROLE shifa_app LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
ALTER ROLE shifa_auth LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
ALTER ROLE shifa_platform LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;
ALTER ROLE shifa_patient LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION NOINHERIT;

-- No application role may be a member of any role: through membership (even indirect) it could
-- SET ROLE to the owner and switch RLS off. Fail loudly instead of repairing silently.
DO $$
DECLARE
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['shifa_app', 'shifa_auth', 'shifa_platform', 'shifa_patient'] LOOP
    IF EXISTS (SELECT FROM pg_auth_members WHERE member = r::regrole) THEN
      RAISE EXCEPTION '% is a member of another role; revoke it (RLS bypass via SET ROLE)', r;
    END IF;
  END LOOP;
END
$$;
