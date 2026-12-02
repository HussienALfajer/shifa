// A-05-07 (ADR-0043): the public QR read's lookup queue_ticket_lookup() is owned by the NOLOGIN
// role shifa_ticket, which reads queue_ticket_token alone (SELECT only) and cannot create
// objects; only shifa_app may run it, with a fixed search_path. It answers the four columns of
// the one row whose whole hash matches, across clinics, only outside a tenant context.
import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { lookupTicket, queueTicketToken, type Tx } from '../src/index.ts';
import { TICKET_FUNCTIONS } from '../src/schema/classification.ts';
import { createTestTenants, fixtureId, ownerDb, testDb } from '../test-harness/index.ts';
import { ISOLATION_APPOINTMENT } from './isolation/cases/appointments.ts';
import { prepareOccurrences, QUEUE } from './isolation/cases/queue.ts';

const sha = (v: string) => createHash('sha256').update(v).digest('hex');
const idOf = (h: string) =>
  `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
const TENANT_A = fixtureId('ticket privileges clinic A');
const TENANT_B = fixtureId('ticket privileges clinic B');
const USER = fixtureId('ticket privileges user');
const inTenant = <T>(tenantId: string, fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId, userId: USER }, fn);
const EXPIRES = new Date('2026-12-05T21:00:00Z');
const HASH_A = sha('ticket privileges A');
const HASH_B = sha('ticket privileges B');

describe('the ticket lookup role', () => {
  it('owns the lookup, which runs for shifa_app alone and returns four columns', async () => {
    const { rows } = await ownerDb().execute<{
      fn: string;
      owner: string;
      roles: string[];
      config: string[] | null;
      public: boolean;
      results: string[];
    }>(sql`
      select regexp_replace(p.oid::regprocedure::text, '^public[.]|[[:space:]]', '', 'g') as fn,
             p.proowner::regrole::text as owner,
             array(select r.rolname::text from pg_roles r
                    where r.rolname in ('shifa_app', 'shifa_auth', 'shifa_platform')
                      and has_function_privilege(r.oid, p.oid, 'EXECUTE')
                    order by 1) as roles,
             p.proconfig as config,
             exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x
                      where x.grantee = 0) as public,
             array(select n2 from unnest(p.proargnames, p.proargmodes) as a(n2, mode)
                    where a.mode = 't') as results
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.prosecdef and p.proname like 'queue_ticket_%'
       order by 1`);
    expect(rows.map((r) => r.fn)).toEqual(Object.keys(TICKET_FUNCTIONS).sort());
    for (const row of rows) {
      expect(row, row.fn).toMatchObject({
        owner: 'shifa_ticket',
        roles: ['shifa_app'],
        config: ['search_path=pg_catalog, public'],
        public: false,
        results: ['tenant_id', 'appointment_id', 'expires_at', 'origin'],
      });
    }
  });

  it('never logs in, bypasses nothing and only reads queue_ticket_token', async () => {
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
        from pg_roles r where r.rolname = 'shifa_ticket'`);
    expect(rows[0]).toEqual({
      login: false,
      bypass: false,
      superuser: false,
      tables: ['queue_ticket_token'],
      creates: false,
    });
    for (const priv of ['SELECT', 'UPDATE', 'DELETE', 'INSERT'] as const) {
      const { rows: held } = await ownerDb().execute<{ ok: boolean }>(
        sql`select has_table_privilege('shifa_ticket', 'public.queue_ticket_token', ${priv}) as ok`,
      );
      expect(held[0]?.ok, priv).toBe(priv === 'SELECT');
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
       where m.roleid = 'shifa_ticket'::regrole or m.member = 'shifa_ticket'::regrole
       order by 1`);
    expect(rows).toEqual([{ member: 'shifa_owner', inherits: false, sets: true }]);
  });
});

describe('queue_ticket_lookup()', () => {
  beforeAll(async () => {
    await createTestTenants(TENANT_A, TENANT_B);
    await prepareOccurrences({
      tenants: [TENANT_A, TENANT_B],
      inTenant: (tenantId, fn) => inTenant(tenantId, fn),
    });
    for (const [tenantId, hash] of [
      [TENANT_A, HASH_A],
      [TENANT_B, HASH_B],
    ] as const) {
      await inTenant(tenantId, (tx) =>
        tx.insert(queueTicketToken).values({
          id: idOf(hash),
          tenantId,
          appointmentId: ISOLATION_APPOINTMENT,
          queueId: QUEUE,
          tokenHash: hash,
          origin: tenantId === TENANT_A ? 'server' : 'provisional',
          expiresAt: EXPIRES,
        }),
      );
    }
  });

  it('finds each clinic’s row by its whole hash, across clinics', async () => {
    expect(await lookupTicket(testDb(), HASH_A)).toEqual({
      tenantId: TENANT_A,
      appointmentId: ISOLATION_APPOINTMENT,
      expiresAt: EXPIRES,
      origin: 'server',
    });
    expect(await lookupTicket(testDb(), HASH_B)).toMatchObject({
      tenantId: TENANT_B,
      origin: 'provisional',
    });
  });

  it('finds nothing for an unknown hash or one sharing only the first 128 bits', async () => {
    expect(await lookupTicket(testDb(), sha('unknown'))).toBeNull();
    const twin = `${HASH_A.slice(0, 32)}${'0'.repeat(32)}`;
    expect(await lookupTicket(testDb(), twin)).toBeNull();
  });

  it('finds nothing inside a clinic’s transaction, and nothing for a value that is not a hash', async () => {
    const inside = await inTenant(TENANT_B, (tx) =>
      tx.execute(sql`select * from queue_ticket_lookup(${HASH_A})`),
    );
    expect(inside.rows).toEqual([]);
    const garbled = await inTenant(TENANT_B, (tx) =>
      tx
        .execute(sql`select set_config('app.tenant_id', '', true)`)
        .then(() => tx.execute(sql`select * from queue_ticket_lookup('not a hash')`)),
    );
    expect(garbled.rows).toEqual([]);
  });
});
