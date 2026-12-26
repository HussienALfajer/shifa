-- What is wrong with the roles and the database of a deployment: one row each, none when all is
-- right. Run in the application's database as a superuser (pg_authid is read) by
-- `node scripts/database.mjs check` after every setup and recovery, and by the weekly restore drill.
-- Names only: never a password, a verifier or a row of a table. The roles are roles.sql's.
WITH
  expected (name, can_login) AS (
    VALUES ('shifa_app', true), ('shifa_auth', true), ('shifa_platform', true),
           ('shifa_patient', true), ('shifa_owner', false), ('shifa_realtime', false),
           ('shifa_ticket', false), ('shifa_gateway', false), ('shifa_voice', false),
           ('shifa_export', false), ('shifa_link', false)
  ),
  known AS (SELECT r.*, e.can_login FROM pg_authid r JOIN expected e ON e.name = r.rolname),
  application AS (SELECT * FROM known WHERE can_login),
  here AS (SELECT * FROM pg_database WHERE datname = current_database())
SELECT format('role %s is missing', e.name) AS problem
  FROM expected e WHERE NOT EXISTS (SELECT FROM pg_authid r WHERE r.rolname = e.name)
UNION ALL
SELECT format('role %s %s', rolname, CASE WHEN rolcanlogin THEN 'can log in' ELSE 'cannot log in' END)
  FROM known WHERE rolcanlogin <> can_login
UNION ALL
-- The superuser the cluster began with (oid 10) is the only one, and the only login of its own.
SELECT format('role %s is a superuser or passes by row level security', rolname)
  FROM pg_authid WHERE oid <> 10 AND (rolsuper OR rolbypassrls)
UNION ALL
SELECT format('role %s can create roles or databases, or replicate', rolname)
  FROM pg_authid WHERE oid <> 10 AND (rolcreaterole OR rolcreatedb OR rolreplication)
UNION ALL
SELECT format('role %s can log in and is not one of ours', rolname)
  FROM pg_authid r WHERE oid <> 10 AND rolcanlogin
   AND NOT EXISTS (SELECT FROM expected e WHERE e.name = r.rolname)
UNION ALL
SELECT format('role %s has no SCRAM password', rolname)
  FROM application WHERE rolpassword IS NULL OR rolpassword NOT LIKE 'SCRAM-SHA-256$%'
UNION ALL
SELECT format('role %s inherits what its roles may do', rolname) FROM application WHERE rolinherit
UNION ALL
-- Through a membership it could become the owner and switch row level security off.
SELECT format('role %s is a member of %s', a.rolname, m.roleid::regrole)
  FROM application a JOIN pg_auth_members m ON m.member = a.oid
UNION ALL
SELECT format('role %s owns %s', a.rolname, o.what)
  FROM application a
  CROSS JOIN LATERAL (
    SELECT 'a relation' AS what FROM pg_class WHERE relowner = a.oid
    UNION SELECT 'a schema' FROM pg_namespace WHERE nspowner = a.oid
    UNION SELECT 'a function' FROM pg_proc WHERE proowner = a.oid
    UNION SELECT 'a database' FROM pg_database WHERE datdba = a.oid
  ) o
UNION ALL
SELECT format('role %s may use %s on the database', a.rolname, p.name)
  FROM application a CROSS JOIN here
  CROSS JOIN (VALUES ('TEMPORARY'), ('CREATE')) p (name)
 WHERE has_database_privilege(a.oid, here.oid, p.name)
UNION ALL
SELECT format('role %s cannot connect to the database', a.rolname)
  FROM application a CROSS JOIN here WHERE NOT has_database_privilege(a.oid, here.oid, 'CONNECT')
UNION ALL
SELECT format('role %s can create in schema public', rolname)
  FROM application WHERE has_schema_privilege(oid, 'public', 'CREATE')
UNION ALL
SELECT 'the database is not owned by shifa_owner'
  FROM here WHERE datdba <> (SELECT oid FROM pg_authid WHERE rolname = 'shifa_owner')
UNION ALL
SELECT 'idle_in_transaction_session_timeout is not set on the database'
 WHERE NOT EXISTS (
   SELECT FROM pg_db_role_setting s JOIN here ON here.oid = s.setdatabase
    CROSS JOIN unnest(s.setconfig) c
    WHERE s.setrole = 0 AND c ~ '^idle_in_transaction_session_timeout=[1-9]')
UNION ALL
-- `tenant` itself names a clinic by `id`; its policies are the presence test's to prove.
SELECT format('table %s holds a clinic''s rows without forced row level security', c.relname)
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
  JOIN pg_attribute t ON t.attrelid = c.oid AND t.attname = 'tenant_id' AND NOT t.attisdropped
 WHERE c.relkind IN ('r', 'p') AND NOT (c.relrowsecurity AND c.relforcerowsecurity)
ORDER BY 1;
