// Spec B-01b criteria 11 to 13, 18 (OD-334; slice B-01-06): the mouth reaches a patient only when a
// dentist sends it from their own signed visit, as it was looked at; one copy for the chart, replaced
// and taken back one version at a time; what is recorded later is told to the dentist alone.
import { randomUUID } from 'node:crypto';
import { membership } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { merged } from '../patients/merge-support.ts';
import { setMyPatientsOnly } from '../patients/reads-support.ts';
import { archive, registered } from '../patients/support.ts';
import { markVerified } from '../public-page/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { refused } from './prescriptions-support.ts';
import { APP_SINCE } from './releases-support.ts';
import { signedNow } from './signing-support.ts';
import { clinicalAudit } from './support.ts';
import {
  copyOf,
  copyRaw,
  mouthRelease,
  mouthVersions,
  sendTeethRaw,
  sentTeeth,
  signedMouth,
  teethOf,
  withdrawTeethRaw,
} from './teeth-papers-support.ts';
import {
  add,
  ask,
  at,
  chartAssistant,
  dentalAudit,
  dentalPack,
  dentist,
  draftOf,
  note,
  wrote,
} from './teeth-support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2028_04_01, { patientAppSince: APP_SINCE });
  doctor = await dentist(w);
  other = await dentist(w);
  await dentalPack(w, true);
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const code = (res: Parameters<typeof refused>[0]) => {
  const { status, code: name } = refused(res);
  return [status, name];
};
const caries = (tooth = 46) => add('caries', tooth, 0, { surfaces: ['O'] });
const teethIn = (copy: { teeth: { tooth: number; words: string }[] }) =>
  copy.teeth.filter((t) => t.words !== '').map((t) => t.tooth);

describe('looking at the copy', () => {
  it('is the whole mouth in the patient’s words, keeps nothing and is written down', async () => {
    const visit = await signedMouth(w, doctor, [caries().sent, add('crown', 21).sent]);
    const seen = (await dentalAudit(w.clinic.clinicId, 'dental.chart_viewed')).length;
    const { copy, versions } = await copyOf(w, doctor.cookie, visit.visitId);
    expect(copy.teeth).toHaveLength(32);
    expect(teethIn(copy)).toEqual([21, 46]);
    expect(copy.teeth.find((t) => t.tooth === 21)?.has).toEqual(['مغطى بتاج']);
    expect(versions).toEqual(at([21, 1], [46, 1]));
    expect(await mouthRelease(visit.patientId)).toBeUndefined();
    expect(await dentalAudit(w.clinic.clinicId, 'dental.chart_viewed')).toHaveLength(seen + 1);
  });

  it('speaks to the parent of a child', async () => {
    const chart = await registered(w.world, w.owner, { birthDate: '2021-03-01', sex: 'female' });
    const visit = await signedMouth(w, doctor, [caries(75).sent], chart.id);
    const { copy } = await copyOf(w, doctor.cookie, visit.visitId);
    expect(copy.to).toBe('daughter');
    expect(copy.teeth.find((t) => t.tooth === 75)?.place).toContain('ابنتك');
  });

  it('holds what signed visits wrote: another’s open draft is neither in it nor in its versions', async () => {
    const visit = await signedMouth(w, doctor, [caries().sent]);
    const open = await draftOf(w, other, visit.patientId);
    await wrote(w, other.cookie, open.visitId, add('crown', 11).sent, note(46, 1, 'خاص').sent);
    const { copy, versions } = await copyOf(w, doctor.cookie, visit.visitId);
    expect(teethIn(copy)).toEqual([46]);
    expect(versions).toEqual(at([46, 1]));
    const { release } = await sentTeeth(w, doctor.cookie, visit.visitId);
    expect(release.version).toBe(1);
    expect((await teethOf(w, doctor.cookie, visit.visitId))?.changes).toEqual([]);
    // Signed, it is new to the patient.
    await signedNow(w, other.cookie, open.visitId);
    expect((await teethOf(w, doctor.cookie, visit.visitId))?.changes).toEqual([
      { tooth: 11, beside: false, area: null, item: 'crown', planned: false, how: 'new' },
    ]);
  });
});

describe('sending', () => {
  it('waits for the account, keeps the copy and what it was made of, and is audited by ids', async () => {
    const { visitId, patientId } = await signedMouth(w, doctor, [caries().sent]);
    expect(await teethOf(w, doctor.cookie, visitId)).toMatchObject({
      release: { state: 'hidden', version: 0, allowed: ['show'] },
      changes: [],
    });
    const { copy, release } = await sentTeeth(w, doctor.cookie, visitId);
    expect(release).toMatchObject({ state: 'waiting_account', how: 'by_doctor', version: 1 });
    expect(release.allowed.toSorted()).toEqual(['edit', 'hide']);
    const [kept, ...more] = await mouthVersions(patientId);
    expect(more).toEqual([]);
    expect(kept).toMatchObject({ state: 'shown', visitId, mouth: copy });
    expect(kept?.sent).toHaveLength(1);
    const rows = await clinicalAudit(w.clinic.clinicId, 'clinical.release_changed');
    const mine = rows.filter((r) => JSON.stringify(r.data).includes(patientId));
    expect(mine).toHaveLength(1);
    expect(mine[0]?.data).toMatchObject({ subject: 'teeth', state: 'shown', version: 1 });
    // The tooth as a value of its own: any id may hold its two digits.
    expect(JSON.stringify(mine[0]?.data)).not.toMatch(/caries|\b46\b|نخر/);
  });

  it('is of the mouth that was looked at: recorded since, 409; two who send at once, one does', async () => {
    const { visitId, patientId } = await signedMouth(w, doctor, [caries().sent]);
    const { versions } = await copyOf(w, doctor.cookie, visitId);
    await signedMouth(w, other, [add('watch', 46, 1).sent], patientId);
    expect(code(await sendTeethRaw(w, doctor.cookie, visitId, 0, versions))).toEqual([
      409,
      'stale',
    ]);
    expect(await mouthRelease(patientId)).toBeUndefined();
    const again = (await copyOf(w, doctor.cookie, visitId)).versions;
    const both = await Promise.all([
      sendTeethRaw(w, doctor.cookie, visitId, 0, again),
      sendTeethRaw(w, doctor.cookie, visitId, 0, again),
    ]);
    expect(both.map((r) => r.statusCode).toSorted()).toEqual([200, 409]);
  });

  it('once for its command; the same copy of the same day is no new version', async () => {
    const { visitId, patientId } = await signedMouth(w, doctor, [caries().sent]);
    const { versions } = await copyOf(w, doctor.cookie, visitId);
    const id = randomUUID();
    const send = (v: number, commandId: ReturnType<typeof randomUUID>) =>
      sendTeethRaw(w, doctor.cookie, visitId, v, versions, commandId);
    expect((await send(0, id)).json()).toMatchObject({ version: 1 });
    expect((await send(0, id)).json()).toMatchObject({ version: 1 });
    expect(code(await send(1, id))).toEqual([409, 'command_id_taken']);
    expect((await send(1, randomUUID())).json()).toMatchObject({ version: 1 });
    expect(await mouthVersions(patientId)).toHaveLength(1);
    expect(code(await send(0, randomUUID()))).toEqual([409, 'stale']);
  });

  it('from a later visit takes the place of the copy the patient has, by any dentist', async () => {
    const lesion = caries();
    const first = await signedMouth(w, doctor, [lesion.sent, add('crown', 21).sent]);
    await sentTeeth(w, doctor.cookie, first.visitId);
    const next = await signedMouth(
      w,
      other,
      [
        ask('mark_wrong', lesion.recordId, 46, 1, { wrongReason: 'سن آخر' }),
        add('caries', 36, 0, { surfaces: ['O'] }).sent,
      ],
      first.patientId,
    );
    // Told to whoever reads either visit; the reason is not.
    for (const [m, id] of [
      [doctor, first.visitId],
      [other, next.visitId],
    ] as const) {
      const teeth = await teethOf(w, m.cookie, id);
      expect(teeth?.changes.map((c) => [c.tooth, c.item, c.how])).toEqual([
        [46, 'caries', 'wrong'],
        [36, 'caries', 'new'],
      ]);
      expect(JSON.stringify(teeth)).not.toContain('سن آخر');
    }
    const { copy, release } = await sentTeeth(w, other.cookie, next.visitId, 1);
    expect(teethIn(copy)).toEqual([21, 36]);
    expect(release.version).toBe(2);
    expect((await mouthVersions(first.patientId)).map((v) => v.visitId)).toEqual([
      first.visitId,
      next.visitId,
    ]);
    expect((await teethOf(w, doctor.cookie, first.visitId))?.changes).toEqual([]);
  });

  it('an emptied mouth corrects one that was sent, and is nothing to send before', async () => {
    const empty = await signedMouth(w, doctor, []);
    expect(await teethOf(w, doctor.cookie, empty.visitId)).toBeNull();
    expect((await copyRaw(w, doctor.cookie, empty.visitId)).statusCode).toBe(404);
    const crown = add('crown', 21);
    const first = await signedMouth(w, doctor, [crown.sent]);
    await sentTeeth(w, doctor.cookie, first.visitId);
    const wrong = ask('mark_wrong', crown.recordId, 21, 1, { wrongReason: 'مريض آخر' });
    const next = await signedMouth(w, doctor, [wrong], first.patientId);
    const { copy } = await sentTeeth(w, doctor.cookie, next.visitId, 1);
    expect(teethIn(copy)).toEqual([]);
    expect(copy.teeth).toHaveLength(32);
  });

  it('never holds a note, a diagnosis, a typed detail or who recorded; a typed reason word for word', async () => {
    const { visitId, patientId } = await signedMouth(w, doctor, [
      add('filling', 45, 0, { surfaces: ['O'], detailText: 'تفصيل مكتوب' }).sent,
      add('extracted', 38, 0, { status: 'planned', reasonText: 'طلبه المريض' }).sent,
      note(46, 0, 'ملاحظة للطبيب').sent,
      ask('diagnosis', randomUUID(), 44, 0, {
        tooth: 44,
        diagnosisKind: 'pulp',
        text: 'تشخيص للطبيب',
      }),
    ]);
    const { copy } = await sentTeeth(w, doctor.cookie, visitId);
    const kept = JSON.stringify([copy, await mouthVersions(patientId)]);
    for (const own of ['تفصيل', 'ملاحظة', 'تشخيص', doctor.userId, doctor.membershipId]) {
      expect(kept).not.toContain(own);
    }
    expect(copy.teeth.find((t) => t.tooth === 38)?.words).toContain('طلبه المريض');
    expect(teethIn(copy)).toEqual([38, 45].toSorted((a, b) => b - a));
  });
});

describe('who', () => {
  it('a dentist, from their own signed visit', async () => {
    const lesion = caries();
    const { visitId, patientId } = await draftOf(w, doctor);
    await wrote(w, doctor.cookie, visitId, lesion.sent);
    const [send, take] = [
      (cookie: string, id = visitId) => sendTeethRaw(w, cookie, id, 0, at([46, 1])),
      (cookie: string, id = visitId) => withdrawTeethRaw(w, cookie, id, 1),
    ];
    for (const res of [
      await copyRaw(w, doctor.cookie, visitId),
      await send(doctor.cookie),
      await take(doctor.cookie),
    ]) {
      expect(code(res)).toEqual([409, 'not_signed']);
    }
    await signedNow(w, doctor.cookie, visitId);
    const assistant = await chartAssistant(w);
    for (const { cookie } of [other, assistant, w.desk, { cookie: w.owner }]) {
      for (const res of [await copyRaw(w, cookie, visitId), await send(cookie)]) {
        expect(code(res)).toEqual([403, 'forbidden']);
      }
      expect([403, 404]).toContain((await take(cookie)).statusCode);
    }
    // A doctor who is no dentist reads that there is a mouth and may send none.
    const general = await w.doctor();
    const theirs = await signedMouth(w, general, [], patientId);
    expect((await teethOf(w, general.cookie, theirs.visitId))?.release.allowed).toEqual([]);
    expect(code(await copyRaw(w, general.cookie, theirs.visitId))).toEqual([403, 'forbidden']);
    expect(code(await send(general.cookie, theirs.visitId))).toEqual([403, 'forbidden']);
    expect(await mouthRelease(patientId)).toBeUndefined();
  });

  it('another clinic: 404; an archived chart: nothing is sent', async () => {
    const { visitId, patientId } = await signedMouth(w, doctor, [caries().sent]);
    const { owner } = await w.world.clinic();
    for (const res of [
      await copyRaw(w, owner.cookie, visitId),
      await sendTeethRaw(w, owner.cookie, visitId, 0, at([46, 1])),
      await withdrawTeethRaw(w, owner.cookie, visitId, 1),
    ]) {
      expect(res.statusCode).not.toBe(200);
      expect(res.body).not.toContain('stale');
    }
    const chart = await registered(w.world, w.owner);
    const gone = await signedMouth(w, doctor, [caries().sent], chart.id);
    const { statusCode } = await archive(w.world, w.owner, chart.id, chart.updatedAt);
    expect(statusCode).toBe(200);
    expect(code(await sendTeethRaw(w, doctor.cookie, gone.visitId, 0, at([46, 1])))).toEqual([
      409,
      'patient_archived',
    ]);
    expect(await mouthRelease(patientId)).toBeUndefined();
  });

  it('«مرضاي فقط»: who reads the visit and not the chart is told nothing of the mouth', async () => {
    const { visitId, patientId } = await signedMouth(w, doctor, [caries().sent]);
    await setMyPatientsOnly(w.world, w.clinic, true);
    try {
      expect(await teethOf(w, doctor.cookie, visitId)).not.toBeNull();
      expect((await copyRaw(w, other.cookie, visitId)).statusCode).not.toBe(200);
    } finally {
      await setMyPatientsOnly(w.world, w.clinic, false);
    }
    expect(await mouthRelease(patientId)).toBeUndefined();
  });
});

describe('taking it back', () => {
  it('by a dentist, as a version of its own; sent again after', async () => {
    const { visitId, patientId } = await signedMouth(w, doctor, [caries().sent]);
    expect(code(await withdrawTeethRaw(w, doctor.cookie, visitId, 1))).toEqual([409, 'stale']);
    await sentTeeth(w, doctor.cookie, visitId);
    const id = randomUUID();
    for (let i = 0; i < 2; i++) {
      const res = await withdrawTeethRaw(w, doctor.cookie, visitId, 1, id);
      expect(res.json()).toMatchObject({ state: 'withdrawn', version: 2, allowed: ['show'] });
    }
    expect((await mouthVersions(patientId))[1]).toMatchObject({
      state: 'withdrawn',
      mouth: null,
      visitId: null,
    });
    expect((await teethOf(w, doctor.cookie, visitId))?.changes).toEqual([]);
    expect((await sentTeeth(w, doctor.cookie, visitId, 2)).release.version).toBe(3);
  });

  it('meeting a send from another visit, one of the two is told that it is stale', async () => {
    const first = await signedMouth(w, doctor, [caries().sent]);
    await sentTeeth(w, doctor.cookie, first.visitId);
    const next = await signedMouth(w, other, [add('crown', 21).sent], first.patientId);
    const { versions } = await copyOf(w, other.cookie, next.visitId);
    const both = await Promise.all([
      withdrawTeethRaw(w, doctor.cookie, first.visitId, 1),
      sendTeethRaw(w, other.cookie, next.visitId, 1, versions),
    ]);
    expect(both.map((r) => r.statusCode).toSorted()).toEqual([200, 409]);
  });

  it('a sender who is no verified dentist any more takes it back and sends none', async () => {
    const leaving = await dentist(w);
    const { visitId } = await signedMouth(w, leaving, [caries().sent]);
    await sentTeeth(w, leaving.cookie, visitId);
    await markVerified(w, leaving, { standing: 'stopped' });
    expect((await teethOf(w, leaving.cookie, visitId))?.release.allowed).toEqual(['hide']);
    expect((await copyRaw(w, leaving.cookie, visitId)).statusCode).toBe(403);
    expect((await withdrawTeethRaw(w, leaving.cookie, visitId, 1)).statusCode).toBe(200);
  });

  it('by the clinic’s owner once the doctor who sent it cannot, and by nobody else in their stead', async () => {
    const leaving = await dentist(w);
    const { visitId, patientId } = await signedMouth(w, leaving, [caries().sent]);
    await sentTeeth(w, leaving.cookie, visitId);
    expect((await withdrawTeethRaw(w, w.owner, visitId, 1)).statusCode).toBe(404);
    await superuserDb(workerDatabaseName())
      .update(membership)
      .set({ status: 'deactivated' })
      .where(eq(membership.id, leaving.membershipId));
    expect((await withdrawTeethRaw(w, w.desk.cookie, visitId, 1)).statusCode).not.toBe(200);
    const res = await withdrawTeethRaw(w, w.owner, visitId, 1);
    expect(res.json()).toMatchObject({ state: 'withdrawn', allowed: [] });
    expect(code(await sendTeethRaw(w, w.owner, visitId, 2, at([46, 1])))).toEqual([
      403,
      'forbidden',
    ]);
    expect((await mouthRelease(patientId))?.state).toBe('withdrawn');
  });
});

describe('a merge of charts', () => {
  it('takes the copy along; of two, the kept chart’s stays and the other is withdrawn', async () => {
    const keep = await registered(w.world, w.owner);
    const moved = await signedMouth(w, doctor, [caries().sent]);
    await sentTeeth(w, doctor.cookie, moved.visitId);
    await merged(w.world, w.owner, keep.id, moved.patientId);
    expect(await mouthRelease(keep.id)).toMatchObject({ state: 'shown', version: 1 });
    expect(await mouthRelease(moved.patientId)).toBeUndefined();
    // Who now reads it is written down under the chart it went to.
    const rows = await clinicalAudit(w.clinic.clinicId, 'clinical.release_changed');
    expect(rows.at(-1)?.data).toMatchObject({
      ...{ patientId: keep.id, fromPatientId: moved.patientId, version: 1 },
      because: 'charts_merged',
    });

    const left = await signedMouth(w, other, [add('crown', 11).sent]);
    await sentTeeth(w, other.cookie, left.visitId);
    await merged(w.world, w.owner, keep.id, left.patientId);
    expect(await mouthRelease(keep.id)).toMatchObject({ state: 'shown', version: 1 });
    expect(await mouthRelease(left.patientId)).toMatchObject({ state: 'withdrawn', version: 2 });
    const teeth = await teethOf(w, other.cookie, left.visitId);
    expect(teeth?.changes).toMatchObject([{ tooth: 11, how: 'new' }]);
  });

  it('that left a question sends nothing until a dentist answered it', async () => {
    const [crown, lesion] = [add('crown', 16), add('caries', 16, 0, { surfaces: ['M'] })];
    const keep = await signedMouth(w, doctor, [crown.sent]);
    const left = await signedMouth(w, other, [lesion.sent]);
    await merged(w.world, w.owner, keep.patientId, left.patientId);
    expect(code(await copyRaw(w, doctor.cookie, keep.visitId))).toEqual([409, 'teeth_unsettled']);
    expect(code(await sendTeethRaw(w, doctor.cookie, keep.visitId, 0, at([16, 2])))).toEqual([
      409,
      'teeth_unsettled',
    ]);
    const answer = ask('settle', randomUUID(), 16, 2, { tooth: 16, keep: [crown.recordId] });
    await signedMouth(w, doctor, [answer], keep.patientId);
    const { copy } = await sentTeeth(w, doctor.cookie, keep.visitId);
    expect(copy.teeth.find((t) => t.tooth === 16)).toMatchObject({ has: ['مغطى بتاج'], found: [] });
  });
});
