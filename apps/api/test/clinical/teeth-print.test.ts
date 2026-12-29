// Spec B-01b criterion 6 (slice B-01-06): the mouth of a day looked at as a page, then issued as a
// numbered `dental_chart`: frozen, printed and cancelled as any other document, never given to the
// patient's app, and never while two merged charts disagree.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { memberWith } from '../appointments/support.ts';
import { merged } from '../patients/merge-support.ts';
import { DAY, type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { cancelRaw, documentOf, refused } from './prescriptions-support.ts';
import { printOf } from './prints-support.ts';
import { APP_SINCE, releaseOf, setRaw } from './releases-support.ts';
import { clinicalAudit } from './support.ts';
import {
  issuedTeeth,
  issueTeethRaw,
  paperOf,
  paperRaw,
  signedMouth,
} from './teeth-papers-support.ts';
import {
  add,
  at,
  dentalPack,
  dentist,
  draftOf,
  mouth,
  mouthOf,
  note,
  wrote,
} from './teeth-support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
const day = DAY;

beforeAll(async () => {
  w = await dayWorld(2028_04_02, { patientAppSince: APP_SINCE });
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
const pageOf = (id: string) => documentOf(w, doctor.cookie, id);

describe('the page before it is issued', () => {
  it('is the dentist’s whole view, their open draft included, without a number', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    await wrote(w, doctor.cookie, visitId, add('crown', 21).sent, note(46, 0, 'خاصة').sent);
    const { page, versions, signing } = await paperOf(w, doctor.cookie, patientId, day);
    expect(page).toMatchObject({ kind: 'dental_chart', number: null, report: null });
    expect(page.mouth?.takenOn).toBe(day);
    expect(page.mouth?.teeth.find((t) => t.tooth === 21)?.has).toEqual(['مغطى بتاج']);
    expect(JSON.stringify(page)).not.toContain('خاصة');
    expect(versions).toEqual(at([21, 1], [46, 1]));
    expect(signing).toEqual({ default: 'hand', imageAvailable: false });
  });

  it('of a day before anything was recorded has nothing of it, and none is of tomorrow', async () => {
    const { patientId } = await signedMouth(w, doctor, [add('crown', 21).sent]);
    const { page, versions } = await paperOf(w, doctor.cookie, patientId, '2020-01-01');
    expect(page.mouth?.teeth.every((t) => t.words === '')).toBe(true);
    // The versions are of the mouth as it is now, whichever day is printed.
    expect(versions).toEqual(at([21, 1]));
    const res = await paperRaw(w, doctor.cookie, patientId, '2090-01-01');
    expect(refused(res)).toMatchObject({ status: 400, reason: 'future_date' });
  });

  it('is a dentist’s: not another doctor’s, an assistant’s with the switch, the owner’s or the desk’s', async () => {
    const { patientId } = await signedMouth(w, doctor, [add('crown', 21).sent]);
    const general = await w.doctor();
    const assistant = await memberWith(w.world, w.clinic, 'assistant', [
      { key: 'dental.chart.assist', granted: true },
      { key: 'clinical.documents.print', granted: true },
    ]);
    w.cookies.add(assistant.cookie);
    for (const cookie of [general.cookie, assistant.cookie, w.owner, w.desk.cookie]) {
      expect(code(await paperRaw(w, cookie, patientId, day))).toEqual([403, 'forbidden']);
      const asked = { day, versions: at([21, 1]) };
      expect(code(await issueTeethRaw(w, cookie, patientId, asked))).toEqual([403, 'forbidden']);
    }
    // The chart's own screen says so, so it shows no button.
    const may = async (cookie: string) => mouth(await mouthOf(w, cookie, patientId)).mayPrint;
    expect([await may(doctor.cookie), await may(general.cookie)]).toEqual([true, false]);
    expect(await may(assistant.cookie)).toBe(false);
    const branchId = randomUUID();
    const elsewhere = await paperRaw(w, doctor.cookie, patientId, day, { branchId });
    expect([403, 404]).toContain(elsewhere.statusCode);
    expect((await paperRaw(w, doctor.cookie, randomUUID(), day)).statusCode).toBe(404);
  });
});

describe('issued', () => {
  it('is numbered, frozen, printed as the original then a copy, and audited without a tooth', async () => {
    const lesion = add('caries', 46, 0, { surfaces: ['O'] });
    const { patientId } = await signedMouth(w, doctor, [lesion.sent]);
    const paper = await issuedTeeth(w, doctor.cookie, patientId, day);
    expect(paper).toMatchObject({ kind: 'dental_chart', state: 'issued' });
    const before = await pageOf(paper.id);
    await signedMouth(w, other, [add('watch', 46, 1).sent], patientId);
    const after = await pageOf(paper.id);
    expect(after.page.mouth).toEqual(before.page.mouth);
    expect(after.page.mouth?.teeth.find((t) => t.tooth === 46)?.found).not.toEqual([]);
    expect((await printOf(w, doctor.cookie, paper.id)).page.mark).toBeNull();
    // Another's next print is a copy at once.
    expect((await printOf(w, other.cookie, paper.id)).page.mark?.kind).toBe('copy');
    const rows = await clinicalAudit(w.clinic.clinicId, 'clinical.document_issued');
    const mine = rows.find((r) => r.targetId === paper.id);
    expect(mine?.data).toMatchObject({ kind: 'dental_chart', visitId: null, day });
    expect(JSON.stringify(mine?.data)).not.toMatch(/caries|tooth|teeth/);
  });

  it('is of the mouth that was looked at, once for its command, by hand without a picture', async () => {
    const { patientId } = await signedMouth(w, doctor, [add('crown', 21).sent]);
    const { versions } = await paperOf(w, doctor.cookie, patientId, day);
    const issue = (body: Partial<Parameters<typeof issueTeethRaw>[3]> = {}) =>
      issueTeethRaw(w, doctor.cookie, patientId, { day, versions, ...body });
    await signedMouth(w, other, [add('watch', 11).sent], patientId);
    expect(code(await issue())).toEqual([409, 'stale']);
    const now = (await paperOf(w, doctor.cookie, patientId, day)).versions;
    expect(refused(await issue({ versions: now, signing: 'image' })).status).toBe(400);
    const commandId = randomUUID();
    const one = await issue({ versions: now, commandId });
    expect(one.statusCode).toBe(200);
    expect((await issue({ versions: now, commandId })).json()).toMatchObject({
      id: one.json<{ id: string }>().id,
    });
    expect(code(await issue({ versions: now, commandId, day: '2026-01-02' }))).toEqual([
      409,
      'command_id_taken',
    ]);
  });

  it('is cancelled without a replacement and never shown in the app', async () => {
    const visit = await signedMouth(w, doctor, [add('crown', 21).sent]);
    const paper = await issuedTeeth(w, doctor.cookie, visit.patientId, day);
    expect(paper.release).toMatchObject({ state: 'hidden', allowed: [] });
    const shown = await setRaw(w, doctor.cookie, 'documents', paper.id, true, 0);
    expect(code(shown)).toEqual([403, 'forbidden']);
    const replacing = await cancelRaw(w, doctor.cookie, paper.id, { replace: true });
    expect(refused(replacing)).toMatchObject({ status: 400, reason: 'replace_not_allowed' });
    const cancelled = await cancelRaw(w, doctor.cookie, paper.id, {});
    expect(cancelled.statusCode).toBe(200);
    expect((await pageOf(paper.id)).page.mark?.kind).toBe('cancelled');
    // Nor does it stand among what the patient could see of a visit.
    const { documents, older } = await releaseOf(w, doctor.cookie, visit.visitId);
    expect([...documents, ...older].map((d) => d.id)).not.toContain(paper.id);
  });
});

describe('after a merge', () => {
  it('that left a question no page is made; a merge at once with an issue leaves one paper', async () => {
    const keep = await signedMouth(w, doctor, [add('crown', 16).sent]);
    const left = await signedMouth(w, other, [add('caries', 16, 0, { surfaces: ['M'] }).sent]);
    const { versions } = await paperOf(w, doctor.cookie, left.patientId, day);
    const [res] = await Promise.all([
      issueTeethRaw(w, doctor.cookie, left.patientId, { day, versions }),
      merged(w.world, w.owner, keep.patientId, left.patientId),
    ]);
    // Issued before it, or told that the chart is another now.
    if (res.statusCode !== 200) expect(res.statusCode).toBe(409);
    for (const raw of [
      await paperRaw(w, doctor.cookie, keep.patientId, day),
      await issueTeethRaw(w, doctor.cookie, keep.patientId, { day, versions: at([16, 2]) }),
    ]) {
      expect(code(raw)).toEqual([409, 'teeth_unsettled']);
    }
  });
});
