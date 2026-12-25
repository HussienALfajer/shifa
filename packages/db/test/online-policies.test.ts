// A-11a-04 (ADR-0063): what the patient's role reaches, and the three lookups across clinics. The
// account is the wall inside a clinic, the clinic between clinics, and neither the clinic's staff
// role nor the platform's reaches an account.
import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  accountActiveBookings,
  appointment,
  appointmentType,
  bookingHold,
  chartLink,
  clinicsWithRequestsDue,
  onlineBooking,
  patient,
  patientAccount,
  patientClinics,
  patientConsent,
  patientPerson,
  patientSession,
  type Tx,
} from '../src/index.ts';
import {
  createTestTenants,
  fixtureId,
  insertBranch,
  insertMembership,
  ownerDb,
  syntheticPhones,
  testAuthDb,
  testDb,
  testPatientDb,
  testPlatformDb,
} from '../test-harness/index.ts';

const [A, B] = [fixtureId('online clinic A'), fixtureId('online clinic B')];
const [MINE, OTHER] = [fixtureId('online account mine'), fixtureId('online account other')];
const NOBODY = '00000000-0000-0000-0000-000000000000';
const [PHONE = '', OTHER_PHONE = '', DOCTOR = ''] = syntheticPhones(11404, 3);
const NOW = new Date('2026-12-25T08:00:00Z');
const at = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);
const id = (name: string) => fixtureId(`online ${name}`);

const inClinic = <T>(tenantId: string, fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId, userId: NOBODY }, fn);

async function clinic(tenantId: string): Promise<void> {
  await inClinic(tenantId, async (tx) => {
    await insertBranch(tx, { id: id(`branch ${tenantId}`), tenantId });
    await insertMembership(tx, { id: id(`doctor ${tenantId}`), tenantId, phone: DOCTOR });
    await tx.insert(appointmentType).values({
      id: id(`type ${tenantId}`),
      tenantId,
      name: 'استشارة',
      nameKey: 'استشاره',
      durationMinutes: 20,
      bufferMinutes: 0,
      colour: 'teal',
      createdBy: NOBODY,
      updatedBy: NOBODY,
    });
  });
}

let files = 0;
async function chart(tenantId: string, name: string): Promise<string> {
  files += 1;
  await inClinic(tenantId, (tx) =>
    tx.insert(patient).values({
      tenantId,
      id: id(name),
      fileNumber: files,
      givenName: 'سلمى',
      contactPhone: PHONE,
      sex: 'female',
      birthDate: '1990-01-01',
      createHash: 'a'.repeat(64),
      createdBy: NOBODY,
      updatedBy: NOBODY,
    }),
  );
  return id(name);
}

type Row = Partial<typeof appointment.$inferInsert>;
async function booked(
  tenantId: string,
  name: string,
  { account, hours, chartId, ...row }: Row & { account?: string; hours: number; chartId: string },
): Promise<string> {
  await inClinic(tenantId, async (tx) => {
    await tx.insert(appointment).values({
      tenantId,
      id: id(name),
      patientId: chartId,
      memberId: id(`doctor ${tenantId}`),
      branchId: id(`branch ${tenantId}`),
      typeId: id(`type ${tenantId}`),
      startsAt: at(hours),
      endsAt: at(hours + 0.3),
      bufferUntil: at(hours + 0.3),
      source: 'web',
      createHash: 'b'.repeat(64),
      createdBy: NOBODY,
      updatedBy: NOBODY,
      ...row,
    });
    if (account === undefined) return;
    await tx.insert(onlineBooking).values({
      tenantId,
      appointmentId: id(name),
      accountId: account,
      personId: id('person'),
      forSelf: true,
      shownFee: { kind: 'at_clinic' },
      privacyVersion: 1,
    });
  });
  return id(name);
}

const seen = (account: string, tenantId: string) =>
  testPatientDb()
    .withAccountIn(account, tenantId, (tx) =>
      tx.select({ id: appointment.id }).from(appointment).orderBy(appointment.startsAt),
    )
    .then((rows) => rows.map((r) => r.id));

beforeEach(async () => {
  await createTestTenants(A, B);
  await clinic(A);
  await clinic(B);
  await testAuthDb().withAuth((tx) =>
    tx.insert(patientAccount).values([
      { id: MINE, phoneE164: PHONE },
      { id: OTHER, phoneE164: OTHER_PHONE },
    ]),
  );
});

describe('the patient’s role inside a clinic', () => {
  it('reads what the account booked, its asked move and a linked chart’s, never another’s', async () => {
    const mine = await chart(A, 'chart mine');
    const linked = await chart(A, 'chart linked');
    const strange = await chart(A, 'chart strange');
    const first = await booked(A, 'first', { account: MINE, hours: 5, chartId: mine });
    const asked = await booked(A, 'asked', {
      hours: 6,
      chartId: mine,
      approval: 'waiting',
      decideBy: at(3),
      moveOfId: first,
    });
    const phoned = await booked(A, 'phoned', { hours: 7, chartId: linked, source: 'phone' });
    await booked(A, 'strange', { account: OTHER, hours: 8, chartId: strange });
    await booked(B, 'elsewhere', {
      account: MINE,
      hours: 5,
      chartId: await chart(B, 'chart elsewhere'),
    });
    expect(await seen(MINE, A)).toEqual([first, asked]);
    await inClinic(A, (tx) =>
      tx
        .insert(chartLink)
        .values({ tenantId: A, accountId: MINE, personId: id('person'), patientId: linked }),
    );
    expect(await seen(MINE, A)).toEqual([first, asked, phoned]);
    await inClinic(A, (tx) => tx.update(chartLink).set({ endedAt: NOW }));
    expect(await seen(MINE, A)).toEqual([first, asked]);
    expect(await seen(OTHER, B)).toEqual([]);
  });

  it('writes nothing there and reads no chart, name or note', async () => {
    const mine = await chart(A, 'chart');
    await booked(A, 'one', { account: MINE, hours: 5, chartId: mine });
    const refused = (query: ReturnType<typeof sql>) =>
      expect(
        testPatientDb().withAccountIn(MINE, A, (tx) => tx.execute(query)),
      ).rejects.toMatchObject({ code: '42501' });
    await refused(sql`update appointment set status = 'cancelled'`);
    await refused(sql`update online_booking set moves = 0`);
    await refused(sql`delete from chart_link`);
    await refused(sql`select note from appointment`);
    await refused(sql`select given_name from patient`);
    await refused(sql`select similar_id from online_chart`);
    await refused(sql`select display_name from membership`);
  });
});

describe('the account', () => {
  it('is read by its own patient alone', async () => {
    const add = (account: string, name: string) =>
      testPatientDb().withAccount(account, (tx) =>
        tx.insert(patientPerson).values({
          id: id(name),
          accountId: account,
          relation: 'self',
          givenName: 'سلمى',
          familyName: 'النجار',
          sex: 'female',
          birthDate: '1990-01-01',
        }),
      );
    await add(MINE, 'mine');
    await add(OTHER, 'other');
    const own = await testPatientDb().withAccount(MINE, async (tx) => ({
      persons: await tx.select({ id: patientPerson.id }).from(patientPerson),
      accounts: await tx.select({ id: patientAccount.id }).from(patientAccount),
    }));
    expect(own).toEqual({ persons: [{ id: id('mine') }], accounts: [{ id: MINE }] });
    await expect(
      testPatientDb().withAccount(MINE, (tx) =>
        tx.insert(patientConsent).values({ accountId: OTHER, version: 1, at: NOW }),
      ),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('is closed to the clinic’s role and the platform’s', async () => {
    for (const table of [patientAccount, patientPerson, patientConsent, patientSession]) {
      await expect(inClinic(A, (tx) => tx.select().from(table))).rejects.toMatchObject({
        code: '42501',
      });
      await expect(
        testPlatformDb().withPlatformAdmin({ actorId: NOBODY, event: 'clinic.listed' }, (tx) =>
          tx.select().from(table),
        ),
      ).rejects.toMatchObject({ code: '42501' });
    }
  });
});

describe('holds', () => {
  const [ONE, TWO] = ['a'.repeat(64), 'b'.repeat(64)];
  const hold = (tenantId: string, deviceHmac: string) =>
    inClinic(tenantId, (tx) =>
      tx.insert(bookingHold).values({
        deviceHmac,
        clinicId: tenantId,
        memberId: id('doctor'),
        branchId: id('branch'),
        typeId: id('type'),
        startsAt: at(5),
        busyUntil: at(5.5),
        day: '2026-12-25',
        heldAt: NOW,
        until: at(0.08),
      }),
    );

  it('are read by their device and by their clinic, and by nobody else', async () => {
    await hold(A, ONE);
    await hold(B, ONE);
    await hold(A, TWO);
    const count = (tx: Tx) => tx.select({ id: bookingHold.id }).from(bookingHold);
    expect(await testPatientDb().withDevice(ONE, count)).toHaveLength(2);
    expect(await testPatientDb().withDevice(TWO, count)).toHaveLength(1);
    expect(await testPatientDb().withAccount(MINE, count)).toHaveLength(0);
    expect(await inClinic(A, count)).toHaveLength(2);
    await testPatientDb().withDevice(ONE, (tx) => tx.update(bookingHold).set({ releasedAt: NOW }));
    const left = await inClinic(A, (tx) =>
      tx
        .select({ device: bookingHold.deviceHmac })
        .from(bookingHold)
        .where(sql`released_at is null`),
    );
    expect(left).toEqual([{ device: TWO }]);
    await expect(hold(A, 'not a hash')).rejects.toMatchObject({ code: '23514' });
  });
});

describe('the lookups across clinics', () => {
  it('name clinics by id and count bookings to come, to the role that needs them alone', async () => {
    const inA = await chart(A, 'chart a');
    const inB = await chart(B, 'chart b');
    await booked(A, 'to come', { account: MINE, hours: 5, chartId: inA });
    await booked(A, 'over', { account: MINE, hours: -5, chartId: inA });
    await booked(B, 'waiting', {
      account: MINE,
      hours: 9,
      chartId: inB,
      approval: 'waiting',
      decideBy: at(2),
    });
    const clinics = (account: string) => testPatientDb().withAccount(account, patientClinics);
    expect(await clinics(MINE)).toEqual([A, B].sort());
    expect(await clinics(OTHER)).toEqual([]);
    expect(await inClinic(A, (tx) => accountActiveBookings(tx, [MINE], NOW))).toBe(2);
    expect(await inClinic(A, (tx) => accountActiveBookings(tx, [OTHER], NOW))).toBe(0);
    // A number's earlier accounts count with the one it opens now.
    expect(await inClinic(A, (tx) => accountActiveBookings(tx, [OTHER, MINE], NOW))).toBe(2);
    expect(await clinicsWithRequestsDue(testDb(), at(1), 10)).toEqual([]);
    expect(await clinicsWithRequestsDue(testDb(), at(2), 10)).toEqual([B]);
    await expect(inClinic(A, patientClinics)).rejects.toMatchObject({ code: '42501' });
    await expect(
      testPatientDb().withAccount(MINE, (tx) => accountActiveBookings(tx, [OTHER], NOW)),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('are owned by a role that never logs in and reads by column', async () => {
    const { rows } = await ownerDb().execute<{ fn: string; owner: string; login: boolean }>(sql`
      select p.proname as fn, r.rolname as owner, r.rolcanlogin as login
        from pg_proc p join pg_roles r on r.oid = p.proowner
       where p.proname in ('patient_clinics', 'account_active_bookings', 'online_requests_due')
       order by 1`);
    expect(rows).toEqual(
      ['account_active_bookings', 'online_requests_due', 'patient_clinics'].map((fn) => ({
        fn,
        owner: 'shifa_link',
        login: false,
      })),
    );
    for (const column of ['note', 'patient_id', 'member_id']) {
      const { rows: held } = await ownerDb().execute<{ ok: boolean }>(
        sql`select has_column_privilege('shifa_link', 'appointment', ${column}, 'SELECT') as ok`,
      );
      expect(held).toEqual([{ ok: false }]);
    }
  });
});
