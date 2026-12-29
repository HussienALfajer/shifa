// Spec B-01a criteria 1, 7, Permissions, «The clinic loses pack.dental» (OD-330, OD-331, OD-332;
// slice B-01-02): who reads the mouth and who writes on it. A dentist in their own draft; an
// assistant the owner switched on, without words, wrong records or signing; nobody else, and nobody
// without the clinic's entitlement; what was recorded is always read, one audit row each time.
import { randomUUID } from 'node:crypto';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { memberWith } from '../appointments/support.ts';
import { readPage, setMyPatientsOnly, supportTabOn } from '../patients/reads-support.ts';
import { markVerified } from '../public-page/support.ts';
import { type DayWorld, dayWorld, type Member, post } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { signedNow, signOf } from './signing-support.ts';
import { visited, visitOf } from './support.ts';
import {
  add,
  ask,
  chartAssistant,
  dentalAudit,
  dentalPack,
  dentist,
  draftOf,
  eventRows,
  mouth,
  mouthOf,
  note,
  refusedAs,
  writeOf,
  written,
  wrote,
} from './teeth-support.ts';

let w: DayWorld;
let doctor: Member;
let helper: { cookie: string; membershipId: string };
let patientId: string;
let visitId: string;
const caries = add('caries', 46, 0, { surfaces: ['O'] });

beforeAll(async () => {
  w = await dayWorld(2027_01_02);
  w.cookies.add(w.world.admin.cookie);
  doctor = await dentist(w);
  helper = await chartAssistant(w);
  await dentalPack(w, true);
  ({ patientId, visitId } = await draftOf(w, doctor));
  await wrote(w, doctor.cookie, visitId, caries.sent);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const refusal = (res: LightMyRequestResponse) => [res.statusCode, errorOf(res).code];
const views = () => dentalAudit(w.clinic.clinicId, 'dental.chart_viewed');
const tryAdd = (cookie: string, visit = visitId) =>
  writeOf(w, cookie, visit, [add('crown', 11, 0).sent]);

describe('the assistant (OD-331)', () => {
  it('records in the dentist’s draft under their own name, the visit stays the dentist’s', async () => {
    const mine = await draftOf(w, doctor);
    const crown = add('crown', 16, 0, { status: 'planned' });
    const result = await wrote(w, helper.cookie, mine.visitId, crown.sent);
    expect(result.mouth.records[0]?.allowed).toEqual(['change', 'remove', 'mark_done']);
    const body = mouth(await mouthOf(w, helper.cookie, mine.patientId, mine.visitId));
    expect(body.writing).toMatchObject({ visitId: mine.visitId, by: 'assistant' });
    const [row] = await eventRows(mine.visitId);
    const dentists = mouth(await mouthOf(w, doctor.cookie, patientId)).records[0];
    expect(body.records[0]?.recordedByName).not.toBeNull();
    expect(row?.writtenBy).not.toBe(doctor.userId);
    expect(dentists?.recordedByName).not.toBeNull();
    const [audit] = (await dentalAudit(w.clinic.clinicId, 'dental.chart_written')).filter(
      (r) => r.targetId === mine.visitId,
    );
    expect(audit).toMatchObject({ actorId: row?.writtenBy, data: { by: 'assistant' } });
    const { version } = visited(await visitOf(w, helper.cookie, mine.visitId));
    expect(refusal(await signOf(w, helper.cookie, mine.visitId, version))).toEqual([
      403,
      'forbidden',
    ]);
  });

  it('writes no note, no diagnosis and no wrong record, nor takes one back', async () => {
    const first = await draftOf(w, doctor);
    const crown = add('crown', 16, 0);
    await wrote(w, doctor.cookie, first.visitId, crown.sent);
    await signedNow(w, doctor.cookie, first.visitId);
    const now = await draftOf(w, doctor, first.patientId);
    const said = note(11, 0, 'للمراقبة');
    await wrote(w, doctor.cookie, now.visitId, said.sent);
    const diagnosis = { tooth: 12, diagnosisKind: 'gum', text: 'انحسار' };
    for (const sent of [
      note(12, 0, 'نص').sent,
      ask('diagnosis', randomUUID(), 12, 0, diagnosis),
      ask('mark_wrong', crown.recordId, 16, 1, { wrongReason: 'خطأ' }),
      ask('undo', said.recordId, 11, 1),
      ask('remove', said.recordId, 11, 1),
    ]) {
      expect(await refusedAs(w, helper.cookie, now.visitId, sent)).toEqual(['forbidden', null]);
    }
    const body = mouth(await mouthOf(w, helper.cookie, first.patientId, now.visitId));
    expect([...body.records, ...body.notes].flatMap((r) => r.allowed)).toEqual([]);
  });

  it('without the switch, or without reading notes, records nothing', async () => {
    const plain = await w.member('assistant');
    expect(refusal(await tryAdd(plain.cookie))).toEqual([403, 'forbidden']);
    const body = mouth(await mouthOf(w, plain.cookie, patientId, visitId));
    expect([body.writing, body.records[0]?.allowed]).toEqual([null, []]);
    const blind = await chartAssistant(w, [{ key: 'clinical.notes.view', granted: false }]);
    expect(refusal(await tryAdd(blind.cookie))).toEqual([403, 'forbidden']);
    expect(refusal(await mouthOf(w, blind.cookie, patientId))).toEqual([403, 'forbidden']);
  });
});

describe('who does not record', () => {
  it('another dentist, the owner, the desk and accounting: 403', async () => {
    const other = await dentist(w);
    for (const cookie of [other.cookie, w.owner, w.desk.cookie]) {
      expect(refusal(await tryAdd(cookie))).toEqual([403, 'forbidden']);
    }
    const accountant = await w.member('accountant');
    for (const cookie of [w.desk.cookie, accountant.cookie]) {
      expect(refusal(await mouthOf(w, cookie, patientId))).toEqual([403, 'forbidden']);
    }
    expect(mouth(await mouthOf(w, other.cookie, patientId, visitId)).writing).toBeNull();
    const switched = await memberWith(w.world, w.clinic, 'doctor', [
      { key: 'dental.chart.assist', granted: true },
    ]);
    await wrote(w, switched.cookie, visitId, add('watch', 41, 0).sent);
  });

  it('a doctor whose word as a dentist the platform has not given, or took back (criterion 1)', async () => {
    const plain = await w.doctor();
    const mine = await draftOf(w, plain, patientId);
    expect(refusal(await tryAdd(plain.cookie, mine.visitId))).toEqual([403, 'forbidden']);
    // The mouth is read all the same (OD-332), and no assistant writes in that visit.
    const body = mouth(await mouthOf(w, plain.cookie, patientId, mine.visitId));
    expect([body.writing, body.records.length > 0]).toEqual([null, true]);
    expect(refusal(await tryAdd(helper.cookie, mine.visitId))).toEqual([403, 'forbidden']);
    await markVerified(w, plain, { specialty: 'orthopedics' });
    expect(refusal(await tryAdd(plain.cookie, mine.visitId))).toEqual([403, 'forbidden']);
    await markVerified(w, plain, { standing: 'stopped' });
    expect(refusal(await tryAdd(plain.cookie, mine.visitId))).toEqual([403, 'forbidden']);
    await markVerified(w, plain);
    await wrote(w, plain.cookie, mine.visitId, add('watch', 42, 0).sent);
  });

  it('«مرضاي فقط», another clinic and an unknown visit: 404, which reveals nothing', async () => {
    const other = await dentist(w);
    await setMyPatientsOnly(w.world, w.clinic, true);
    try {
      expect(refusal(await tryAdd(other.cookie))).toEqual([404, 'not_found']);
      expect(refusal(await mouthOf(w, other.cookie, patientId))).toEqual([404, 'not_found']);
    } finally {
      await setMyPatientsOnly(w.world, w.clinic, false);
    }
    const elsewhere = await w.world.clinic();
    const { tab } = await supportTabOn(w.world, elsewhere);
    expect(refusal(await mouthOf(w, tab, patientId))).toEqual([404, 'not_found']);
    expect(refusal(await tryAdd(doctor.cookie, randomUUID()))).toEqual([404, 'not_found']);
  });

  it('a support session reads, audited with its grant, and writes nothing', async () => {
    const { grantId, tab } = await supportTabOn(w.world, w.clinic);
    const body = mouth(await mouthOf(w, tab, patientId, visitId));
    expect([body.writing, body.records.flatMap((r) => r.allowed)]).toEqual([null, []]);
    expect((await views()).at(-1)).toMatchObject({ targetId: patientId, data: { grantId } });
    expect(refusal(await tryAdd(tab))).toEqual([403, 'support_read_only']);
  });
});

describe('the clinic without `pack.dental` (OD-330)', () => {
  it('reads what was recorded, offers and writes nothing', async () => {
    await dentalPack(w, false);
    try {
      for (const cookie of [doctor.cookie, helper.cookie]) {
        expect(refusal(await tryAdd(cookie))).toEqual([403, 'feature_unavailable']);
        const body = mouth(await mouthOf(w, cookie, patientId, visitId));
        expect(body.records.some((r) => r.id === caries.recordId)).toBe(true);
        expect([body.writing, body.records.flatMap((r) => r.allowed)]).toEqual([null, []]);
      }
    } finally {
      await dentalPack(w, true);
    }
  });
});

describe('reading (criterion 28 of A-07)', () => {
  it('writes one row each, seen in the chart’s own log; a write that shows others’ records too', async () => {
    const before = (await views()).length;
    mouth(await mouthOf(w, doctor.cookie, patientId));
    mouth(await mouthOf(w, doctor.cookie, patientId, visitId));
    const facts = { branchId: w.clinic.branchId, roles: ['doctor'] };
    expect((await views()).slice(before).map((r) => [r.targetId, r.data])).toEqual([
      [patientId, facts],
      [patientId, { ...facts, visitId }],
    ]);
    const log = await readPage(w.world, w.owner, patientId);
    expect(log.reads.length).toBeGreaterThanOrEqual(2);
    // Of its own records only: no row. A refusal that shows what another visit wrote: one.
    const other = await dentist(w);
    const mine = await draftOf(w, other, patientId);
    const now = (await views()).length;
    await wrote(w, other.cookie, mine.visitId, add('caries', 31, 0, { surfaces: ['M'] }).sent);
    expect(await views()).toHaveLength(now);
    const stale = written(await writeOf(w, other.cookie, mine.visitId, [add('crown', 46, 0).sent]));
    expect(stale.mouth.records.map((r) => r.id)).toEqual([caries.recordId]);
    expect((await views()).slice(now).map((r) => r.data)).toEqual([
      { ...facts, visitId: mine.visitId },
    ]);
  });

  it('another chart’s visit gives no right in this one', async () => {
    const elsewhere = await draftOf(w, doctor);
    const body = mouth(await mouthOf(w, doctor.cookie, patientId, elsewhere.visitId));
    expect(body.writing).toBeNull();
    expect((await post(w.world.app, `/clinical/visits/${visitId}/teeth`, {}, '')).statusCode).toBe(
      401,
    );
  });
});
