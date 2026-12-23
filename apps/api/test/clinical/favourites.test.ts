// Spec A-07 criteria 12, 13, 28 and the merge (slice A-07-04; contract rows «منتقي التشخيص»): a
// doctor's own favourites (once each, a hundred at most, usable while the list is hidden), what
// they used lately, and the chart's problem list: seen by whoever sees the chart, resolved with a
// date, moved by a merge.
import { randomUUID } from 'node:crypto';
import { DIAGNOSES_2026_1 } from '@shifa/clinical-templates';
import { DIAGNOSIS_RULES } from '@shifa/contracts';
import { doctorDiagnosisFavourite, visitDiagnosis } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId, memberWith } from '../appointments/support.ts';
import { merged } from '../patients/merge-support.ts';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import { DAY, type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import {
  addOf,
  diagnosed,
  enableList,
  hideList,
  listed,
  problemOn,
  resolved,
  resolveOf,
  searched,
  searchOf,
  starOf,
  starred,
  starTextOf,
  started,
  startOf,
  typed,
  unstarOf,
} from './diagnoses-support.ts';
import { clinicalAudit, openOf, visited } from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let patientId: string;

beforeAll(async () => {
  w = await dayWorld(2026_12_82);
  doctor = await w.doctor();
  other = await w.doctor();
  patientId = await chartId(w.world, w.clinic);
  await enableList('diagnoses', '2026.1');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const db = () => superuserDb(workerDatabaseName());
const visitFor = async (chart: string, cookie = doctor.cookie) =>
  visited(
    await openOf(w, cookie, {
      patientId: chart,
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    }),
  ).id;
const start = async (cookie = doctor.cookie, chart = patientId) =>
  started(await startOf(w, cookie, chart));
const refusal = (res: Parameters<typeof errorOf>[0]) => [res.statusCode, errorOf(res).code];
const nameOf = (d: { list: { code: string } | null; text: string | null }) =>
  d.list?.code ?? d.text;

describe('favourites', () => {
  it('are the doctor’s own, once each, newest first', async () => {
    for (const code of ['E11.9', 'G43.9', 'E11.9']) {
      expect((await starOf(w, doctor.cookie, code)).statusCode).toBe(204);
    }
    const text = starred(await starTextOf(w, doctor.cookie, 'ألم أسفل الظهر'));
    expect(starred(await starTextOf(w, doctor.cookie, 'الم اسفل  الظهر')).id).toBe(text.id);
    const { favourites } = await start();
    expect(favourites.map(nameOf)).toEqual(['ألم أسفل الظهر', 'G43.9', 'E11.9']);
    expect((await start(other.cookie)).favourites).toEqual([]);
    const found = searched(await searchOf(w, doctor.cookie, { query: 'G43.9' })).items;
    expect(found.map((i) => i.favourite)).toEqual([true]);
    expect((await starOf(w, doctor.cookie, 'A99.9')).statusCode).toBe(404);
    expect((await starOf(w, doctor.cookie, 'xx')).statusCode).toBe(400);
  });

  it('come off by code or by id, and again without harm', async () => {
    const text = (await start()).favourites.find((f) => f.kind === 'free_text');
    // Another doctor's key takes nothing off this one's.
    expect((await unstarOf(w, other.cookie, text?.id ?? '')).statusCode).toBe(204);
    expect((await start()).favourites).toHaveLength(3);
    for (const key of [text?.id ?? '', 'G43.9', 'G43.9']) {
      expect((await unstarOf(w, doctor.cookie, key)).statusCode).toBe(204);
    }
    expect((await start()).favourites.map(nameOf)).toEqual(['E11.9']);
  });

  it('end at a hundred', async () => {
    const codes = DIAGNOSES_2026_1.items.slice(0, DIAGNOSIS_RULES.favouritesMax);
    await db()
      .insert(doctorDiagnosisFavourite)
      .values(
        codes.map(({ code }) => ({
          tenantId: w.clinic.clinicId,
          memberId: other.membershipId,
          kind: 'list' as const,
          code,
          listVersion: '2026.1',
        })),
      );
    expect(refusal(await starTextOf(w, other.cookie, 'نص'))).toEqual([409, 'favourite_limit']);
    // One kept already is no more.
    expect((await starOf(w, other.cookie, codes[0]?.code ?? '')).statusCode).toBe(204);
  });
});

describe('what the doctor used lately', () => {
  it('is each diagnosis once, newest first, ten at most, ninety days back, their own', async () => {
    const codes = DIAGNOSES_2026_1.items.slice(0, 11).map((i) => i.code);
    const first = await visitFor(patientId);
    for (const code of codes) diagnosed(await addOf(w, doctor.cookie, first, listed(code)));
    const second = await visitFor(patientId);
    diagnosed(await addOf(w, doctor.cookie, second, typed('نص حر')));
    diagnosed(await addOf(w, doctor.cookie, second, listed(codes[3] ?? '')));
    const recent = (await start()).recent.map(nameOf);
    // The clock of the tests stands still: the order within one moment is not told.
    expect(recent).toHaveLength(DIAGNOSIS_RULES.recentMax);
    expect(new Set(recent).size).toBe(recent.length);
    expect((await start(other.cookie)).recent).toEqual([]);

    const days = (n: number) => new Date(w.clock.now().getTime() - n * 86_400_000);
    await db()
      .update(visitDiagnosis)
      .set({ addedAt: days(91) })
      .where(eq(visitDiagnosis.visitId, first));
    await db()
      .update(visitDiagnosis)
      .set({ addedAt: days(89) })
      .where(eq(visitDiagnosis.text, 'نص حر'));
    expect((await start()).recent.map(nameOf)).toEqual([codes[3], 'نص حر']);
  });
});

describe('the problem list', () => {
  const tenantId = () => w.clinic.clinicId;
  let visitId: string;
  beforeAll(async () => {
    visitId = await visitFor(patientId);
  });
  const problem = (extra: Partial<Parameters<typeof problemOn>[0]> = {}) =>
    problemOn({ tenantId: tenantId(), patientId, fromVisitId: visitId, ...extra });

  it('shows the active ones, newest first, and is resolved on a date with a note', async () => {
    const old = await problem({ since: '2025-03-01' });
    const id = await problem({
      kind: 'free_text',
      code: null,
      listVersion: null,
      text: 'ألم مزمن',
      since: '2026-12-02',
    });
    expect((await start(other.cookie)).problems).toMatchObject([
      { id, since: '2026-12-02', fromVisitId: visitId, resolved: null, version: 1 },
      { id: old, diagnosis: { list: { code: 'E11.9' }, certainty: 'confirmed' } },
    ]);
    const on = (day: string, expectVersion = 1) =>
      resolveOf(w, other.cookie, id, { expectVersion, on: day, note: 'تحسّن' });
    const reason = async (day: string) => errorOf(await on(day)).details?.map((d) => d.reason);
    expect(await reason('2099-01-01')).toEqual(['future_date']);
    expect(await reason('2026-12-01')).toEqual(['before_since']);
    expect(refusal(await on(DAY, 2))).toEqual([409, 'stale']);
    const done = resolved(await on(DAY));
    expect(done).toMatchObject({ id, version: 2, resolved: { on: DAY, note: 'تحسّن' } });
    expect(done.resolved?.byName).not.toBeNull();
    expect(refusal(await on(DAY, 2))).toEqual([409, 'stale']);
    expect((await start()).problems.map((p) => p.id)).toEqual([old]);
    const [row] = (await clinicalAudit(tenantId(), 'clinical.problem_resolved')).slice(-1);
    expect(row).toMatchObject({ actorId: other.userId, targetId: id });
    expect(row?.data).toEqual({ patientId, version: 2 });
  });

  it('is closed to who may not see the chart or write notes', async () => {
    const id = await problem();
    const body = { expectVersion: 1, on: DAY };
    for (const cookie of [w.owner, w.desk.cookie, (await w.member('assistant')).cookie]) {
      expect((await resolveOf(w, cookie, id, body)).statusCode).toBe(403);
    }
    expect((await resolveOf(w, doctor.cookie, randomUUID(), body)).statusCode).toBe(404);
    await setMyPatientsOnly(w.world, w.clinic, true);
    expect((await resolveOf(w, other.cookie, id, body)).statusCode).toBe(404);
    expect((await startOf(w, other.cookie, patientId)).statusCode).toBe(404);
    await setMyPatientsOnly(w.world, w.clinic, false);
  });

  it('is closed to a doctor whose reading of notes was switched off', async () => {
    const id = await problem();
    const { cookie } = await memberWith(w.world, w.clinic, 'doctor', [
      { key: 'clinical.notes.view', granted: false },
    ]);
    expect(refusal(await startOf(w, cookie, patientId))).toEqual([403, 'forbidden']);
    const body = { expectVersion: 1, on: DAY };
    expect(refusal(await resolveOf(w, cookie, id, body))).toEqual([403, 'forbidden']);
  });

  it('goes to the kept chart of a merge, resolved ones too', async () => {
    const left = await chartId(w.world, w.clinic);
    const keep = await chartId(w.world, w.clinic);
    const from = await visitFor(left);
    const id = await problem({ patientId: left, fromVisitId: from });
    await merged(w.world, w.owner, keep, left);
    const { problems } = await start(doctor.cookie, keep);
    expect(problems.map((p) => [p.id, p.version])).toEqual([[id, 2]]);
    // A screen still on the merged chart sees them too.
    expect((await start(doctor.cookie, left)).problems).toEqual(problems);
    expect((await clinicalAudit(tenantId(), 'clinical.chart_viewed')).at(-1)?.targetId).toBe(keep);
    const moved = await clinicalAudit(tenantId(), 'clinical.problem_moved');
    expect(moved.map((r) => [r.targetId, r.data])).toEqual([
      [id, { patientId: keep, fromPatientId: left }],
    ]);
    expect(refusal(await resolveOf(w, doctor.cookie, id, { expectVersion: 1, on: DAY }))).toEqual([
      409,
      'stale',
    ]);
    resolved(await resolveOf(w, doctor.cookie, id, { expectVersion: 2, on: DAY }));
  });
});

describe('while the list is hidden (gap 9)', () => {
  it('favourites and recent ones stay, with the codes to add them by', async () => {
    await hideList('diagnoses', '2026.1');
    const { list, favourites, recent } = await start();
    expect(list.state).toBe('hidden');
    expect(favourites[0]?.list).toMatchObject({ code: 'E11.9', listVersion: '2026.1' });
    expect(recent.length).toBeGreaterThan(0);
    const visitId = await visitFor(patientId);
    diagnosed(await addOf(w, doctor.cookie, visitId, listed('E11.9')));
    expect((await starOf(w, doctor.cookie, 'I10')).statusCode).toBe(204);
  });
});
