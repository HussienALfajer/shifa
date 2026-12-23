// Spec A-07 criteria 21, 42 (OD-234; gaps 13, 14; slice A-07-07): «بانتظار التوقيع»: a doctor's own
// drafts older than the clinic's setting, the others, and the empty ones, which never count and are
// deleted by their doctor; «دوري»'s count; the owner's counts, a doctor who left included.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId } from '../appointments/support.ts';
import { previewed } from '../patients/merge-support.ts';
import { cardOf, type DayWorld, dayWorld, type Member, post, today } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { addOf, typed } from './diagnoses-support.ts';
import { summary, summaryOf, timeline, timelineOf } from './history-support.ts';
import {
  aged,
  byDoctor,
  byDoctorOf,
  deleted,
  deleteEmptyOf,
  mineCounts,
  signedNow,
  unsigned,
  unsignedOf,
  unsignedSignals,
} from './signing-support.ts';
import {
  clinicalAudit,
  inRoom,
  noted,
  openOf,
  saveOf,
  section,
  visitByAppointment,
  visited,
  visitOf,
  visitsOf,
} from './support.ts';
import { recorded, recordOf, settingsOf, settled, updateOf } from './vitals-support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let leaving: Member;
let assistant: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_99);
  doctor = await w.doctor();
  other = await w.doctor();
  leaving = await w.doctor();
  assistant = await w.member('assistant');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const tenantId = () => w.clinic.clinicId;
const open = async (m: Member, patientId?: string) =>
  visited(
    await openOf(w, m.cookie, {
      patientId: patientId ?? (await chartId(w.world, w.clinic)),
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    }),
  );
/** A draft of `m` opened `hours` ago with `text` in `linkId`. */
async function written(m: Member, hours: number, linkId = 'plan', text = 'راحة') {
  const { id, patient } = await open(m);
  noted(await saveOf(w, m.cookie, id, [section(linkId, text)]));
  await aged(id, hours);
  return { id, patientId: patient.id };
}
const lists = async (m: Member) => unsigned(await unsignedOf(w, m.cookie));
const ids = (rows: readonly { visitId: string }[]) => rows.map((r) => r.visitId);
const refusal = (res: Parameters<typeof errorOf>[0]) => [res.statusCode, errorOf(res).code];

describe('a doctor’s own list (criterion 21)', () => {
  it('holds their drafts by age, oldest first, and counts those past the setting', async () => {
    expect(await mineCounts(w, doctor.cookie)).toEqual([0, 0]);
    const old = await written(doctor, 25);
    const older = await written(doctor, 50, 'chief_complaint', 'صداع');
    const fresh = await written(doctor, 23);
    const diagnosed = await open(doctor);
    expect((await addOf(w, doctor.cookie, diagnosed.id, typed('زكام'))).statusCode).toBe(200);
    const signed = await written(doctor, 30);
    await signedNow(w, doctor.cookie, signed.id);
    await written(other, 40);
    const body = await lists(doctor);
    expect(body.afterHours).toBe(24);
    expect(ids(body.overdue)).toEqual([older.id, old.id]);
    expect(body.overdue.map((v) => [v.ageHours, v.ready])).toEqual([
      [50, true],
      [25, false],
    ]);
    expect(body.today.map((v) => [v.visitId, v.ready])).toEqual([
      [fresh.id, false],
      [diagnosed.id, true],
    ]);
    expect(body.empty).toEqual([]);
    const { patient, visitType } = visited(await visitOf(w, doctor.cookie, older.id));
    expect(body.overdue[0]).toMatchObject({
      patient: {
        id: older.patientId,
        displayName: patient.displayName,
        fileNumber: patient.fileNumber,
      },
      visitType: visitType.name,
      branchId: w.clinic.branchId,
    });
    expect(await mineCounts(w, doctor.cookie)).toEqual([2, 0]);
    // The clinic waits longer: one of them no longer counts.
    const { version } = settled(await settingsOf(w, w.owner));
    settled(await updateOf(w, w.owner, { expectVersion: version, unsignedAfterHours: 48 }));
    expect(await mineCounts(w, doctor.cookie)).toEqual([1, 0]);
    settled(await updateOf(w, w.owner, { expectVersion: version + 1, unsignedAfterHours: 24 }));
    const told = await unsignedSignals(tenantId(), doctor.membershipId);
    await signedNow(w, doctor.cookie, older.id);
    expect(await mineCounts(w, doctor.cookie)).toEqual([1, 0]);
    expect(await unsignedSignals(tenantId(), doctor.membershipId)).toBe(told + 1);
  });

  it('is the doctor’s alone: the assistant and the owner have none', async () => {
    for (const cookie of [assistant.cookie, w.desk.cookie, w.owner]) {
      expect(refusal(await unsignedOf(w, cookie))).toEqual([403, 'forbidden']);
    }
  });
});

describe('empty drafts (gap 14)', () => {
  it('do not count, are listed apart, and leave with a word, a reading or a diagnosis', async () => {
    const before = await mineCounts(w, other.cookie);
    const blank = await written(other, 60, 'plan', ' \n\u00a0');
    const measured = await open(other);
    recorded(
      await recordOf(w, assistant.cookie, {
        patientId: measured.patient.id,
        visitId: measured.id,
        values: { pulse: '70' },
      }),
    );
    const none = await open(other);
    const body = await lists(other);
    expect(ids(body.empty)).toEqual([blank.id, none.id]);
    expect(ids(body.today)).toContain(measured.id);
    expect(await mineCounts(w, other.cookie)).toEqual(before);
    expect(visited(await visitOf(w, other.cookie, blank.id))).toMatchObject({ empty: true });
    expect(deleted(await deleteEmptyOf(w, other.cookie, [blank.id, none.id]))).toBe(2);
  });

  it('of a patient in the room now is not offered for deletion', async () => {
    const { visitId } = await inRoom(w, doctor, '09:00');
    const body = await lists(doctor);
    expect(ids(body.empty)).not.toContain(visitId);
    expect(ids(body.today)).toContain(visitId);
  });

  it('are deleted by their doctor: no read finds them, and the appointment may open another', async () => {
    const { visitId, appointmentId, patientId } = await inRoom(w, doctor, '09:30');
    const draft = visited(await visitOf(w, doctor.cookie, visitId));
    expect(draft.allowed).toContain('delete_empty');
    const told = await unsignedSignals(tenantId(), doctor.membershipId);
    expect(deleted(await deleteEmptyOf(w, doctor.cookie, [visitId]))).toBe(1);
    // Its answer lost, the request is sent again.
    expect(deleted(await deleteEmptyOf(w, doctor.cookie, [visitId]))).toBe(1);
    expect(await unsignedSignals(tenantId(), doctor.membershipId)).toBe(told + 1);
    const rows = (await clinicalAudit(tenantId(), 'clinical.visit_discarded')).filter(
      (r) => r.targetId === visitId,
    );
    expect(rows.map((r) => [r.actorId, r.data])).toEqual([
      [doctor.userId, { patientId, appointmentId }],
    ]);

    expect((await visitOf(w, doctor.cookie, visitId)).statusCode).toBe(404);
    expect((await visitByAppointment(w, doctor.cookie, appointmentId)).statusCode).toBe(404);
    const save = await saveOf(w, doctor.cookie, visitId, [section('plan', 'راحة')]);
    expect(save.statusCode).toBe(404);
    const taken = { patientId, visitId, values: { pulse: '70' } };
    expect((await recordOf(w, assistant.cookie, taken)).statusCode).toBe(404);
    const chart = timeline(await timelineOf(w, doctor.cookie, patientId));
    expect([chart.items, chart.doctors]).toEqual([[], []]);
    expect(summary(await summaryOf(w, doctor.cookie, patientId)).lastVisits).toEqual([]);
    const card = cardOf(await today(w, doctor.cookie), doctor.membershipId);
    expect(card.inRoom?.visit).toBeNull();
    const keep = await chartId(w.world, w.clinic);
    const preview = await previewed(w.world, w.owner, keep, patientId, keep);
    expect(preview.clinicalCounts.visits).toBe(0);

    const again = visited(
      await openOf(w, doctor.cookie, { patientId, branchId: w.clinic.branchId, appointmentId }),
    );
    expect(again.id).not.toBe(visitId);
    const kept = await visitsOf(tenantId(), appointmentId);
    expect(kept.map((v) => [v.id, v.discardedAt === null]).sort()).toEqual(
      [
        [visitId, false],
        [again.id, true],
      ].sort(),
    );
  });

  it('keeps one that holds something now, and deletes the others', async () => {
    const [none, filled] = [await open(doctor), await open(doctor)];
    noted(await saveOf(w, doctor.cookie, filled.id, [section('plan', 'راحة')]));
    const res = await deleteEmptyOf(w, doctor.cookie, [none.id, filled.id]);
    expect(refusal(res)).toEqual([409, 'not_empty']);
    expect(res.json()).toMatchObject({ error: { visitIds: [filled.id] } });
    expect((await visitOf(w, doctor.cookie, none.id)).statusCode).toBe(404);
    expect((await visitOf(w, doctor.cookie, filled.id)).statusCode).toBe(200);
  });

  it('are not another doctor’s to delete, nor a signed visit anyone’s', async () => {
    const [mine, theirs] = [await open(doctor), await open(other)];
    const both = await deleteEmptyOf(w, doctor.cookie, [mine.id, theirs.id]);
    expect(refusal(both)).toEqual([403, 'forbidden']);
    expect((await visitOf(w, doctor.cookie, mine.id)).statusCode).toBe(200);
    expect((await deleteEmptyOf(w, doctor.cookie, [randomUUID()])).statusCode).toBe(404);
    expect((await deleteEmptyOf(w, doctor.cookie, [mine.id, mine.id])).statusCode).toBe(400);
    expect(refusal(await deleteEmptyOf(w, w.owner, [mine.id]))).toEqual([403, 'forbidden']);
    const signed = await signedNow(w, doctor.cookie, mine.id);
    const refused = await deleteEmptyOf(w, doctor.cookie, [signed.id]);
    expect(refusal(refused)).toEqual([409, 'not_empty']);
    expect(refused.json()).toMatchObject({ error: { visitIds: [signed.id] } });
    expect((await visitOf(w, doctor.cookie, signed.id)).statusCode).toBe(200);
  });
});

describe('the owner’s counts by doctor (criterion 42, gap 13)', () => {
  it('count what is overdue, of a doctor who left too, and nobody else signs it', async () => {
    const left = await written(leaving, 100, 'chief_complaint', 'صداع');
    await written(leaving, 30);
    await written(leaving, 2);
    await aged((await open(leaving)).id, 90);
    const off = await post(
      w.world.app,
      `/team/members/${leaving.membershipId}/deactivate`,
      {},
      w.owner,
    );
    expect(off.statusCode, off.body).toBe(200);
    const body = byDoctor(await byDoctorOf(w, w.owner));
    expect(body.afterHours).toBe(24);
    expect(body.doctors[0]).toMatchObject({
      memberId: leaving.membershipId,
      active: false,
      count: 2,
      oldestHours: 100,
    });
    expect(body.doctors.find((d) => d.memberId === doctor.membershipId)).toMatchObject({
      active: true,
      count: 1,
    });
    expect(refusal(await byDoctorOf(w, doctor.cookie))).toEqual([403, 'forbidden']);
    const visit = visited(await visitOf(w, doctor.cookie, left.id));
    expect(visit).toMatchObject({ doctor: { active: false }, state: 'draft' });
    expect(visit.allowed).not.toContain('sign');
  });
});
