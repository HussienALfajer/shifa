// A-09-02: what each role reaches of the messaging tables beyond the isolation suite. The health
// check's list is owned by the NOLOGIN role shifa_gateway and gives ids only; the super admin reads a
// clinic's state in the messaging actions alone and never its number; a clinic cannot lift its own
// stop; a changed phone is unverified again; only a verified person reads an expired invitation.
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clinicOptInCount,
  dueWhatsAppSessions,
  inTenantContext,
  type PlatformEvent,
  type PlatformTx,
  type Tx,
  tenantOverride,
  whatsappOptIn,
  whatsappSession,
} from '../src/index.ts';
import {
  createTestTenants,
  fixtureId,
  insertMembership,
  insertUser,
  ownerDb,
  superuserDb,
  syntheticPhones,
  testAuthDb,
  testDb,
  testPlatformDb,
  workerDatabaseName,
} from '../test-harness/index.ts';

const A = fixtureId('messaging clinic A');
const B = fixtureId('messaging clinic B');
const ADMIN = fixtureId('messaging super admin');
const PERSON = fixtureId('messaging person');
const [NUMBER = '', OLD_NUMBER = '', P1 = '', P2 = '', P3 = '', PHONE = '', NEXT = ''] =
  syntheticPhones(9101, 7);
const AT = new Date('2026-12-24T09:00:00Z');

const inTenant = <T>(tenantId: string, fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId, userId: PERSON }, fn);
const asAdmin = <T>(event: PlatformEvent, fn: (tx: PlatformTx) => Promise<T>) =>
  testPlatformDb().withPlatformAdmin({ actorId: ADMIN, event }, fn);

async function sqlState(fn: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await fn();
    return undefined;
  } catch (err) {
    const cause = (err as { cause?: { code?: string } }).cause;
    return cause?.code ?? (err as { code?: string }).code;
  }
}

beforeEach(async () => {
  await createTestTenants(A, B);
  for (const tenantId of [A, B]) {
    await inTenant(tenantId, (tx) =>
      tx.insert(whatsappSession).values({
        tenantId,
        numberE164: NUMBER,
        status: 'linked',
        linkedAt: AT,
        checkedAt: tenantId === A ? AT : null,
      }),
    );
  }
});

describe('whatsapp_sessions_due()', () => {
  it('names the due clinics, never-checked first, and nothing inside a clinic', async () => {
    const later = new Date(AT.getTime() + 1);
    expect(await dueWhatsAppSessions(testDb(), later, 10)).toEqual([B, A]);
    expect(await dueWhatsAppSessions(testDb(), AT, 10)).toEqual([B]);
    expect(await dueWhatsAppSessions(testDb(), later, 1)).toEqual([B]);
    const inside = await inTenant(A, (tx) =>
      tx.execute(sql`select * from whatsapp_sessions_due(now(), 10)`),
    );
    expect(inside.rows).toEqual([]);
  });

  it('leaves out an unlinked clinic unless the gateway still has to forget it', async () => {
    const later = new Date(AT.getTime() + 1);
    const unlink = (tenantId: string, removalOwed: boolean) =>
      inTenant(tenantId, (tx) =>
        tx.update(whatsappSession).set({ status: 'not_linked', removalOwed }),
      );
    await unlink(A, true);
    await unlink(B, false);
    expect(await dueWhatsAppSessions(testDb(), later, 10)).toEqual([A]);
  });

  it('is owned by shifa_gateway, which never logs in and reads few columns', async () => {
    const { rows } = await ownerDb().execute(sql`
      select p.proowner::regrole::text as owner, r.rolcanlogin as login, r.rolbypassrls as bypass,
             p.proconfig as config,
             array(select c.relname || '.' || a.attname from pg_attribute a
                     join pg_class c on c.oid = a.attrelid
                     join pg_namespace n on n.oid = c.relnamespace
                    where n.nspname = 'public' and c.relkind = 'r' and a.attnum > 0
                      and not a.attisdropped
                      and has_column_privilege('shifa_gateway', a.attrelid, a.attnum,
                                               'SELECT, INSERT, UPDATE')
                    order by 1) as columns,
             array(select c.relname::text from pg_class c
                     join pg_namespace n on n.oid = c.relnamespace
                    where n.nspname = 'public' and c.relkind = 'r'
                      and has_table_privilege('shifa_gateway', c.oid,
                                              'SELECT, INSERT, UPDATE, DELETE')) as tables,
             has_schema_privilege('shifa_gateway', 'public', 'CREATE') as creates,
             array(select g.rolname::text from pg_roles g
                    where g.rolname in ('shifa_app', 'shifa_auth', 'shifa_platform')
                      and has_function_privilege(g.oid, p.oid, 'EXECUTE')) as runs,
             array(select m.member::regrole::text || ' ' || m.inherit_option from pg_auth_members m
                    where m.roleid = r.oid) as members
        from pg_proc p join pg_roles r on r.oid = p.proowner
       where r.rolname = 'shifa_gateway'
       order by p.proname`);
    const gateway = {
      owner: 'shifa_gateway',
      login: false,
      bypass: false,
      config: ['search_path=pg_catalog, public'],
      columns: [
        'installment.due_date',
        'installment.retired_at',
        'installment.tenant_id',
        'message.due_at',
        'message.ends_at',
        'message.state',
        'message.tenant_id',
        'message.updated_at',
        'message_task.closes_at',
        'message_task.noticed_at',
        'message_task.state',
        'message_task.tenant_id',
        'notice.at',
        'notice.tenant_id',
        'tenant.id',
        'whatsapp_session.checked_at',
        'whatsapp_session.removal_owed',
        'whatsapp_session.status',
        'whatsapp_session.tenant_id',
      ],
      tables: [],
      creates: false,
      runs: ['shifa_app'],
      members: ['shifa_owner false'],
    };
    // installments_due_clinics, message_tasks_due, messages_due, messages_waiting_count,
    // whatsapp_sessions_due
    const platform = { ...gateway, runs: ['shifa_platform'] };
    expect(rows).toEqual([gateway, gateway, gateway, platform, gateway]);
  });
});

describe('the super admin', () => {
  it('reads states across clinics in the messaging actions only, never a number', async () => {
    const states = (tx: Tx) =>
      tx.execute<{ tenant_id: string }>(sql`select tenant_id, status from whatsapp_session`);
    expect((await asAdmin('platform.messaging_viewed', states)).rows).toHaveLength(2);
    expect((await asAdmin('clinic.listed', states)).rows).toEqual([]);
    expect(
      await sqlState(() =>
        asAdmin('platform.messaging_viewed', (tx) =>
          tx.execute(sql`select number_e164 from whatsapp_session`),
        ),
      ),
    ).toBe('42501');
  });

  it('sees whether a clinic’s plan has messaging, in the messaging actions and inside it', async () => {
    await superuserDb(workerDatabaseName()).insert(tenantOverride).values({
      tenantId: A,
      key: 'messaging.whatsapp',
      value: false,
      reason: 'سبب تجريبي للاختبار',
      setBy: ADMIN,
    });
    const values = (event: PlatformEvent, tenantId: string) =>
      asAdmin(event, (tx) =>
        inTenantContext(tx, tenantId, (sp) =>
          sp.select({ value: tenantOverride.value }).from(tenantOverride),
        ),
      );
    expect(await values('platform.messaging_viewed', A)).toEqual([{ value: false }]);
    expect(await values('clinic.messaging_viewed', A)).toEqual([{ value: false }]);
    expect(await values('platform.messaging_viewed', B)).toEqual([]);
    expect(await values('clinic.listed', A)).toEqual([]);
  });

  it('counts opt-ins of the linked number, inside a messaging action', async () => {
    const row = (phoneE164: string, numberE164: string, state: 'on' | 'stopped') => ({
      tenantId: A,
      numberE164,
      phoneE164,
      state,
      stateAt: AT,
      firstAt: AT,
      lastInboundAt: AT,
    });
    await inTenant(A, (tx) =>
      tx
        .insert(whatsappOptIn)
        .values([row(P1, NUMBER, 'on'), row(P2, NUMBER, 'stopped'), row(P3, OLD_NUMBER, 'on')]),
    );
    expect(await asAdmin('clinic.messaging_viewed', (tx) => clinicOptInCount(tx, A))).toBe(1);
    expect(await asAdmin('clinic.messaging_viewed', (tx) => clinicOptInCount(tx, B))).toBe(0);
    expect(await sqlState(() => asAdmin('clinic.listed', (tx) => clinicOptInCount(tx, A)))).toBe(
      '42501',
    );
  });

  it('stops a clinic in its own action; the clinic cannot lift it', async () => {
    const stop = (tx: Tx) =>
      tx.execute(sql`insert into messaging_stop (tenant_id, stopped, reason, command_id)
                     values (${A}, true, 'سبب تجريبي', ${fixtureId('stop command')})`);
    expect(await sqlState(() => asAdmin('clinic.messaging_viewed', stop))).toBe('42501');
    await asAdmin('clinic.messaging_stopped', stop);
    const own = await inTenant(A, (tx) =>
      tx.execute<{ stopped: boolean }>(sql`select stopped from messaging_stop`),
    );
    expect(own.rows).toEqual([{ stopped: true }]);
    for (const write of [
      sql`update messaging_stop set stopped = false`,
      sql`delete from messaging_stop`,
    ]) {
      expect(await sqlState(() => inTenant(A, (tx) => tx.execute(write)))).toBe('42501');
    }
    // Stopping cannot be done under the name of allowing, nor the other way round.
    expect(
      await sqlState(() =>
        asAdmin('clinic.messaging_stopped', (tx) =>
          tx.execute(sql`update messaging_stop set stopped = false where tenant_id = ${A}`),
        ),
      ),
    ).toBe('42501');
  });
});

describe('the platform’s number', () => {
  it('is one row; a clinic reads the stop alone and writes nothing', async () => {
    const stopAll = (tx: Tx) =>
      tx.execute(sql`insert into platform_whatsapp (stopped_all, stop_reason)
                     values (true, 'سبب تجريبي')`);
    expect(await sqlState(() => asAdmin('platform.messaging_viewed', stopAll))).toBe('42501');
    await asAdmin('platform.messaging_stopped', stopAll);
    expect(await sqlState(() => asAdmin('platform.messaging_stopped', stopAll))).toBe('23505');
    const read = await inTenant(A, (tx) =>
      tx.execute(sql`select stopped_all, stop_reason from platform_whatsapp`),
    );
    expect(read.rows).toHaveLength(1);
    for (const refused of [
      sql`select number_e164 from platform_whatsapp`,
      sql`update platform_whatsapp set stopped_all = false`,
      sql`select 1 from phone_proof`,
      sql`select 1 from phone_claim`,
      sql`select 1 from platform_inbound`,
    ]) {
      expect(await sqlState(() => inTenant(A, (tx) => tx.execute(refused)))).toBe('42501');
    }
  });

  it('the auth path cannot lift the stop of all sending', async () => {
    expect(
      await sqlState(() =>
        testAuthDb().withAuth((tx) =>
          tx.execute(sql`update platform_whatsapp set stopped_all = false`),
        ),
      ),
    ).toBe('42501');
  });
});

describe('a verified phone', () => {
  const verify = sql`update "user" set phone_number_verified = true, phone_verified_at = now()
                      where id = ${PERSON}`;
  const state = () =>
    testAuthDb().withAuth(async (tx) => {
      const { rows } = await tx.execute<{ verified: boolean; at: string | null }>(
        sql`select phone_number_verified as verified, phone_verified_at as at from "user"
             where id = ${PERSON}`,
      );
      return rows[0];
    });

  beforeEach(async () => {
    await testAuthDb().withAuth((tx) => insertUser(tx, { id: PERSON, phone: PHONE }));
  });

  it('is unverified again when the phone changes, and the two columns agree', async () => {
    await testAuthDb().withAuth((tx) => tx.execute(verify));
    expect(await state()).toMatchObject({ verified: true });
    await testAuthDb().withAuth((tx) =>
      tx.execute(sql`update "user" set phone_number = ${NEXT} where id = ${PERSON}`),
    );
    expect(await state()).toEqual({ verified: false, at: null });
    expect(
      await sqlState(() =>
        testAuthDb().withAuth((tx) =>
          tx.execute(sql`update "user" set phone_number_verified = true where id = ${PERSON}`),
        ),
      ),
    ).toBe('23514');
  });

  it('reads its own expired invitation; an unverified one does not', async () => {
    const member = fixtureId('messaging invited member');
    await inTenant(A, async (tx) => {
      await insertMembership(tx, { id: member, tenantId: A, phone: PHONE });
      await tx.execute(sql`insert into setup_link
          (tenant_id, membership_id, purpose, token_hash, expires_at, invited_phone)
        values (${A}, ${member}, 'invitation', ${'cd'.repeat(32)}, now() - interval '1 hour',
                ${PHONE})`);
    });
    const seen = () =>
      testAuthDb().withUser(PERSON, async (tx) =>
        (await tx.execute<{ id: string }>(sql`select id from membership`)).rows.map((r) => r.id),
      );
    expect(await seen()).toEqual([]);
    await testAuthDb().withAuth((tx) => tx.execute(verify));
    expect(await seen()).toEqual([member]);
  });
});
