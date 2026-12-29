// Spec A-07 criteria 7, 28, 31 (slice A-07-02; contract row «الزيارة» Typing): the changed sections
// are saved over the versions they were typed on; a stale one answers 409 `stale_visit` with what
// the server holds while the others are saved; the same text is never a conflict; a repeated
// command writes nothing more. A signed visit, another doctor's visit, an unknown section and a
// text over the template's limit are refused. A replaced text is kept; audit rows and the realtime
// signal hold ids, keys and versions, never a text.
import { randomUUID } from 'node:crypto';
import { ErrorEnvelope, RealtimeSignal } from '@shifa/contracts';
import { visit } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type DayWorld, dayWorld, errorOf, type Member, moveTo } from '../queue/support.ts';
import { outboxOf } from '../realtime/support.ts';
import {
  clinicalAudit,
  inRoom,
  lockAwaited,
  noted,
  openOf,
  revisionsOf,
  type SectionInput,
  saveOf,
  section,
  sectionRows,
  signDirectly,
  textOf,
  visited,
  visitOf,
  visitsOf,
} from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let id = '';
let patientId = '';

beforeAll(async () => {
  w = await dayWorld(2026_12_72);
  doctor = await w.doctor();
  other = await w.doctor();
  await moveTo(w, '08:40');
  const v = await inRoom(w, doctor, '09:00');
  id = v.visitId;
  patientId = v.patientId;
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const save = (sections: SectionInput[], commandId?: string) =>
  saveOf(w, doctor.cookie, id, sections, commandId);
const views = async () => (await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed')).length;
const read = async () => visited(await visitOf(w, doctor.cookie, id));

describe('saving the draft', () => {
  it('writes the changed sections, each at its next version', async () => {
    const before = await read();
    const res = noted(await save([section('chief_complaint', 'ألم ضرس'), section('plan', 'حشوة')]));
    expect(res.sections).toEqual([
      { linkId: 'chief_complaint', text: 'ألم ضرس', version: 1, copiedFrom: null },
      { linkId: 'plan', text: 'حشوة', version: 1, copiedFrom: null },
    ]);
    const after = await read();
    expect(after.version).toBe(before.version + 1);
    expect([after.version, after.updatedAt]).toEqual([res.version, res.updatedAt]);
    expect(after.empty).toBe(false);
    expect(textOf(after, 'chief_complaint')).toBe('ألم ضرس');
    expect(textOf(after, 'assessment')).toBe('');
  });

  it('audits keys and versions and signals the visit’s version, never a text', async () => {
    const rows = await clinicalAudit(w.clinic.clinicId, 'clinical.note_saved');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ actorId: doctor.userId, targetId: id });
    expect(rows[0]?.data).toEqual({ patientId, sections: ['chief_complaint:1', 'plan:1'] });
    const signals = (await outboxOf(w.clinic.clinicId)).filter((s) =>
      s.channel.startsWith('clinical:'),
    );
    expect(signals.at(-1)?.channel).toBe(`clinical:${w.clinic.clinicId}:${id}`);
    expect(RealtimeSignal.parse(signals.at(-1)?.payload)).toEqual({
      kind: 'clinical.visit',
      visitId: id,
      version: (await read()).version,
    });
  });

  it('keeps a text that was written over, not one that was continued', async () => {
    noted(await save([section('chief_complaint', 'ألم ضرس سفلي', 1)]));
    expect(await revisionsOf(id)).toEqual([]);
    noted(await save([section('chief_complaint', 'ألم لثة', 2)]));
    noted(await save([section('chief_complaint', '', 3)]));
    expect((await revisionsOf(id)).map((r) => [r.linkId, r.version, r.text])).toEqual([
      ['chief_complaint', 2, 'ألم ضرس سفلي'],
      ['chief_complaint', 3, 'ألم لثة'],
    ]);
    noted(await save([section('chief_complaint', 'ألم ضرس', 4)]));
  });
});

describe('a section changed elsewhere since (criterion 31)', () => {
  it('answers 409 with the server’s text, and saves the other sections', async () => {
    const viewed = await views();
    const res = await save([section('plan', 'قلع', 0), section('assessment', 'تسوس')]);
    expect(res.statusCode).toBe(409);
    const { error } = ErrorEnvelope.parse(res.json());
    expect(error.code).toBe('stale_visit');
    expect(error.conflicts).toEqual([
      {
        linkId: 'plan',
        server: {
          text: 'حشوة',
          version: 1,
          savedAt: expect.any(String) as string,
          byName: (await read()).doctor.name,
          dentalRecords: [],
        },
      },
    ]);
    expect(error.savedSections).toEqual([
      { linkId: 'assessment', text: 'تسوس', version: 1, copiedFrom: null },
    ]);
    // The answer carried note text: one read row (criterion 28), beside the one `read` above wrote.
    const rows = (await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed')).slice(viewed);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      actorId: doctor.userId,
      targetId: patientId,
      data: { visitId: id, branchId: w.clinic.branchId, roles: ['doctor'] },
    });
    const after = await read();
    expect(textOf(after, 'plan')).toBe('حشوة');
    expect(textOf(after, 'assessment')).toBe('تسوس');
  });

  it('is settled by saving over the server’s version', async () => {
    const res = noted(await save([section('plan', 'قلع', 1)]));
    expect(res.sections).toEqual([{ linkId: 'plan', text: 'قلع', version: 2, copiedFrom: null }]);
  });

  it('is no conflict when the text is the server’s already, and moves nothing', async () => {
    const before = await read();
    const res = noted(await save([section('plan', 'قلع', 0)]));
    expect(res.sections).toEqual([{ linkId: 'plan', text: 'قلع', version: 2, copiedFrom: null }]);
    expect((await read()).version).toBe(before.version);
  });

  it('lets one of two saves at the same moment win', async () => {
    const results = await Promise.all([
      save([section('examination', 'أول')]),
      save([section('examination', 'ثانٍ')]),
    ]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    const rows = (await sectionRows(id)).filter((r) => r.linkId === 'examination');
    expect(rows.map((r) => r.version)).toEqual([1]);
  });
});

describe('a repeated command', () => {
  it('answers the same and writes once', async () => {
    const commandId = randomUUID();
    const sections = [section('present_illness', 'منذ يومين')];
    const first = noted(await save(sections, commandId));
    const { version } = await read();
    expect(noted(await save(sections, commandId)).sections).toEqual(first.sections);
    expect((await read()).version).toBe(version);
    const changed = await save([section('present_illness', 'منذ أسبوع', 1)], commandId);
    expect([changed.statusCode, errorOf(changed).code]).toEqual([409, 'command_id_taken']);
  });

  it('answers the same conflict again', async () => {
    const commandId = randomUUID();
    const sections = [section('plan', 'أخرى', 0), section('follow_up_advice', 'بعد أسبوع')];
    const codes: unknown[] = [];
    const viewed = await views();
    for (let i = 0; i < 2; i += 1) {
      const res = await save(sections, commandId);
      expect(res.statusCode).toBe(409);
      const { error } = ErrorEnvelope.parse(res.json());
      codes.push([error.code, error.conflicts, error.savedSections]);
    }
    expect(codes[1]).toEqual(codes[0]);
    expect(await views()).toBe(viewed + 2);
  });

  it('refuses an id that opened a visit', async () => {
    const commandId = randomUUID();
    const body = { commandId, patientId, visitTypeId: w.typeId, branchId: w.clinic.branchId };
    visited(await openOf(w, doctor.cookie, body));
    const res = await save([section('plan', 'س', 2)], commandId);
    expect([res.statusCode, errorOf(res).code]).toEqual([409, 'command_id_taken']);
  });
});

describe('refusals', () => {
  it('names an unknown section and a text over the template’s limit, writing nothing', async () => {
    const before = await read();
    const res = await save([
      section('home_care', 'س'),
      section('assessment', 'س'.repeat(4001), 1),
      section('plan', 'سليم', 2),
    ]);
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({
      error: {
        code: 'validation_failed',
        details: [
          { path: 'body.sections.0.linkId', reason: 'unknown_link_id' },
          { path: 'body.sections.1.text', reason: 'section_too_long' },
        ],
      },
    });
    expect(await read()).toEqual(before);
  });

  it('refuses a section sent twice, an empty save and a NUL character', async () => {
    for (const sections of [
      [section('plan', 'أ', 2), section('plan', 'ب', 2)],
      [],
      [section('plan', 'أ\u0000', 2)],
    ]) {
      expect((await save(sections)).statusCode).toBe(400);
    }
  });

  it('refuses another doctor (403), a reader without the key and an unknown visit', async () => {
    const res = await saveOf(w, other.cookie, id, [section('plan', 'لغيره', 2)]);
    expect([res.statusCode, errorOf(res).code]).toEqual([403, 'forbidden']);
    expect((await saveOf(w, w.desk.cookie, id, [section('plan', 'س', 2)])).statusCode).toBe(403);
    const none = await saveOf(w, doctor.cookie, randomUUID(), [section('plan', 'س')]);
    expect(none.statusCode).toBe(404);
  });

  it('refuses a save that waited while the visit moved to another doctor', async () => {
    const before = await sectionRows(id);
    const db = superuserDb(workerDatabaseName());
    const doctorIs = (memberId: string) => ({ doctorMemberId: memberId });
    let waiting: ReturnType<typeof save> | undefined;
    await db.transaction(async (tx) => {
      await tx.update(visit).set(doctorIs(other.membershipId)).where(eq(visit.id, id));
      waiting = save([section('plan', 'بعد النقل', 2)]);
      waiting.catch(() => undefined);
      await lockAwaited();
    });
    const res = await waiting;
    expect([res?.statusCode, res && errorOf(res).code]).toEqual([403, 'forbidden']);
    expect(await sectionRows(id)).toEqual(before);
    await db.update(visit).set(doctorIs(doctor.membershipId)).where(eq(visit.id, id));
  });

  it('refuses a signed visit, which then offers no edit', async () => {
    await signDirectly(id);
    const before = await sectionRows(id);
    const res = await save([section('plan', 'بعد التوقيع', 2)]);
    expect([res.statusCode, errorOf(res).code]).toEqual([409, 'visit_signed']);
    expect(await sectionRows(id)).toEqual(before);
    // A follow-up is booked from a signed visit too (A-07-06), and an addendum written (A-07-07).
    expect((await read()).allowed).toEqual(['add_addendum', 'book_follow_up', 'attach']);
    expect((await visitsOf(w.clinic.clinicId)).find((v) => v.id === id)?.state).toBe('signed');
  });
});
