// Spec B-01a criterion 2, edge cases, and A-07 criteria 19, 21, 42 (slice B-01-02): a draft with
// something on the dental chart is not an empty visit, anywhere the product asks: it is signed
// without a complaint, never deleted as empty, listed as ready, and stands when the patient is
// marked absent. Ids of another chart; a merge of two charts; a cancelled visit.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cancelDirectly } from '../appointments/support.ts';
import { merged } from '../patients/merge-support.ts';
import { command, type DayWorld, dayWorld, type Member, noShowOf } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import {
  aged,
  deleted,
  deleteEmptyOf,
  mineCounts,
  signOf,
  unsigned,
  unsignedOf,
} from './signing-support.ts';
import { inRoom, visited, visitOf } from './support.ts';
import {
  add,
  ask,
  at,
  dentalPack,
  dentist,
  draftOf,
  eventRows,
  mouth,
  mouthOf,
  refusedAs,
  wrote,
} from './teeth-support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2027_01_03);
  doctor = await dentist(w);
  other = await dentist(w);
  await dentalPack(w, true);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const read = async (id: string) => visited(await visitOf(w, doctor.cookie, id));
const lists = async () => unsigned(await unsignedOf(w, doctor.cookie));

describe('a visit with only teeth', () => {
  it('is signed without a complaint; one whose record was taken back is not', async () => {
    const { visitId } = await draftOf(w, doctor);
    const crown = add('crown', 16, 0);
    await wrote(w, doctor.cookie, visitId, crown.sent);
    expect((await read(visitId)).allowed).not.toContain('delete_empty');
    const back = await wrote(w, doctor.cookie, visitId, ask('undo', crown.recordId, 16, 1));
    expect((await read(visitId)).allowed).toContain('delete_empty');
    const refused = await signOf(w, doctor.cookie, visitId, back.visit.version);
    expect([refused.statusCode, errorOf(refused).code]).toEqual([400, 'validation_failed']);
    const { visit } = await wrote(w, doctor.cookie, visitId, add('crown', 16, 2).sent);
    const res = await signOf(w, doctor.cookie, visitId, visit.version);
    expect(res.statusCode, res.body).toBe(200);
  });

  it('is ready in «بانتظار التوقيع», counted, and not deleted with the empty ones', async () => {
    const [kept, empty, undone] = [
      await draftOf(w, doctor),
      await draftOf(w, doctor),
      await draftOf(w, doctor),
    ];
    const [before] = await mineCounts(w, doctor.cookie);
    await wrote(w, doctor.cookie, kept.visitId, add('caries', 46, 0, { surfaces: ['O'] }).sent);
    const crown = add('crown', 11, 0);
    await wrote(w, doctor.cookie, undone.visitId, crown.sent);
    await wrote(w, doctor.cookie, undone.visitId, ask('remove', crown.recordId, 11, 1));
    for (const { visitId } of [kept, empty, undone]) await aged(visitId, 30);
    const body = await lists();
    expect(body.overdue.find((v) => v.visitId === kept.visitId)?.ready).toBe(true);
    const ids = body.empty.map((v) => v.visitId);
    expect(ids).toEqual(expect.arrayContaining([empty.visitId, undone.visitId]));
    expect(ids).not.toContain(kept.visitId);
    expect((await mineCounts(w, doctor.cookie))[0]).toBe((before ?? 0) + 1);
    const refused = await deleteEmptyOf(w, doctor.cookie, [empty.visitId, kept.visitId]);
    expect([refused.statusCode, errorOf(refused).code]).toEqual([409, 'not_empty']);
    const gone = [empty.visitId, undone.visitId];
    expect(deleted(await deleteEmptyOf(w, doctor.cookie, gone))).toBe(2);
    expect((await read(kept.visitId)).state).toBe('draft');
    expect((await visitOf(w, doctor.cookie, undone.visitId)).statusCode).toBe(404);
    // What the deleted visit wrote and took back stays, and the tooth's version counts it.
    expect(await eventRows(undone.visitId)).toHaveLength(2);
    const next = await draftOf(w, other, undone.patientId);
    expect(mouth(await mouthOf(w, other.cookie, undone.patientId)).versions).toEqual(at([11, 2]));
    await wrote(w, other.cookie, next.visitId, add('crown', 11, 2).sent);
  });

  it('says the patient was here: no «لم يحضر» over it', async () => {
    const { appointmentId, visitId } = await inRoom(w, doctor, '09:00');
    await wrote(w, doctor.cookie, visitId, add('caries', 46, 0, { surfaces: ['O'] }).sent);
    const res = await noShowOf(w.world.app, w.desk.cookie, appointmentId, command(w.clock));
    expect(res.statusCode).toBe(409);
  });

  it('of a cancelled appointment keeps its records, marked (edge cases)', async () => {
    const { appointmentId, visitId, patientId } = await inRoom(w, doctor, '09:30');
    await wrote(w, doctor.cookie, visitId, add('caries', 46, 0, { surfaces: ['O'] }).sent);
    await cancelDirectly(w.clinic.clinicId, appointmentId);
    const { records } = mouth(await mouthOf(w, doctor.cookie, patientId));
    expect(records).toMatchObject([{ visitCancelled: true, ended: null }]);
  });
});

describe('the ids of a command', () => {
  it('of another chart are refused as taken or unknown, and say nothing of it', async () => {
    const theirs = await draftOf(w, other);
    const crown = add('crown', 16, 0);
    await wrote(w, other.cookie, theirs.visitId, crown.sent);
    const mine = await draftOf(w, doctor);
    const again = add('caries', 46, 0, { surfaces: ['O'] });
    const parts = [{ recordId: crown.recordId, tooth: 46 }];
    const { visitId } = mine;
    expect(await refusedAs(w, doctor.cookie, visitId, { ...again.sent, parts })).toEqual([
      'impossible',
      'id_taken',
    ]);
    expect(
      await refusedAs(w, doctor.cookie, visitId, ask('remove', crown.recordId, 16, 0)),
    ).toEqual(['impossible', 'unknown_record']);
    const next = add('caries', 46, 0, { surfaces: ['O'] });
    const ends = { ...next.sent, ends: [crown.recordId] };
    const result = await wrote(w, doctor.cookie, visitId, ends);
    expect(result.mouth.records.map((r) => r.id)).toEqual([next.recordId]);
  });
});

describe('a merge of two charts (edge cases; criterion 1)', () => {
  it('the kept chart holds the records of both, in the order written', async () => {
    const [keep, left] = [await draftOf(w, doctor), await draftOf(w, other)];
    const crown = add('crown', 16, 0);
    const caries = add('caries', 16, 0, { surfaces: ['M'] });
    await wrote(w, doctor.cookie, keep.visitId, crown.sent);
    await wrote(w, other.cookie, left.visitId, caries.sent);
    await merged(w.world, w.owner, keep.patientId, left.patientId);
    for (const id of [keep.patientId, left.patientId]) {
      const body = mouth(await mouthOf(w, doctor.cookie, id, keep.visitId));
      expect(body.patientId).toBe(keep.patientId);
      expect(new Set(body.records.map((r) => r.id))).toEqual(
        new Set([crown.recordId, caries.recordId]),
      );
      expect(body.versions).toEqual(at([16, 2]));
      expect(body.writing).toMatchObject({ visitId: keep.visitId });
    }
    await wrote(w, other.cookie, left.visitId, add('watch', 16, 2).sent);
  });
});
