// Spec B-01a, Edge cases (slice B-01-03; docs/architecture/dental-chart.md, «A merge of charts»):
// both charts' histories are in the kept one; the teeth they disagree on are asked about, only a
// dentist answers, both may stay, and the answer is recorded, undone and corrected as anything else.

import { randomUUID } from 'node:crypto';
import type { Mouth as MouthView } from '@shifa/contracts';
import { toothMerge } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { mouthOf as built, questionsOf, type ToothEvent } from '@shifa/dental-chart';
import { asc, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { merged } from '../patients/merge-support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { signedNow } from './signing-support.ts';
import {
  add,
  ask,
  at,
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
let other: Member;
let helper: { cookie: string };

beforeAll(async () => {
  w = await dayWorld(2028_03_02);
  doctor = await dentist(w);
  other = await dentist(w);
  helper = await chartAssistant(w);
  await dentalPack(w, true);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const read = async (d: { patientId: string; visitId?: string }, cookie = doctor.cookie) =>
  mouth(await mouthOf(w, cookie, d.patientId, d.visitId));
const mergeInto = (keep: { patientId: string }, left: { patientId: string }) =>
  merged(w.world, w.owner, keep.patientId, left.patientId);
const mergeRows = (visitIds: string[]) =>
  superuserDb(workerDatabaseName())
    .select()
    .from(toothMerge)
    .where(inArray(toothMerge.visitId, visitIds))
    .orderBy(asc(toothMerge.mergedAt));
const settle = (tooth: number, version: number, keep: string[], body = {}) => {
  const said = tooth === 0 ? { keep, ...body } : { tooth, keep, ...body };
  const recordId = randomUUID();
  return { recordId, sent: ask('settle', recordId, tooth, version, said) };
};

/** The mouth a screen makes of the answer, with the package the server uses. */
function rebuilt(view: MouthView) {
  const all = [
    ...view.records.map((r) => ({ ...r, subject: 'tooth' as const })),
    ...view.notes.map((r) => ({ ...r, subject: 'note' as const, beside: false, area: null })),
    ...view.diagnoses.map((r) => ({
      ...r,
      subject: 'diagnosis' as const,
      beside: false,
      area: null,
    })),
    ...view.dentitions.map((r) => ({
      ...r,
      subject: 'dentition' as const,
      tooth: null,
      beside: false,
      area: null,
    })),
    ...view.settlements.map((r) => ({
      ...r,
      subject: 'settled' as const,
      beside: false,
      area: null,
    })),
  ];
  const events = all
    .flatMap(({ subject, id, tooth, beside, area, events: own }) =>
      own.map(({ end, undoes, order, ...e }) => {
        const said = e.kind === 'ended' ? { end } : e.kind === 'undone' ? { undoes } : {};
        const values = 'values' in e ? e.values : {};
        const event = { values, ...e, ...said, subject, recordId: id, tooth, beside, area };
        return { order, event: event as unknown as ToothEvent };
      }),
    )
    .toSorted((a, b) => a.order - b.order)
    .map((e) => e.event);
  const merges = view.merges.map((m) => ({
    kept: new Set(m.kept),
    other: new Set(m.other),
    last: m.lastEventId,
  }));
  return built(events, view.ageYears, merges);
}
const asked = (view: MouthView) =>
  questionsOf(rebuilt(view)).flatMap(({ tooth, charts, same }) =>
    same ? [] : [{ tooth, charts }],
  );

/** Two charts: both with 16 (apart), both with the same on 26, and one tooth each of their own. */
async function twoCharts() {
  const [keep, left] = [await draftOf(w, doctor), await draftOf(w, other)];
  const crown = add('crown', 16, 0);
  const caries = add('caries', 16, 0, { surfaces: ['M'] });
  const same = [add('missing', 26, 0), add('missing', 26, 0)] as const;
  const [ours, theirs] = [add('watch', 11, 0), add('watch', 21, 0)];
  await wrote(w, doctor.cookie, keep.visitId, crown.sent, same[0].sent, ours.sent);
  await wrote(w, other.cookie, left.visitId, caries.sent, same[1].sent, theirs.sent);
  return { keep, left, crown, caries, same, ours, theirs };
}

describe('a merge of two charts that both have teeth', () => {
  it('asks about the teeth they disagree on, and only those; the screen’s mouth asks the same', async () => {
    const { keep, left, crown, caries } = await twoCharts();
    await mergeInto(keep, left);
    const body = await read(keep);
    expect(body.records).toHaveLength(6);
    expect(body.versions).toEqual(at([11, 1], [16, 2], [21, 1], [26, 2]));
    expect(body.settle).toEqual([{ tooth: 16, charts: [[crown.recordId], [caries.recordId]] }]);
    expect(body.merges).toMatchObject([{ kept: [keep.visitId], other: [left.visitId] }]);
    expect(asked(body)).toEqual(body.settle);
    expect(new Map(body.versions.map((v) => [v.tooth, v.version]))).toEqual(rebuilt(body).versions);
  });

  it('is kept with the visits of both and audited, naming no tooth', async () => {
    const { keep, left } = await twoCharts();
    await signedNow(w, other.cookie, left.visitId);
    await mergeInto(keep, left);
    const rows = await mergeRows([keep.visitId, left.visitId]);
    expect(new Set(rows.map((r) => [r.visitId, r.kept].join(' ')))).toEqual(
      new Set([`${keep.visitId} true`, `${left.visitId} false`]),
    );
    const last = [...(await eventRows(keep.visitId)), ...(await eventRows(left.visitId))].map((e) =>
      e.writtenAt.getTime(),
    );
    expect(rows[0]?.mergedAt.getTime()).toBeGreaterThan(Math.max(...last));
    const [audit] = (await dentalAudit(w.clinic.clinicId, 'dental.chart_merged')).filter(
      (r) => r.targetId === keep.patientId,
    );
    expect(audit?.data).toEqual({
      patientId: keep.patientId,
      fromPatientId: left.patientId,
      mergeId: rows[0]?.mergeId,
      visits: 1,
      otherVisits: 1,
    });
  });

  it('where one of them has no teeth, asks nothing and keeps nothing of it', async () => {
    const [keep, left] = [await draftOf(w, doctor), await draftOf(w, other)];
    await wrote(w, other.cookie, left.visitId, add('crown', 16, 0).sent);
    await mergeInto(keep, left);
    expect(await mergeRows([keep.visitId, left.visitId])).toEqual([]);
    expect(await read(keep)).toMatchObject({ settle: [], merges: [], records: [{ tooth: 16 }] });
  });
});

describe('the dentist’s answer', () => {
  it('keeps one: the other ends with nothing in its place, and is still read', async () => {
    const { keep, left, crown, caries } = await twoCharts();
    await mergeInto(keep, left);
    const { recordId, sent } = settle(16, 2, [crown.recordId]);
    const result = await wrote(w, doctor.cookie, keep.visitId, sent);
    expect(result.applied).toEqual([
      { commandId: sent.commandId, teeth: [16], charges: [], consent: null },
    ]);
    expect(result.mouth).toMatchObject({ settle: [], settlements: [{ id: recordId, tooth: 16 }] });
    const body = await read(keep);
    const end = body.records.find((r) => r.id === caries.recordId)?.ended;
    expect(end).toMatchObject({ how: 'replaced', byRecordId: null });
    expect(body.versions).toContainEqual({ tooth: 16, version: 4 });
    expect(asked(body)).toEqual([]);
    const again = settle(16, 4, [caries.recordId]).sent;
    expect(await refusedAs(w, doctor.cookie, keep.visitId, again)).toEqual([
      'impossible',
      'nothing_to_settle',
    ]);
  });

  it('keeps both, and says so; undone in its visit, it is asked again', async () => {
    const { keep, left, crown, caries } = await twoCharts();
    await mergeInto(keep, left);
    const both = settle(16, 2, [crown.recordId, caries.recordId]);
    await wrote(w, doctor.cookie, keep.visitId, both.sent);
    const body = await read(keep);
    expect(body.settle).toEqual([]);
    expect(body.records.filter((r) => r.tooth === 16).map((r) => r.ended)).toEqual([null, null]);
    await wrote(w, doctor.cookie, keep.visitId, ask('undo', both.recordId, 16, 3));
    expect((await read(keep)).settle.map((q) => q.tooth)).toEqual([16]);
  });

  it('after the signing is ended as wrong, and all it ended is there again', async () => {
    const { keep, left, crown } = await twoCharts();
    await mergeInto(keep, left);
    const answer = settle(16, 2, [crown.recordId]);
    await wrote(w, doctor.cookie, keep.visitId, answer.sent);
    await signedNow(w, doctor.cookie, keep.visitId);
    const next = await draftOf(w, doctor, keep.patientId);
    const before = await read(next);
    expect(before.settlements.map((s) => s.allowed)).toEqual([['mark_wrong']]);
    const wrong = ask('mark_wrong', answer.recordId, 16, 4, { wrongReason: 'خلط بين الصورتين' });
    await wrote(w, doctor.cookie, next.visitId, wrong);
    const body = await read(next);
    expect(body.settle.map((q) => q.tooth)).toEqual([16]);
    expect(body.records.filter((r) => r.ended)).toEqual([]);
    expect(asked(body)).toEqual(body.settle);
  });

  it('is not the assistant’s, who sees the question; an answer on an old mouth is stale', async () => {
    const { keep, left, crown } = await twoCharts();
    await mergeInto(keep, left);
    expect((await read(keep, helper.cookie)).settle).toHaveLength(1);
    const { sent } = settle(16, 2, [crown.recordId]);
    expect(await refusedAs(w, helper.cookie, keep.visitId, sent)).toEqual(['forbidden', null]);
    const old = settle(16, 1, [crown.recordId]).sent;
    expect(await refusedAs(w, doctor.cookie, keep.visitId, old)).toEqual(['stale_tooth', null]);
  });

  it('keeps nothing the question does not hold', async () => {
    const { keep, left, ours } = await twoCharts();
    await mergeInto(keep, left);
    const { sent } = settle(16, 2, [ours.recordId]);
    expect(await refusedAs(w, doctor.cookie, keep.visitId, sent)).toEqual([
      'impossible',
      'unknown_record',
    ]);
  });

  it('about which teeth stand is of the whole mouth', async () => {
    const [keep, left] = [await draftOf(w, doctor), await draftOf(w, other)];
    const say = (dentition: string, milkTeeth: number[]) =>
      ask('dentition', randomUUID(), 0, 0, { dentition, milkTeeth });
    const [permanent, mixed] = [say('permanent', []), say('mixed', [55, 65])];
    await wrote(w, doctor.cookie, keep.visitId, permanent);
    await wrote(w, other.cookie, left.visitId, mixed);
    await mergeInto(keep, left);
    const body = await read(keep);
    expect(body.settle).toEqual([
      { tooth: 0, charts: [[permanent['recordId']], [mixed['recordId']]] },
    ]);
    const { sent } = settle(0, 2, [String(mixed['recordId'])]);
    const { mouth: part } = await wrote(w, doctor.cookie, keep.visitId, sent);
    expect(part).toMatchObject({ dentition: 'mixed', milkTeeth: [55, 65], settle: [] });
  });
});

describe('what goes on after a merge', () => {
  it('a write on another tooth is a read too: its answer tells what the charts disagree on', async () => {
    const { keep, left } = await twoCharts();
    await mergeInto(keep, left);
    const { mouth: part } = await wrote(w, helper.cookie, keep.visitId, add('watch', 36, 0).sent);
    expect(part.settle.map((q) => q.tooth)).toEqual([16]);
    const views = await dentalAudit(w.clinic.clinicId, 'dental.chart_viewed');
    expect(views.filter((r) => r.targetId === keep.patientId)).toHaveLength(1);
  });

  it('other commands are written, and one that ends what one side had leaves no question', async () => {
    const { keep, left, caries } = await twoCharts();
    await mergeInto(keep, left);
    const wrong = ask('mark_wrong', caries.recordId, 16, 2, { wrongReason: 'ملف شخص آخر' });
    const { mouth: part } = await wrote(w, doctor.cookie, keep.visitId, wrong);
    expect(part.settle).toEqual([]);
  });

  it('a command made before it, on a tooth the other chart had too, is stale', async () => {
    const { keep, left, crown } = await twoCharts();
    await mergeInto(keep, left);
    const late = {
      ...ask('change', crown.recordId, 16, 1, { detail: 'emax' }),
      after: [crown.sent.commandId],
    };
    const result = written(await writeOf(w, doctor.cookie, keep.visitId, [late]));
    expect(result.refused).toMatchObject([{ code: 'stale_tooth', teeth: [16] }]);
    expect(result.mouth.settle.map((q) => q.tooth)).toEqual([16]);
    // On a tooth of its own chart alone, it is written.
    const said = note(11, 1, 'للمراقبة').sent;
    await wrote(w, doctor.cookie, keep.visitId, said);
  });

  it('a second merge asks with the records of three charts, each apart', async () => {
    const { keep: middle, left, crown, caries } = await twoCharts();
    const last = await draftOf(w, doctor);
    const veneer = add('veneer', 16, 0);
    await wrote(w, doctor.cookie, last.visitId, veneer.sent);
    await mergeInto(middle, left);
    await mergeInto(last, middle);
    const body = await read(last);
    expect(body.merges).toHaveLength(2);
    expect(body.settle).toHaveLength(1);
    expect(new Set(body.settle[0]?.charts.map((c) => c.join()))).toEqual(
      new Set([veneer.recordId, crown.recordId, caries.recordId]),
    );
    expect(body.settle[0]?.charts[0]).toEqual([veneer.recordId]);
    expect(asked(body)).toEqual(body.settle);
    const { sent } = settle(16, 3, [caries.recordId]);
    const { mouth: part } = await wrote(w, doctor.cookie, last.visitId, sent);
    expect(part.settle).toEqual([]);
  });

  it('the first record taken off again leaves the screen’s mouth and the server’s alike', async () => {
    const { keep, left, theirs } = await twoCharts();
    // The last event of both charts is of a record nobody sees any more.
    await wrote(w, other.cookie, left.visitId, ask('remove', theirs.recordId, 21, 1));
    await mergeInto(keep, left);
    const body = await read(keep);
    expect(asked(body)).toEqual(body.settle);
    expect(body.settle.map((q) => q.tooth)).toEqual([16]);
  });

  it('a write under way while the charts are merged is in one of them, whole', async () => {
    const { keep, left } = await twoCharts();
    const sent = add('caries', 36, 0, { surfaces: ['O'] });
    const [, answer] = await Promise.all([
      mergeInto(keep, left),
      writeOf(w, other.cookie, left.visitId, [sent.sent]),
    ]);
    const body = await read(keep);
    expect(written(answer).applied).toHaveLength(1);
    expect(body.records.map((r) => r.id)).toContain(sent.recordId);
    expect(asked(body)).toEqual(body.settle);
  });
});
