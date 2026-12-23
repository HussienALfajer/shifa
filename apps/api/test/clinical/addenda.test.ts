// Spec A-07 criteria 20, 38 (CLN-26, OD-228; slice A-07-07): addenda on a signed visit by any doctor
// who may view the chart, never by the assistant; their reason and section; never changed; and the
// notice the visit's doctor has until they open the visit (gap 8).
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId } from '../appointments/support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { timeline, timelineOf } from './history-support.ts';
import {
  added,
  addendaKept,
  addendumOf,
  mineCounts,
  signedNow,
  unsigned,
  unsignedOf,
  unsignedSignals,
} from './signing-support.ts';
import { clinicalAudit, openOf, visited, visitOf } from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_98);
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
  w.cookies.add(w.world.admin.cookie);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const tenantId = () => w.clinic.clinicId;
const open = async (m = doctor) =>
  visited(
    await openOf(w, m.cookie, {
      patientId: await chartId(w.world, w.clinic),
      visitTypeId: w.typeId,
      branchId: w.clinic.branchId,
    }),
  );
const signedVisit = async () => signedNow(w, doctor.cookie, (await open()).id);
const read = async (id: string, m = doctor) => visited(await visitOf(w, m.cookie, id));
const refusal = (res: Parameters<typeof errorOf>[0]) => [res.statusCode, errorOf(res).code];

describe('writing an addendum (criteria 20, 38)', () => {
  it('is for a signed visit, by its doctor or another, not the assistant or the owner', async () => {
    const draft = await open();
    expect(draft.allowed).not.toContain('add_addendum');
    expect(refusal(await addendumOf(w, doctor.cookie, draft.id))).toEqual([
      409,
      'visit_not_signed',
    ]);
    const visit = await signedVisit();
    expect(visit.allowed).toContain('add_addendum');
    expect((await read(visit.id, other)).allowed).toEqual(['add_addendum', 'attach']);
    expect((await read(visit.id, assistant)).allowed).toEqual(['attach']);
    for (const cookie of [assistant.cookie, w.desk.cookie, w.owner]) {
      expect(refusal(await addendumOf(w, cookie, visit.id))).toEqual([403, 'forbidden']);
    }
    expect((await addendumOf(w, doctor.cookie, randomUUID())).statusCode).toBe(404);
    expect(await addendaKept(visit.id)).toEqual([]);
  });

  it('shows on the visit, its section and the timeline, with its author', async () => {
    const visit = await signedVisit();
    const body = { reason: 'late_entry', linkId: 'plan', text: ' إعادة التحليل بعد أسبوع ' };
    const late = added(await addendumOf(w, other.cookie, visit.id, body));
    expect(late).toMatchObject({
      reason: 'late_entry',
      otherReason: null,
      linkId: 'plan',
      text: 'إعادة التحليل بعد أسبوع',
      author: { memberId: other.membershipId },
      at: w.clock.now().toISOString(),
    });
    w.clock.advanceBy(1000);
    const own = added(
      await addendumOf(w, doctor.cookie, visit.id, { reason: 'other', otherReason: 'طلب المريض' }),
    );
    expect(own).toMatchObject({ reason: 'other', otherReason: 'طلب المريض', linkId: null });
    const after = await read(visit.id);
    expect(after.addenda).toEqual([late, own]);
    expect(after).toMatchObject({ state: 'signed', signed: visit.signed });
    expect(after.version).toBe(visit.version + 2);
    expect(after.sections.map((s) => s.addendaCount)).toEqual(
      after.sections.map((s) => (s.linkId === 'plan' ? 1 : 0)),
    );
    const { items } = timeline(await timelineOf(w, doctor.cookie, visit.patient.id));
    expect(items[0]?.visit?.hasAddenda).toBe(true);
    const rows = (await clinicalAudit(tenantId(), 'clinical.addendum_added')).filter(
      (r) => r.targetId === visit.id,
    );
    expect(rows.map((r) => [r.actorId, r.data])).toEqual([
      [
        other.userId,
        {
          patientId: visit.patient.id,
          addendumId: late.id,
          reason: 'late_entry',
          linkId: 'plan',
        },
      ],
      [
        doctor.userId,
        { patientId: visit.patient.id, addendumId: own.id, reason: 'other', linkId: null },
      ],
    ]);
  });

  it('needs a reason in words with «أخرى» alone, a section of the note, and a text', async () => {
    const { id } = await signedVisit();
    const reasonOf = async (body: Record<string, unknown>) => {
      const res = await addendumOf(w, doctor.cookie, id, body);
      expect(refusal(res)).toEqual([400, 'validation_failed']);
      return errorOf(res).details?.map((d) => [d.path, d.reason]);
    };
    const missing = [['body.otherReason', 'missing_other_reason']];
    expect(await reasonOf({ reason: 'other' })).toEqual(missing);
    expect(await reasonOf({ reason: 'result', otherReason: 'نتيجة' })).toEqual(missing);
    expect(await reasonOf({ linkId: 'nothing' })).toEqual([['body.linkId', 'unknown_link_id']]);
    await reasonOf({ text: '  ' });
    await reasonOf({ text: 'ا'.repeat(2001) });
    await reasonOf({ reason: 'other', otherReason: 'ا'.repeat(81) });
    expect(await addendaKept(id)).toEqual([]);
  });

  it('is written once by a repeated command, whose id serves nothing else', async () => {
    const { id } = await signedVisit();
    const commandId = randomUUID();
    const [a, b] = await Promise.all([
      addendumOf(w, other.cookie, id, { commandId }),
      addendumOf(w, other.cookie, id, { commandId }),
    ]);
    expect(added(a)).toEqual(added(b));
    expect(await addendaKept(id)).toHaveLength(1);
    const changed = await addendumOf(w, other.cookie, id, { commandId, text: 'غيره' });
    expect(refusal(changed)).toEqual([409, 'command_id_taken']);
    const theirs = await addendumOf(w, doctor.cookie, id, { commandId });
    expect(refusal(theirs)).toEqual([409, 'command_id_taken']);
  });
});

describe('the notice to the visit’s doctor (gap 8)', () => {
  it('counts and lists another’s addendum until the doctor opens the visit', async () => {
    const visit = await signedVisit();
    const [, before = 0] = await mineCounts(w, doctor.cookie);
    const told = await unsignedSignals(tenantId(), doctor.membershipId);
    // One's own is no news.
    added(await addendumOf(w, doctor.cookie, visit.id));
    expect(await mineCounts(w, doctor.cookie)).toEqual([0, before]);
    const theirs = added(await addendumOf(w, other.cookie, visit.id, { reason: 'result' }));
    expect(await unsignedSignals(tenantId(), doctor.membershipId)).toBe(told + 1);
    expect(await mineCounts(w, doctor.cookie)).toEqual([0, (before ?? 0) + 1]);
    expect((await mineCounts(w, other.cookie))[1]).toBe(0);
    const [first] = unsigned(await unsignedOf(w, doctor.cookie)).newAddenda;
    expect(first).toEqual({
      addendumId: theirs.id,
      visitId: visit.id,
      patient: {
        id: visit.patient.id,
        displayName: visit.patient.displayName,
        fileNumber: visit.patient.fileNumber,
      },
      authorName: theirs.author.name,
      reason: 'result',
      at: theirs.at,
    });
    // Another's reading, and a support session's, leave it new.
    await read(visit.id, other);
    const { tab } = await supportTabOn(w.world, w.clinic);
    expect((await visitOf(w, tab, visit.id)).statusCode).toBe(200);
    expect(await mineCounts(w, doctor.cookie)).toEqual([0, (before ?? 0) + 1]);
    await read(visit.id);
    expect(await mineCounts(w, doctor.cookie)).toEqual([0, before]);
    expect(await unsignedSignals(tenantId(), doctor.membershipId)).toBe(told + 2);
  });
});
