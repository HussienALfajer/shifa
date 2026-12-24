// A-12-04: the two reads across clinics of what is made in the background. They are owned by the
// NOLOGIN role shifa_export, give ids and integers only, and see a clinic only by what is due.
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clinicExport,
  clinicsWithFilesDue,
  exportsAhead,
  reportFile,
  type Tx,
} from '../src/index.ts';
import { createTestTenants, fixtureId, ownerDb, testDb } from '../test-harness/index.ts';

const A = fixtureId('export clinic A');
const B = fixtureId('export clinic B');
const C = fixtureId('export clinic C');
const PERSON = fixtureId('export person');
const AT = new Date('2026-12-24T09:00:00Z');
const minutes = (n: number) => new Date(AT.getTime() + n * 60_000);

const inTenant = <T>(tenantId: string, fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId, userId: PERSON }, fn);

type Line = Partial<typeof clinicExport.$inferInsert>;
async function line(tenantId: string, name: string, values: Line = {}): Promise<string> {
  const id = fixtureId(`export ${name}`);
  await inTenant(tenantId, (tx) =>
    tx.insert(clinicExport).values({
      tenantId,
      id,
      commandId: id,
      startedBy: PERSON,
      startedAt: AT,
      withFiles: false,
      clinical: false,
      state: 'waiting',
      runId: id,
      queuedAt: AT,
      leaseUntil: minutes(1),
      ...values,
    }),
  );
  return id;
}

beforeEach(async () => {
  await createTestTenants(A, B, C);
});

describe('made_files_due()', () => {
  it('names the clinics with something to go on with or to delete, and nothing inside a clinic', async () => {
    expect(await clinicsWithFilesDue(testDb(), AT, 10)).toEqual([]);
    await line(A, 'lost', { state: 'running' });
    await line(B, 'over', {
      state: 'ready',
      leaseUntil: null,
      readyAt: AT,
      expiresAt: minutes(5),
    });
    await inTenant(C, (tx) =>
      tx.insert(reportFile).values({
        tenantId: C,
        reportKey: 'expenses',
        format: 'xlsx',
        filters: {},
        maker: {},
        rows: 1,
        commandId: fixtureId('due report'),
        nextAttemptAt: minutes(3),
        createdBy: PERSON,
        createdAt: AT,
      }),
    );
    const sorted = (...ids: string[]) => [...ids].sort();
    expect(await clinicsWithFilesDue(testDb(), minutes(0), 10)).toEqual([]);
    expect(await clinicsWithFilesDue(testDb(), minutes(2), 10)).toEqual([A]);
    expect(await clinicsWithFilesDue(testDb(), minutes(4), 10)).toEqual(sorted(A, C));
    expect(await clinicsWithFilesDue(testDb(), minutes(6), 10)).toEqual(sorted(A, B, C));
    expect(await clinicsWithFilesDue(testDb(), minutes(6), 1)).toHaveLength(1);
    const inside = await inTenant(A, (tx) =>
      tx.execute(sql`select * from made_files_due(now() + interval '1 year', 10)`),
    );
    expect(inside.rows).toEqual([]);
  });

  it('names a clinic whose parts could not be deleted yet', async () => {
    await line(A, 'failed', {
      state: 'failed',
      leaseUntil: null,
      endedAt: AT,
      purgeOwed: true,
    });
    await line(B, 'gone', { state: 'deleted', leaseUntil: null, endedAt: AT });
    expect(await clinicsWithFilesDue(testDb(), AT, 10)).toEqual([A]);
  });
});

describe('clinic_exports_ahead()', () => {
  it('counts who runs or came first in any clinic, and nobody whose process is gone', async () => {
    const first = await line(A, 'first', { queuedAt: minutes(-2) });
    const second = await line(B, 'second', { queuedAt: minutes(-1) });
    const ahead = (tenantId: string, id: string, queued: number, now = 0) =>
      inTenant(tenantId, (tx) =>
        exportsAhead(tx, { id, queuedAt: minutes(queued), now: minutes(now) }),
      );
    expect(await ahead(A, first, -2)).toBe(0);
    expect(await ahead(B, second, -1)).toBe(1);
    await inTenant(B, (tx) => tx.update(clinicExport).set({ state: 'running' }));
    expect(await ahead(A, first, -2)).toBe(1);
    expect(await ahead(A, first, -2, 2)).toBe(0);
  });
});

it('one export at a time in a clinic', async () => {
  await line(A, 'one');
  await expect(line(A, 'two', { state: 'running' })).rejects.toMatchObject({
    code: '23505',
    constraint: 'clinic_export_tenant_id_live_key',
  });
  await line(B, 'three');
});

it('both functions belong to shifa_export, which never logs in and reads by column', async () => {
  const { rows } = await ownerDb().execute(sql`
    select p.proname as fn, p.proowner::regrole::text as owner, r.rolcanlogin as login,
           r.rolbypassrls as bypass, p.proconfig as config,
           has_schema_privilege('shifa_export', 'public', 'CREATE') as creates,
           array(select x.rolname::text from pg_roles x
                  where x.rolname in ('public', 'shifa_app', 'shifa_auth', 'shifa_platform')
                    and has_function_privilege(x.oid, p.oid, 'EXECUTE')) as runs
      from pg_proc p join pg_roles r on r.oid = p.proowner
     where p.proname in ('made_files_due', 'clinic_exports_ahead')
     order by 1`);
  const same = {
    owner: 'shifa_export',
    login: false,
    bypass: false,
    config: ['search_path=pg_catalog, public'],
    creates: false,
    runs: ['shifa_app'],
  };
  expect(rows).toEqual([
    { fn: 'clinic_exports_ahead', ...same },
    { fn: 'made_files_due', ...same },
  ]);
  const reach = await ownerDb().execute<{ g: string }>(sql`
    select c.relname || '.' || a.attname as g
      from pg_attribute a join pg_class c on c.oid = a.attrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
       and has_column_privilege('shifa_export', a.attrelid, a.attnum, 'SELECT')
     order by 1`);
  expect(reach.rows.map((r) => r.g)).toEqual([
    'clinic_export.expires_at',
    'clinic_export.id',
    'clinic_export.lease_until',
    'clinic_export.purge_owed',
    'clinic_export.queued_at',
    'clinic_export.state',
    'clinic_export.tenant_id',
    'report_file.created_at',
    'report_file.expires_at',
    'report_file.next_attempt_at',
    'report_file.state',
    'report_file.tenant_id',
  ]);
});
