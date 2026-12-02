// A-05-05 (ADR-0015, ADR-0043): the realtime relay's SECURITY DEFINER functions are owned by the
// NOLOGIN role shifa_realtime, which reaches realtime_outbox alone (SELECT, UPDATE, DELETE, never
// INSERT) and cannot create objects; only shifa_app may run them, with a fixed search_path.
import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { RELAY_FUNCTIONS } from '../src/schema/classification.ts';
import { ownerDb } from '../test-harness/index.ts';

describe('the realtime relay role', () => {
  it('owns the relay functions, which run for shifa_app alone', async () => {
    const { rows } = await ownerDb().execute<{
      fn: string;
      owner: string;
      roles: string[];
      config: string[] | null;
      public: boolean;
    }>(sql`
      select regexp_replace(p.oid::regprocedure::text, '^public[.]|[[:space:]]', '', 'g') as fn,
             p.proowner::regrole::text as owner,
             array(select r.rolname::text from pg_roles r
                    where r.rolname in ('shifa_app', 'shifa_auth', 'shifa_platform')
                      and has_function_privilege(r.oid, p.oid, 'EXECUTE')
                    order by 1) as roles,
             p.proconfig as config,
             exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x
                      where x.grantee = 0) as public
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prosecdef and p.proname like 'realtime_outbox_%'
       order by 1`);
    expect(rows.map((r) => r.fn)).toEqual(Object.keys(RELAY_FUNCTIONS).sort());
    for (const row of rows) {
      expect(row, row.fn).toMatchObject({
        owner: 'shifa_realtime',
        roles: ['shifa_app'],
        config: ['search_path=pg_catalog, public'],
        public: false,
      });
    }
  });

  it('never logs in, bypasses nothing and reaches realtime_outbox alone', async () => {
    const { rows } = await ownerDb().execute<{
      login: boolean;
      bypass: boolean;
      superuser: boolean;
      tables: string[];
      creates: boolean;
    }>(sql`
      select r.rolcanlogin as login, r.rolbypassrls as bypass, r.rolsuper as superuser,
             array(select c.relname::text from pg_class c join pg_namespace n
                     on n.oid = c.relnamespace
                    where n.nspname = 'public' and c.relkind = 'r'
                      and (has_table_privilege(r.oid, c.oid, 'SELECT')
                        or has_table_privilege(r.oid, c.oid, 'INSERT')
                        or has_table_privilege(r.oid, c.oid, 'UPDATE')
                        or has_table_privilege(r.oid, c.oid, 'DELETE'))
                    order by 1) as tables,
             has_schema_privilege(r.oid, 'public', 'CREATE') as creates
        from pg_roles r where r.rolname = 'shifa_realtime'`);
    expect(rows[0]).toEqual({
      login: false,
      bypass: false,
      superuser: false,
      tables: ['realtime_outbox'],
      creates: false,
    });
    for (const priv of ['SELECT', 'UPDATE', 'DELETE', 'INSERT'] as const) {
      const { rows: held } = await ownerDb().execute<{ ok: boolean }>(
        sql`select has_table_privilege('shifa_realtime', 'public.realtime_outbox', ${priv}) as ok`,
      );
      expect(held[0]?.ok, priv).toBe(priv !== 'INSERT');
    }
  });

  it('is no member of another role; only shifa_owner may SET ROLE to it, without inheriting', async () => {
    const { rows } = await ownerDb().execute<{
      member: string;
      inherits: boolean;
      sets: boolean;
    }>(sql`
      select m.member::regrole::text as member, m.inherit_option as inherits,
             m.set_option as sets
        from pg_auth_members m
       where m.roleid = 'shifa_realtime'::regrole or m.member = 'shifa_realtime'::regrole
       order by 1`);
    expect(rows).toEqual([{ member: 'shifa_owner', inherits: false, sets: true }]);
  });
});
