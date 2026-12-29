// B-01-06 (spec B-01b criteria 4, 11 to 13; decisions 1, 2): what the database keeps about a mouth on
// paper and in the app, whoever writes. One release for a chart; its words only from a signed visit
// of that chart; a merge moves it after its visits and nothing else does; a `dental_chart` document
// is never shown; and a photo names real teeth alone.
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  attachment,
  clinicalDocument,
  patient,
  patientRelease,
  patientReleaseVersion,
  storedFile,
  type Tx,
  visit,
  visitSection,
} from '../src/index.ts';
import { createTestTenants, fixtureId, testDb } from '../test-harness/index.ts';
import { FILE, fileRow } from './isolation/cases/files.ts';
import { parentsOf } from './isolation/cases/parents.ts';
import { chartId, secondChart } from './isolation/cases/patients.ts';
import { DOCUMENT } from './isolation/cases/prescriptions.ts';
import {
  MOUTH_RELEASE,
  mouthRow,
  prepareDocument,
  releaseRow,
} from './isolation/cases/releases.ts';
import { VISIT } from './isolation/cases/visit.ts';

const TENANT = fixtureId('mouth release tenant');
const OTHER = fixtureId('mouth release other tenant');
const ACTOR = fixtureId('mouth release actor');
const AT = new Date('2026-12-28T09:00:00Z');
const [KEPT, SECOND] = [chartId(0), chartId(1)];
const inClinic = <T>(fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId: TENANT, userId: ACTOR }, fn);
async function refusal(fn: (tx: Tx) => Promise<unknown>): Promise<string | undefined> {
  try {
    await inClinic(fn);
  } catch (err) {
    const { code, cause } = err as { code?: string; cause?: { code?: string } };
    return cause?.code ?? code;
  }
  return undefined;
}

const sign = () =>
  inClinic((tx) =>
    tx.update(visit).set({ state: 'signed', signedAt: AT, signedBy: ACTOR, version: 2 }),
  );
type Row = typeof patientRelease.$inferInsert;
const release = (more: Partial<Row> = {}) =>
  refusal((tx) => tx.insert(patientRelease).values({ ...mouthRow(TENANT), ...more } as Row));
const change = (set: Partial<Row>) =>
  refusal((tx) => tx.update(patientRelease).set(set).where(eq(patientRelease.id, MOUTH_RELEASE)));
const MOUTH = { visitId: VISIT, mouth: { teeth: [] }, sent: [] };
const keep = (more: Partial<typeof patientReleaseVersion.$inferInsert> = {}) =>
  refusal((tx) =>
    tx.insert(patientReleaseVersion).values({
      ...{ tenantId: TENANT, releaseId: MOUTH_RELEASE, version: 1, state: 'shown' },
      ...{ how: 'by_doctor', at: AT, by: ACTOR, ...MOUTH, ...more },
    }),
  );
/** The chart the visit is on. */
const chartOfVisit = async () => {
  const [row] = await inClinic((tx) => tx.select({ id: visit.patientId }).from(visit));
  return row?.id;
};

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await prepareDocument({
    tenants: [TENANT, OTHER],
    inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
  });
  await inClinic((tx) => tx.insert(patient).values(secondChart(TENANT)));
});

describe('the release of a mouth', () => {
  it('is one for each chart, and names nothing else', async () => {
    expect(await release()).toBeUndefined();
    const another = { id: fixtureId('another mouth') };
    expect(await release(another)).toBe('23505');
    expect(await release({ ...another, patientId: null })).toBe('23514');
    expect(await release({ ...another, patientId: SECOND, visitId: VISIT })).toBe('23514');
    expect(await release({ ...another, patientId: SECOND, how: 'by_itself' })).toBe('23514');
    expect(await release({ ...another, patientId: SECOND })).toBeUndefined();
  });

  it('holds a mouth only of a signed visit of its own chart, all of it or none', async () => {
    expect(await chartOfVisit()).toBe(KEPT);
    await release();
    expect(await keep()).toBe('23514');
    await sign();
    expect(await keep({ sent: null })).toBe('23514');
    expect(await keep({ found: 'أ', todo: '', followUp: '' })).toBe('23514');
    expect(await keep({ state: 'withdrawn' })).toBe('23514');
    expect(await keep({ mouth: { words: 'ن'.repeat(200_000) } })).toBe('23514');
    expect(await keep()).toBeUndefined();
    const elsewhere = fixtureId('a mouth of another chart');
    expect(await release({ id: elsewhere, patientId: SECOND })).toBeUndefined();
    expect(await keep({ releaseId: elsewhere })).toBe('23514');
  });

  it('moves to another chart only after the visit it was sent from, and alone', async () => {
    await sign();
    await release();
    await keep();
    expect(await change({ patientId: SECOND })).toBe('42501');
    await inClinic((tx) =>
      tx.update(visit).set({ patientId: SECOND, fromPatientId: KEPT, version: 3 }),
    );
    expect(await change({ patientId: SECOND, version: 2 })).toBe('42501');
    expect(await change({ patientId: SECOND, state: 'withdrawn' })).toBe('42501');
    expect(await change({ patientId: null })).toBe('42501');
    expect(await change({ patientId: SECOND })).toBeUndefined();
    expect(await change({ version: 2, state: 'withdrawn' })).toBeUndefined();
  });
});

it('a printed mouth is never shown as a document', async () => {
  const paper = fixtureId('a printed mouth');
  await inClinic(async (tx) => {
    const [row] = await tx.select().from(clinicalDocument).where(eq(clinicalDocument.id, DOCUMENT));
    if (!row) throw new Error('no document');
    await tx
      .insert(clinicalDocument)
      .values({ ...row, id: paper, kind: 'dental_chart', visitId: null });
  });
  const shown = { ...releaseRow(TENANT), documentId: paper };
  expect(await refusal((tx) => tx.insert(patientRelease).values(shown))).toBe('23514');
});

it('a photo names real teeth, and a section’s records are a list', async () => {
  await inClinic(async (tx) => {
    await tx.insert(storedFile).values(fileRow(TENANT));
    await tx.insert(attachment).values({
      ...{ tenantId: TENANT, patientId: KEPT, fileId: FILE, type: 'photo' },
      ...{ paperDate: '2026-12-20', afterSigning: false, uploadedAt: AT },
      ...{ uploaderMemberId: parentsOf(TENANT).membership, updatedAt: AT, updatedBy: ACTOR },
    });
  });
  const tag = (teeth: number[]) => refusal((tx) => tx.update(attachment).set({ teeth }));
  expect(await inClinic((tx) => tx.select({ teeth: attachment.teeth }).from(attachment))).toEqual([
    { teeth: [] },
  ]);
  expect(await tag([11, 85])).toBeUndefined();
  for (const wrong of [19, 56, 0, 91]) expect(await tag([11, wrong])).toBe('23514');
  const section = (dentalRecords: unknown) =>
    refusal((tx) =>
      tx.insert(visitSection).values({
        ...{ tenantId: TENANT, visitId: VISIT, linkId: 'exam', text: 'نص', version: 1 },
        ...{ savedAt: AT, savedBy: ACTOR, dentalRecords: dentalRecords as never },
      }),
    );
  expect(await section({ recordId: 'x' })).toBe('23514');
  expect(await section([{ recordId: fixtureId('a record'), version: 1 }])).toBeUndefined();
});
