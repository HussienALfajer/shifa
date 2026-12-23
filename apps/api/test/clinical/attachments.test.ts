// Spec A-07 criteria 2, 22, 25, 53, 54 (slice A-07-09): attaching a sent file once, to the visit of the
// patient in the room, a named one or the chart; a file joining a signed visit is marked; a
// correction and a hiding with its reason, each audited by ids and codes; the owner's restore and
// the ten seconds of who hid it; a draft with a file is not empty; the timeline of visits and files
// in one order.
import { randomUUID } from 'node:crypto';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { chartId } from '../appointments/support.ts';
import { archive, registered } from '../patients/support.ts';
import { type DayWorld, dayWorld, type Member, moveTo } from '../queue/support.ts';
import { errorOf, patch } from '../scheduling/support.ts';
import {
  attached,
  attachedEarlier,
  attachNow,
  attachOf,
  changeOf,
  context,
  contextOf,
  fileFor,
  gallery,
  galleryOf,
  hideOf,
  kept,
  restoreOf,
  visitCount,
} from './attachments-support.ts';
import { timeline, timelineOf, todayOf } from './history-support.ts';
import { deleted, deleteEmptyOf, signedNow } from './signing-support.ts';
import { clinicalAudit, inRoom, openOf, visited, visitOf, visitsOf } from './support.ts';

let garage: TestGarage;
let w: DayWorld;
let doctor: Member;
let other: Member;
let assistant: Member;

beforeAll(async () => {
  garage = await startGarage();
  w = await dayWorld(2026_12_94, { storage: garage.config });
  doctor = await w.doctor();
  other = await w.doctor();
  assistant = await w.member('assistant');
  const own = [{ key: 'clinical.notes.view', granted: true }];
  const res = await patch(
    w.world.app,
    `/team/members/${w.clinic.ownerMembershipId}`,
    { permissions: own },
    w.owner,
  );
  if (res.statusCode !== 200) throw new Error(`owner: ${res.body}`);
  await moveTo(w, '08:40');
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

const newChart = () => chartId(w.world, w.clinic);
const open = async (patientId: string, m = doctor) =>
  visited(
    await openOf(w, m.cookie, { patientId, visitTypeId: w.typeId, branchId: w.clinic.branchId }),
  );
const list = async (cookie: string, chart: string, query = '') =>
  gallery(await galleryOf(w, cookie, chart, query));
const read = async (id: string, m = doctor) => visited(await visitOf(w, m.cookie, id));
const audit = async (event: string, id: string) =>
  (await clinicalAudit(w.clinic.clinicId, `clinical.attachment_${event}`))
    .filter((r) => r.targetId === id)
    .map((r) => r.data);

describe('attaching', () => {
  it('to the visit of the patient in the room, with what the file is', async () => {
    const v = await inRoom(w, doctor, '09:00');
    const before = context(await contextOf(w, w.desk.cookie, v.patientId));
    // Reception reads no visit: today's by its id alone.
    expect(before.visits).toEqual([{ id: v.visitId, startedAt: null, doctorName: null }]);
    const fileId = await fileFor(w, w.desk.cookie, v.patientId);
    const mine = attached(await attachOf(w, w.desk.cookie, v.patientId, { fileId }));
    expect(mine).toMatchObject({
      type: 'lab_result',
      paperDate: '2026-12-01',
      fileName: 'ورقة.png',
      mime: 'image/png',
      width: 60,
      height: 40,
      uploadedBy: { memberId: w.desk.membershipId },
      afterSigning: false,
      hidden: null,
      allowed: ['edit_attachment', 'hide_attachment'],
      version: 1,
    });
    expect((await kept(mine.id))?.visitId).toBe(v.visitId);
    const visit = await read(v.visitId);
    expect(visit.attachments.map((a) => [a.id, a.visitId])).toEqual([[mine.id, v.visitId]]);
    expect(visit.empty).toBe(false);
    expect(await audit('added', mine.id)).toEqual([
      {
        patientId: v.patientId,
        type: 'lab_result',
        paperDate: '2026-12-01',
        visitId: v.visitId,
        afterSigning: false,
      },
    ]);
    const after = context(await contextOf(w, doctor.cookie, v.patientId));
    expect(after.todayCount).toBe(before.todayCount + 1);
    expect(after.visits[0]).toMatchObject({ id: v.visitId });
    expect(after.visits[0]?.doctorName).not.toBeNull();
  });

  it('opens the visit when the patient in the room has none (criterion 2)', async () => {
    const v = await inRoom(w, doctor, '09:20');
    expect(deleted(await deleteEmptyOf(w, doctor.cookie, [v.visitId]))).toBe(1);
    const fileId = await fileFor(w, assistant.cookie, v.patientId);
    const mine = attached(await attachOf(w, assistant.cookie, v.patientId, { fileId }));
    const rows = await visitsOf(w.clinic.clinicId, v.appointmentId);
    const [standing] = rows.filter((r) => r.discardedAt === null);
    expect(standing?.id).toBeDefined();
    expect(mine.visitId).toBe(standing?.id);
  });

  it('to the chart alone when asked, or when the patient is in no room', async () => {
    const chart = await newChart();
    const fileId = await fileFor(w, doctor.cookie, chart, 'pdf');
    const mine = attached(await attachOf(w, doctor.cookie, chart, { fileId }));
    expect(mine).toMatchObject({ visitId: null, mime: 'application/pdf', pages: 3, width: null });
    expect(await visitCount(chart)).toBe(0);
    const v = await inRoom(w, doctor, '09:40');
    expect((await attachNow(w, doctor.cookie, v.patientId)).visitId).toBeNull();
  });

  it('once: the same command answers the same, its file and its id serve nothing else', async () => {
    const chart = await newChart();
    const fileId = await fileFor(w, doctor.cookie, chart);
    const body = { commandId: randomUUID(), fileId, visitId: null };
    const first = attached(await attachOf(w, doctor.cookie, chart, body));
    expect(attached(await attachOf(w, doctor.cookie, chart, body))).toEqual(first);
    const changed = await attachOf(w, doctor.cookie, chart, { ...body, type: 'photo' });
    expect([changed.statusCode, errorOf(changed).code]).toEqual([409, 'command_id_taken']);
    const again = await attachOf(w, doctor.cookie, chart, { fileId, visitId: null });
    expect([again.statusCode, errorOf(again).code]).toEqual([404, 'file_not_found']);
    expect((await list(doctor.cookie, chart)).items).toHaveLength(1);
  });

  it('refuses another’s file, one for another chart, a date to come and a visit not of the chart', async () => {
    const [chart, second] = [await newChart(), await newChart()];
    const fileId = await fileFor(w, doctor.cookie, chart);
    const visit = await open(second);
    const attempts = [
      [other.cookie, chart, {}, 404, 'file_not_found'],
      [doctor.cookie, second, {}, 404, 'file_not_found'],
      [doctor.cookie, chart, { visitId: visit.id }, 404, 'not_found'],
      [doctor.cookie, chart, { paperDate: addDays(todayOf(w), 1) }, 400, 'validation_failed'],
      [doctor.cookie, chart, { paperDate: '1899-12-31' }, 400, 'validation_failed'],
      [doctor.cookie, randomUUID(), {}, 404, 'not_found'],
    ] as const;
    for (const [cookie, patientId, extra, status, code] of attempts) {
      const res = await attachOf(w, cookie, patientId, { fileId, visitId: null, ...extra });
      expect([res.statusCode, errorOf(res).code]).toEqual([status, code]);
    }
    // Nothing above used the file up.
    const today = { fileId, visitId: null, paperDate: todayOf(w) };
    attached(await attachOf(w, doctor.cookie, chart, today));
  });

  it('to a signed visit, marked; the note and the visit’s version stay', async () => {
    const chart = await newChart();
    const visit = await open(chart);
    const before = await attachNow(w, doctor.cookie, chart, { visitId: visit.id });
    const signed = await signedNow(w, doctor.cookie, visit.id);
    const late = await attachNow(w, assistant.cookie, chart, { visitId: visit.id });
    expect([before.afterSigning, late.afterSigning]).toEqual([false, true]);
    const after = await read(visit.id);
    expect(after.version).toBe(signed.version);
    expect(new Map(after.attachments.map((a) => [a.id, a.afterSigning]))).toEqual(
      new Map([
        [before.id, false],
        [late.id, true],
      ]),
    );
  });
});

describe('an archived chart', () => {
  it('shows its files and takes no write', async () => {
    const { id: chart, updatedAt } = await registered(w.world, w.owner);
    const mine = await attachNow(w, doctor.cookie, chart);
    const fileId = await fileFor(w, doctor.cookie, chart);
    expect((await archive(w.world, w.owner, chart, updatedAt)).statusCode).toBe(200);
    const body = await list(doctor.cookie, chart);
    expect(body.allowed).toEqual([]);
    expect(body.items.map((a) => a.allowed)).toEqual([[]]);
    for (const res of [
      await attachOf(w, doctor.cookie, chart, { fileId, visitId: null }),
      await changeOf(w, doctor.cookie, mine.id, { expectVersion: 1, type: 'photo' }),
      await hideOf(w, doctor.cookie, mine.id),
    ]) {
      expect([res.statusCode, errorOf(res).code]).toEqual([409, 'patient_archived']);
    }
  });
});

describe('correcting', () => {
  it('by who attached it or a doctor of the patient, from the version read', async () => {
    const chart = await newChart();
    const visit = await open(chart);
    const mine = await attachNow(w, w.desk.cookie, chart);
    const refused = await changeOf(w, other.cookie, mine.id, { expectVersion: 1, type: 'photo' });
    expect([refused.statusCode, errorOf(refused).code]).toEqual([403, 'forbidden']);
    const change = { expectVersion: 1, type: 'film_photo', paperDate: '2026-11-30' };
    const changed = attached(await changeOf(w, w.desk.cookie, mine.id, change));
    expect(changed).toMatchObject({ type: 'film_photo', paperDate: '2026-11-30', version: 2 });
    const stale = await changeOf(w, doctor.cookie, mine.id, { expectVersion: 1, type: 'other' });
    expect([stale.statusCode, errorOf(stale).code]).toEqual([409, 'stale']);
    const moved = attached(
      await changeOf(w, doctor.cookie, mine.id, { expectVersion: 2, visitId: visit.id }),
    );
    expect(moved).toMatchObject({ visitId: visit.id, version: 3 });
    // Nothing to change writes nothing.
    const same = attached(
      await changeOf(w, doctor.cookie, mine.id, { expectVersion: 3, type: 'film_photo' }),
    );
    expect(same.version).toBe(3);
    expect(await audit('changed', mine.id)).toEqual([
      {
        patientId: chart,
        version: 2,
        typeBefore: 'lab_result',
        type: 'film_photo',
        paperDateBefore: '2026-12-01',
        paperDate: '2026-11-30',
      },
      { patientId: chart, version: 3, visitIdBefore: null, visitId: visit.id },
    ]);
  });

  it('onto a signed visit marks it and off it clears the mark, both kept in the audit', async () => {
    const chart = await newChart();
    const visit = await open(chart);
    await signedNow(w, doctor.cookie, visit.id);
    const mine = await attachNow(w, doctor.cookie, chart);
    const on = { expectVersion: 1, visitId: visit.id };
    expect(attached(await changeOf(w, doctor.cookie, mine.id, on)).afterSigning).toBe(true);
    const off = { expectVersion: 2, visitId: null };
    expect(attached(await changeOf(w, doctor.cookie, mine.id, off)).afterSigning).toBe(false);
    expect(await audit('changed', mine.id)).toMatchObject([
      { visitId: visit.id, afterSigningBefore: false, afterSigning: true },
      { visitIdBefore: visit.id, afterSigningBefore: true, afterSigning: false },
    ]);
  });

  it('off a signed visit is its uploader’s for a day, then a treating doctor’s (OD-249)', async () => {
    const chart = await newChart();
    const visit = await open(chart);
    const mine = await attachNow(w, assistant.cookie, chart, { visitId: visit.id });
    await attachedEarlier(mine.id, 25);
    // On a draft it moves freely.
    const off = { expectVersion: 1, visitId: null };
    attached(await changeOf(w, assistant.cookie, mine.id, off));
    const back = { expectVersion: 2, visitId: visit.id };
    attached(await changeOf(w, assistant.cookie, mine.id, back));
    await signedNow(w, doctor.cookie, visit.id);
    const late = await changeOf(w, assistant.cookie, mine.id, { expectVersion: 3, visitId: null });
    expect(late.statusCode).toBe(403);
    expect(errorOf(late)).toMatchObject({ accessReason: 'hide_window_passed' });
    // What it is can still be corrected.
    const typed = { expectVersion: 3, type: 'photo' };
    expect(attached(await changeOf(w, assistant.cookie, mine.id, typed)).visitId).toBe(visit.id);
    const taken = { expectVersion: 4, visitId: null };
    expect(attached(await changeOf(w, doctor.cookie, mine.id, taken)).visitId).toBeNull();
  });

  it('a form that did not show the visit takes the file off nothing', async () => {
    const chart = await newChart();
    const visit = await open(chart);
    const mine = await attachNow(w, w.desk.cookie, chart);
    await changeOf(w, doctor.cookie, mine.id, { expectVersion: 1, visitId: visit.id });
    // Reception sees no visit, and sends what it was shown.
    const { visitId, version } = (await list(w.desk.cookie, chart)).items[0] ?? {};
    expect(visitId).toBeNull();
    const sent = { expectVersion: version, type: 'photo', visitId };
    attached(await changeOf(w, w.desk.cookie, mine.id, sent));
    expect(await kept(mine.id)).toMatchObject({ type: 'photo', visitId: visit.id });
    const off = { expectVersion: 3, visitId: null };
    expect(attached(await changeOf(w, doctor.cookie, mine.id, off)).visitId).toBeNull();
  });
});

describe('hiding', () => {
  it('leaves every list but the owner’s, who restores it', async () => {
    const chart = await newChart();
    const visit = await open(chart);
    const mine = await attachNow(w, assistant.cookie, chart, { visitId: visit.id });
    const note = 'ملاحظة سرية تجريبية';
    const bare = await hideOf(w, assistant.cookie, mine.id, { reason: 'other' });
    expect([bare.statusCode, errorOf(bare).code]).toEqual([400, 'validation_failed']);
    const hidden = attached(await hideOf(w, assistant.cookie, mine.id, { reason: 'other', note }));
    expect(hidden).toMatchObject({
      hidden: { reason: 'other', note },
      allowed: ['restore_attachment'],
      version: 2,
    });
    expect(attached(await hideOf(w, assistant.cookie, mine.id)).version).toBe(2);
    for (const { cookie } of [doctor, assistant]) {
      const body = await list(cookie, chart);
      expect([body.items, body.hiddenCount, body.allowed]).toEqual([[], null, ['attach']]);
      const refused = await galleryOf(w, cookie, chart, '?includeHidden=true');
      expect(refused.statusCode).toBe(400);
    }
    const draft = await read(visit.id);
    expect([draft.attachments, draft.empty]).toEqual([[], true]);
    expect(timeline(await timelineOf(w, doctor.cookie, chart, '?type=files')).items).toEqual([]);
    const seen = await list(w.owner, chart);
    expect([seen.items, seen.hiddenCount, seen.allowed]).toEqual([[], 1, ['view_hidden']]);
    const all = await list(w.owner, chart, '?includeHidden=true');
    expect(all.items.map((a) => [a.id, a.hidden?.note, a.allowed])).toEqual([
      [mine.id, note, ['restore_attachment']],
    ]);
    // The read log tells a gallery with the hidden files from one without.
    const viewed = (await clinicalAudit(w.clinic.clinicId, 'clinical.chart_viewed'))
      .filter((r) => r.targetId === chart && String(r.data['roles']) === 'owner')
      .map((r) => r.data['hidden']);
    expect(viewed).toEqual([undefined, 'included']);
    const shown = attached(await restoreOf(w, w.owner, mine.id));
    expect([shown.hidden, shown.version]).toEqual([null, 3]);
    expect((await read(visit.id)).attachments).toHaveLength(1);
    expect(await audit('hidden', mine.id)).toEqual([
      { patientId: chart, version: 2, reason: 'other' },
    ]);
    expect(await audit('restored', mine.id)).toEqual([{ patientId: chart, version: 3 }]);
  });

  it('restored onto a visit signed without it is marked', async () => {
    const chart = await newChart();
    const visit = await open(chart);
    const mine = await attachNow(w, doctor.cookie, chart, { visitId: visit.id });
    attached(await hideOf(w, doctor.cookie, mine.id));
    w.clock.advanceBy(1_000);
    await signedNow(w, doctor.cookie, visit.id);
    expect(attached(await restoreOf(w, w.owner, mine.id)).afterSigning).toBe(true);
    expect(await audit('restored', mine.id)).toEqual([
      { patientId: chart, version: 3, afterSigning: true },
    ]);
  });

  it('is taken back within ten seconds by who hid it, no one else', async () => {
    const chart = await newChart();
    const mine = await attachNow(w, w.desk.cookie, chart);
    attached(await hideOf(w, w.desk.cookie, mine.id));
    expect((await restoreOf(w, assistant.cookie, mine.id)).statusCode).toBe(404);
    w.clock.advanceBy(9_000);
    expect(attached(await restoreOf(w, w.desk.cookie, mine.id)).hidden).toBeNull();
    attached(await hideOf(w, w.desk.cookie, mine.id));
    w.clock.advanceBy(11_000);
    const late = await restoreOf(w, w.desk.cookie, mine.id);
    expect([late.statusCode, errorOf(late).code]).toEqual([403, 'forbidden']);
  });

  it('is its uploader’s for a day, then a treating doctor’s alone', async () => {
    const chart = await newChart();
    await open(chart);
    const mine = await attachNow(w, w.desk.cookie, chart);
    await attachedEarlier(mine.id, 25);
    expect((await list(w.desk.cookie, chart)).items[0]?.allowed).toEqual(['edit_attachment']);
    const late = await hideOf(w, w.desk.cookie, mine.id);
    expect(late.statusCode).toBe(403);
    expect(errorOf(late)).toMatchObject({ code: 'forbidden', accessReason: 'hide_window_passed' });
    const untreating = await hideOf(w, other.cookie, mine.id);
    expect(errorOf(untreating)).not.toHaveProperty('accessReason');
    expect(attached(await hideOf(w, doctor.cookie, mine.id)).hidden).not.toBeNull();
  });
});

describe('a draft with only a file', () => {
  it('is kept from the deletion of empty ones, until the file is hidden', async () => {
    const chart = await newChart();
    const visit = await open(chart);
    const mine = await attachNow(w, doctor.cookie, chart, { visitId: visit.id });
    expect((await deleteEmptyOf(w, doctor.cookie, [visit.id])).statusCode).toBe(409);
    attached(await hideOf(w, doctor.cookie, mine.id));
    expect(deleted(await deleteEmptyOf(w, doctor.cookie, [visit.id]))).toBe(1);
    // Shown again it stands on the chart: its visit is gone.
    expect(attached(await restoreOf(w, doctor.cookie, mine.id)).visitId).toBeNull();
  });
});

describe('the timeline', () => {
  it('holds visits and files in one order, by page, type and doctor', async () => {
    const chart = await newChart();
    const expected: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      const m = i % 4 === 0 ? other : doctor;
      const visitId = (await open(chart, m)).id;
      expected.unshift(visitId);
      w.clock.advanceBy(1_000);
      expected.unshift((await attachNow(w, assistant.cookie, chart, { visitId })).id);
      w.clock.advanceBy(1_000);
    }
    const pages = async (query: string) => {
      const ids: (string | undefined)[] = [];
      const sizes: number[] = [];
      let before = '';
      do {
        const page = timeline(await timelineOf(w, doctor.cookie, chart, `?${query}${before}`));
        ids.push(...page.items.map((i) => i.visit?.visitId ?? i.attachment?.id));
        sizes.push(page.items.length);
        before = page.next === null ? '' : `&before=${encodeURIComponent(page.next)}`;
      } while (before !== '');
      return { ids, sizes };
    };
    const all = await pages('');
    expect(all.ids).toEqual(expected);
    expect(all.sizes.length).toBeGreaterThan(1);
    expect((await pages('type=files')).ids).toEqual(expected.filter((_, i) => i % 2 === 0));
    expect((await pages('type=visits')).ids).toEqual(expected.filter((_, i) => i % 2 === 1));
    // A doctor's: their visits and the files of those.
    const byOther = await pages(`doctorId=${other.membershipId}`);
    expect(byOther.ids).toEqual(expected.filter((_, i) => Math.floor(i / 2) % 4 === 3));
  }, 60_000);
});
