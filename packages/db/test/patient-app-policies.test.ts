// A-11b-04 (ADR-0063): the patient app's walls in the database. A paper is seen only through a link of
// the account whose file is open; an account's own rows by it alone; codes, claims and proofs by the
// auth path alone; and the two lookups across clinics give ids only.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  chartLink,
  chartsOnMyPhone,
  clinicalDocument,
  clinicsOfAccount,
  clinicsWithAppNews,
  patient,
  patientAccount,
  patientConsentCode,
  patientDevice,
  patientFavourite,
  patientHealth,
  patientIdentityClaim,
  patientInbox,
  patientPerson,
  patientRelease,
  patientSession,
  patientTry,
  publishedDoctor,
  type Tx,
} from '../src/index.ts';
import {
  createTestTenants,
  fixtureId,
  ownerDb,
  syntheticPhones,
  testAuthDb,
  testDb,
  testPatientDb,
  testPlatformDb,
} from '../test-harness/index.ts';
import { chartId, secondChart } from './isolation/cases/patients.ts';
import { MOUTH_RELEASE, mouthRow, prepareRelease, RELEASE } from './isolation/cases/releases.ts';

const [A, B] = [fixtureId('app clinic A'), fixtureId('app clinic B')];
const [MINE, OTHER] = [fixtureId('app account mine'), fixtureId('app account other')];
const NOBODY = '00000000-0000-0000-0000-000000000000';
const [PHONE = '', OTHER_PHONE = ''] = syntheticPhones(11504, 2);
const NOW = new Date();
const id = (name: string) => fixtureId(`patient app ${name}`);
const inClinic = <T>(tenantId: string, fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId, userId: NOBODY }, fn);
const refused = (work: Promise<unknown>) => expect(work).rejects.toMatchObject({ code: '42501' });

beforeEach(async () => {
  await createTestTenants(A, B);
  await prepareRelease({ tenants: [A, B], inTenant: inClinic });
  await testAuthDb().withAuth((tx) =>
    tx.insert(patientAccount).values([
      { id: MINE, phoneE164: PHONE },
      { id: OTHER, phoneE164: OTHER_PHONE },
    ]),
  );
});

describe('a released paper', () => {
  const papers = (account: string, tenantId: string) =>
    testPatientDb().withAccountIn(account, tenantId, (tx) =>
      tx.select({ id: patientRelease.id, state: patientRelease.state }).from(patientRelease),
    );
  async function chartOfPaper(tenantId: string): Promise<string> {
    const [row] = await inClinic(tenantId, (tx) =>
      tx.select({ id: clinicalDocument.patientId }).from(clinicalDocument),
    );
    if (!row) throw new Error('no document');
    return row.id;
  }

  it('is seen through a link of the account whose file is open, until it closes or ends', async () => {
    const patientId = await chartOfPaper(A);
    await inClinic(A, (tx) =>
      tx.insert(chartLink).values({ tenantId: A, accountId: MINE, personId: id('p'), patientId }),
    );
    expect(await papers(MINE, A)).toEqual([]);
    await inClinic(A, (tx) => tx.update(chartLink).set({ access: 'file', why: 'holder' }));
    expect(await papers(MINE, A)).toEqual([{ id: RELEASE, state: 'shown' }]);
    expect(await papers(OTHER, A)).toEqual([]);
    expect(await papers(MINE, B)).toEqual([]);
    await inClinic(A, (tx) => tx.update(chartLink).set({ access: 'appointments' }));
    expect(await papers(MINE, A)).toEqual([]);
    await inClinic(A, (tx) => tx.update(chartLink).set({ access: 'file', endedAt: NOW }));
    expect(await papers(MINE, A)).toEqual([]);
  });

  it('and so is a mouth, which is the chart’s own; not another chart’s', async () => {
    await inClinic(A, async (tx) => {
      await tx.insert(patient).values(secondChart(A));
      await tx.insert(patientRelease).values(mouthRow(A));
      await tx.insert(chartLink).values({
        ...{ tenantId: A, accountId: MINE, personId: id('p'), patientId: chartId(0) },
        ...{ access: 'file', why: 'holder' },
      });
      await tx.insert(chartLink).values({
        ...{ tenantId: A, accountId: OTHER, personId: id('q'), patientId: chartId(1) },
        ...{ access: 'file', why: 'holder' },
      });
    });
    const mouths = async (account: string) =>
      (await papers(account, A)).filter((p) => p.id === MOUTH_RELEASE);
    expect(await mouths(MINE)).toHaveLength(1);
    expect(await mouths(OTHER)).toEqual([]);
    await inClinic(A, (tx) =>
      tx.update(chartLink).set({ access: 'appointments' }).where(eq(chartLink.accountId, MINE)),
    );
    expect(await mouths(MINE)).toEqual([]);
  });

  it('is a wall of ids: no kind, words, doctor or note, and nothing is written', async () => {
    const run = (query: ReturnType<typeof sql>) =>
      refused(testPatientDb().withAccountIn(MINE, A, (tx) => tx.execute(query)));
    await run(sql`select kind from clinical_document`);
    await run(sql`select found from patient_release_version`);
    await run(sql`select mouth from patient_release_version`);
    await run(sql`select teeth from attachment`);
    await run(sql`select by from patient_release`);
    await run(sql`select doctor_member_id from visit`);
    await run(sql`select file_id from attachment`);
    await run(sql`update patient_release set state = 'hidden'`);
    await run(sql`insert into release_opening (tenant_id) values (${A})`);
    await run(sql`select 1 from chart_link_attempt`);
    await run(sql`select 1 from health_sharing`);
  });

  it('needs a reason for every open file', async () => {
    const patientId = await chartOfPaper(A);
    const link = { tenantId: A, accountId: MINE, personId: id('p'), patientId };
    const add = (more: Partial<typeof chartLink.$inferInsert>) =>
      inClinic(A, (tx) => tx.insert(chartLink).values({ ...link, ...more }));
    const broken = { code: '23514' };
    await expect(add({ access: 'file' })).rejects.toMatchObject(broken);
    await expect(add({ access: 'file', why: 'consent' })).rejects.toMatchObject(broken);
    await expect(add({ access: 'file', why: 'child', fileClosedAt: NOW })).rejects.toMatchObject(
      broken,
    );
    await expect(add({ consentAt: NOW, consentWay: 'in_person' })).rejects.toMatchObject(broken);
    await expect(add({ endReason: 'by_mistake' })).rejects.toMatchObject(broken);
  });
});

describe('the account’s own rows', () => {
  const own = <T>(account: string, fn: (tx: Tx) => Promise<T>) =>
    testPatientDb().withAccount(account, fn);
  async function filled(accountId: string, name: string): Promise<void> {
    const personId = id(name);
    await testAuthDb().withAuth(async (tx) => {
      await tx.insert(patientSession).values({
        id: id(`session ${name}`),
        accountId,
        tokenHash: (name === 'mine' ? 'a' : 'b').repeat(64),
        client: 'app',
        expiresAt: new Date(NOW.getTime() + 1e6),
      });
      await tx.insert(patientDevice).values({ id: id(`session ${name}`), accountId });
    });
    await own(accountId, async (tx) => {
      await tx.insert(patientPerson).values({
        id: personId,
        accountId,
        relation: 'self',
        givenName: 'سلمى',
        familyName: 'النجار',
        sex: 'female',
        birthDate: '1990-01-01',
      });
      await tx.insert(patientHealth).values({
        personId,
        accountId,
        allergies: { says: 'none' },
        commandId: id('command'),
      });
      await tx
        .insert(patientInbox)
        .values({ accountId, sourceId: id('source'), event: 'booked', at: NOW });
      await tx.insert(patientFavourite).values({
        accountId,
        clinicId: A,
        memberId: id('doctor'),
        doctorName: 'د. ليلى',
        clinicName: 'عيادة',
      });
      await tx.insert(patientTry).values({ accountId, kind: 'check_in', at: NOW });
      await tx.insert(patientConsentCode).values({
        accountId,
        codeHmac: (name === 'mine' ? 'c' : 'd').repeat(64),
        commandId: id('command'),
        createdAt: NOW,
        expiresAt: new Date(NOW.getTime() + 600_000),
      });
    });
  }
  const OWN = [
    patientDevice,
    patientHealth,
    patientInbox,
    patientFavourite,
    patientTry,
    patientConsentCode,
  ];

  it('are read by their patient alone, and go with the account', async () => {
    await filled(MINE, 'mine');
    await filled(OTHER, 'other');
    for (const table of OWN) {
      const rows = await own(MINE, (tx) => tx.select({ of: table.accountId }).from(table));
      expect(rows).toEqual([{ of: MINE }]);
      await refused(inClinic(A, (tx) => tx.select().from(table)));
      await refused(
        testPlatformDb().withPlatformAdmin({ actorId: NOBODY, event: 'clinic.listed' }, (tx) =>
          tx.select().from(table),
        ),
      );
    }
    await testAuthDb().withAuth((tx) =>
      tx.delete(patientAccount).where(eq(patientAccount.id, MINE)),
    );
    for (const table of [...OWN, patientPerson]) {
      for (const [account, left] of [
        [MINE, 0],
        [OTHER, 1],
      ] as const) {
        expect(await own(account, (tx) => tx.select().from(table))).toHaveLength(left);
      }
    }
    const sessions = await testAuthDb().withAuth((tx) =>
      tx.select({ of: patientSession.accountId }).from(patientSession),
    );
    expect(sessions).toEqual([{ of: OTHER }]);
  });

  it('are never written for another account, and claims never by a patient', async () => {
    await refused(
      own(MINE, (tx) =>
        tx.insert(patientTry).values({ accountId: OTHER, kind: 'check_in', at: NOW }),
      ),
    );
    await refused(own(MINE, (tx) => tx.select().from(patientIdentityClaim)));
    await refused(own(MINE, (tx) => tx.execute(sql`update patient_account set phone_e164 = null`)));
    await refused(
      own(MINE, (tx) => tx.execute(sql`update patient_consent_code set used_at = now()`)),
    );
    const changed = await own(MINE, (tx) =>
      tx.update(patientAccount).set({ lastNear: 5 }).returning({ id: patientAccount.id }),
    );
    expect(changed).toEqual([{ id: MINE }]);
  });
});

describe('across clinics', () => {
  it('the charts on a proven number name their clinics by id, for the account alone', async () => {
    const clinics = (account: string) => testPatientDb().withAccount(account, chartsOnMyPhone);
    expect(await clinics(MINE)).toEqual([]);
    await inClinic(B, (tx) =>
      tx
        .update(patient)
        .set({ secondPhone: PHONE })
        .where(eq(patient.id, chartId(0))),
    );
    expect(await clinics(MINE)).toEqual([B]);
    expect(await clinics(OTHER)).toEqual([]);
    await refused(inClinic(A, chartsOnMyPhone));
    await refused(
      testPatientDb().withAccount(MINE, (tx) => tx.execute(sql`select app_clinics_due(now(), 5)`)),
    );
    expect(await clinicsWithAppNews(testDb(), NOW, 5)).toEqual([]);
    for (const column of ['given_name', 'birth_date', 'id']) {
      const { rows } = await ownerDb().execute<{ ok: boolean }>(
        sql`select has_column_privilege('shifa_link', 'patient', ${column}, 'SELECT') as ok`,
      );
      expect(rows).toEqual([{ ok: false }]);
    }
  });

  it('the clinics an account left are found for its erasing, by the auth path alone', async () => {
    const clinics = (account: string) =>
      testAuthDb().withAuth((tx) => clinicsOfAccount(tx, account));
    expect(await clinics(MINE)).toEqual([]);
    await inClinic(B, (tx) =>
      tx.insert(chartLink).values({
        ...{ tenantId: B, accountId: MINE, personId: id('p'), patientId: chartId(0) },
        endedAt: NOW,
      }),
    );
    expect(await clinics(MINE)).toEqual([B]);
    expect(await clinics(OTHER)).toEqual([]);
    await refused(inClinic(B, (tx) => clinicsOfAccount(tx, MINE)));
    await refused(testPatientDb().withAccount(MINE, (tx) => clinicsOfAccount(tx, MINE)));
  });

  it('a clinic writes its own doctors in the search and reads all', async () => {
    const row = (clinicId: string) => ({
      clinicId,
      memberId: id('doctor'),
      nameKey: 'ليلي',
      clinicKey: 'عياده',
      specialty: 'general' as const,
      cityIds: [],
      areaIds: [],
      content: {},
      refreshedAt: NOW,
    });
    await inClinic(A, (tx) => tx.insert(publishedDoctor).values(row(A)));
    await refused(inClinic(A, (tx) => tx.insert(publishedDoctor).values(row(B))));
    expect(await inClinic(B, (tx) => tx.select().from(publishedDoctor))).toHaveLength(1);
    const gone = await inClinic(B, (tx) =>
      tx.delete(publishedDoctor).returning({ id: publishedDoctor.id }),
    );
    expect(gone).toEqual([]);
  });
});
