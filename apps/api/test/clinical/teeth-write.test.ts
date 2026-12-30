// Spec B-01a criteria 3, 4, 12–16, 20 (slice B-01-02; the B-01 screen contract's «The mouth in the
// visit» rows): a dentist records on the mouth in their draft visit; each command is applied whole
// or refused with its reason, a repeat is answered as the first time, and two who write on one tooth
// never overwrite each other. What each rule allows is packages/dental-chart's own tests.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { signedNow, signOf } from './signing-support.ts';
import { noted, saveOf, section, visited, visitOf } from './support.ts';
import {
  add,
  ask,
  at,
  dentalAudit,
  dentalPack,
  dentist,
  draftOf,
  eventRows,
  keptCommands,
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

beforeAll(async () => {
  w = await dayWorld(2027_01_01);
  doctor = await dentist(w);
  other = await dentist(w);
  await dentalPack(w, true);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const tenantId = () => w.clinic.clinicId;
const signals = async (id: string) => visited(await visitOf(w, doctor.cookie, id)).version;

/** Nothing of what these tests record was charged. */
const UNCHARGED = { charges: [], consent: null };

describe('recording (criteria 3, 12, 16)', () => {
  it('a caries, a plan and the plan done today: the mouth, its versions and the visit’s', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const before = await signals(visitId);
    const caries = add('caries', 46, 0, { surfaces: ['O', 'D'], detail: 'deep' });
    const crown = add('crown', 16, 0, { status: 'planned' });
    const first = await wrote(w, doctor.cookie, visitId, caries.sent, crown.sent);
    expect(first.applied).toEqual([
      { commandId: caries.sent.commandId, teeth: [46], ...UNCHARGED },
      { commandId: crown.sent.commandId, teeth: [16], ...UNCHARGED },
    ]);
    expect(first.visit).toMatchObject({ version: before + 1, writtenOn: before });
    expect(first.mouth.versions).toEqual(at([16, 1], [46, 1]));
    expect(first.mouth.records.map((r) => [r.id, r.item, r.status, r.surfaces])).toEqual([
      [caries.recordId, 'caries', 'finding', ['O', 'D']],
      [crown.recordId, 'crown', 'planned', []],
    ]);

    const done = await wrote(w, doctor.cookie, visitId, ask('mark_done', crown.recordId, 16, 1));
    expect(done.mouth.records).toMatchObject([
      {
        id: crown.recordId,
        version: 2,
        status: 'done_here',
        events: [{}, { kind: 'marked_done' }],
      },
    ]);
    const body = mouth(await mouthOf(w, doctor.cookie, patientId, visitId));
    expect(body.records).toHaveLength(2);
    expect(body.versions).toEqual(at([16, 2], [46, 1]));
    expect(body.writing).toMatchObject({ visitId, by: 'dentist' });
    expect(body.records[0]?.allowed).toEqual(['change', 'remove']);
    expect(body.records[0]).toMatchObject({ visitId, visitState: 'draft', visitCancelled: false });
    expect(body.records.map((r) => r.recordedByName)).not.toContain(null);
  });

  it('a treatment over a caries names what ends, or is refused with it; a note and a diagnosis', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const caries = add('caries', 36, 0, { surfaces: ['O'] });
    await wrote(w, doctor.cookie, visitId, caries.sent);
    const filling = add('filling', 36, 1, { surfaces: ['O'], status: 'done_here' });
    const { refused, mouth: part } = written(
      await writeOf(w, doctor.cookie, visitId, [filling.sent]),
    );
    expect(refused).toMatchObject([{ code: 'would_end', recordIds: [caries.recordId] }]);
    expect(part.records.map((r) => r.id)).toEqual([caries.recordId]);
    const said = note(36, 3, 'ألم عند البارد');
    const pulp = randomUUID();
    const result = await wrote(
      w,
      doctor.cookie,
      visitId,
      { ...filling.sent, commandId: randomUUID(), ends: [caries.recordId] },
      said.sent,
      ask('diagnosis', pulp, 36, 4, { tooth: 36, diagnosisKind: 'pulp', text: 'التهاب لب ردود' }),
    );
    expect(result.mouth.records.find((r) => r.id === caries.recordId)?.ended).toMatchObject({
      byRecordId: filling.recordId,
    });
    const body = mouth(await mouthOf(w, doctor.cookie, patientId, visitId));
    expect(body.notes).toMatchObject([{ id: said.recordId, tooth: 36, text: 'ألم عند البارد' }]);
    expect(body.diagnoses).toMatchObject([{ id: pulp, kind: 'pulp', text: 'التهاب لب ردود' }]);
  });

  it('a bridge is one group; an area; the teeth that stand', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const missing = add('missing', 25, 0);
    await wrote(w, doctor.cookie, visitId, missing.sent);
    const groupId = randomUUID();
    const unit = (tooth: number, role: string) => ({ recordId: randomUUID(), tooth, role });
    const bridge = {
      ...ask('add', '', 24, 0),
      recordId: undefined,
      item: 'bridge',
      groupId,
      status: 'planned',
      baseVersions: at([24, 0], [25, 1], [26, 0]),
      parts: [unit(24, 'abutment'), unit(25, 'pontic'), unit(26, 'abutment')],
    };
    const teeth = ask('dentition', randomUUID(), 0, 0, { dentition: 'permanent', milkTeeth: [] });
    const result = await wrote(w, doctor.cookie, visitId, bridge, teeth);
    expect(result.applied[0]?.teeth).toEqual([24, 25, 26]);
    const body = mouth(await mouthOf(w, doctor.cookie, patientId));
    expect(body.records.filter((r) => r.groupId === groupId).map((r) => r.role)).toEqual([
      'abutment',
      'pontic',
      'abutment',
    ]);
    expect(body).toMatchObject({ dentition: 'permanent', dentitionBy: 'dentist' });
    expect(body.writing).toBeNull();
    expect(body.records.flatMap((r) => r.allowed)).toEqual([]);
  });

  it('audits ids and counts, never a tooth, an item or a word; signals the visit', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const caries = add('caries', 47, 0, { surfaces: ['O'], detailText: 'حول الحشوة القديمة' });
    const { visit } = await wrote(w, doctor.cookie, visitId, caries.sent);
    const [row] = (await dentalAudit(tenantId(), 'dental.chart_written')).filter(
      (r) => r.targetId === visitId,
    );
    expect(row?.data).toEqual({
      patientId,
      by: 'dentist',
      version: visit.version,
      commands: 1,
      records: [caries.recordId],
      recordCount: 1,
    });
  });
});

describe('a refusal (criteria 13, 14, 16)', () => {
  it('says why, writes nothing of its command and does not stop the others', async () => {
    const { visitId } = await draftOf(w, doctor);
    const version = await signals(visitId);
    const gone = add('missing', 11, 0);
    const crown = add('crown', 11, 1, { status: 'planned' });
    const fine = add('caries', 12, 0, { surfaces: ['M'] });
    const result = written(
      await writeOf(w, doctor.cookie, visitId, [gone.sent, crown.sent, fine.sent]),
    );
    expect(result.applied.map((a) => a.commandId)).toEqual([
      gone.sent.commandId,
      fine.sent.commandId,
    ]);
    expect(result.refused).toMatchObject([
      { commandId: crown.sent.commandId, code: 'impossible', reason: 'plan_replacement_first' },
    ]);
    expect((await eventRows(visitId)).map((e) => e.commandId)).toEqual([
      gone.sent.commandId,
      fine.sent.commandId,
    ]);
    expect(result.visit.version).toBe(version + 1);
  });

  it('a request of refusals only leaves the visit as it was', async () => {
    const { visitId } = await draftOf(w, doctor);
    const version = await signals(visitId);
    const cookie = doctor.cookie;
    const extraction = add('extracted', 38, 0, { status: 'planned' });
    expect(await refusedAs(w, cookie, visitId, extraction.sent)).toEqual(['missing_reason', null]);
    const tomorrow = new Date(w.clock.now().getTime() + 3 * 86_400_000).toISOString().slice(0, 10);
    const late = add('filling', 37, 0, { status: 'done_here', surfaces: ['O'], doneOn: tomorrow });
    expect(await refusedAs(w, cookie, visitId, late.sent)).toEqual(['future_date', null]);
    const unknown = ask('remove', randomUUID(), 11, 0);
    expect(await refusedAs(w, cookie, visitId, unknown)).toEqual(['impossible', 'unknown_record']);
    const result = written(
      await writeOf(w, cookie, visitId, [add('crown', 11, 7).sent, add('crown', 21, 0).sent]),
    );
    expect(result.refused).toMatchObject([{ code: 'stale_tooth', teeth: [11] }]);
    expect(await signals(visitId)).toBe(version + 1);
    expect(await eventRows(visitId)).toHaveLength(1);
  });

  it('a command made after a refused one is refused too, on its tooth and nowhere else', async () => {
    const { visitId } = await draftOf(w, doctor);
    const first = add('crown', 11, 4);
    const after = [first.sent.commandId];
    const next = { ...add('veneer', 11, 4).sent, after };
    const beside = { ...add('veneer', 12, 0).sent, after };
    const result = written(await writeOf(w, doctor.cookie, visitId, [first.sent, next, beside]));
    expect(result.refused.map((r) => r.code)).toEqual(['stale_tooth', 'earlier_refused']);
    expect(result.applied).toEqual([{ commandId: beside.commandId, teeth: [12], ...UNCHARGED }]);
    expect(await keptCommands([next.commandId])).toHaveLength(1);
  });

  it('a wrong body is 400 and names no value', async () => {
    const { visitId } = await draftOf(w, doctor);
    for (const wrong of [
      { ...add('caries', 46).sent, item: 'قرحة سرية' },
      { ...add('caries', 46).sent, parts: undefined },
      { ...add('caries', 46).sent, parts: [{ recordId: randomUUID(), tooth: 99 }] },
      { ...note(46, 0, 'س').sent, text: 'سر'.repeat(200) },
      { ...ask('undo', randomUUID(), 46, 0), text: 'سر' },
    ]) {
      const res = await writeOf(w, doctor.cookie, visitId, [wrong]);
      expect([res.statusCode, errorOf(res).code]).toEqual([400, 'validation_failed']);
      expect(res.body).not.toMatch(/سر/);
    }
    expect(await eventRows(visitId)).toEqual([]);
  });
});

describe('a repeat (criterion 19)', () => {
  it('is answered as the first time, applied or refused, and writes nothing', async () => {
    const { visitId } = await draftOf(w, doctor);
    const caries = add('caries', 46, 0, { surfaces: ['O'] });
    const stale = add('crown', 45, 9);
    const batch = [caries.sent, stale.sent];
    const first = written(await writeOf(w, doctor.cookie, visitId, batch));
    const again = written(
      await writeOf(
        w,
        doctor.cookie,
        visitId,
        batch.map((c) => ({ ...c, deviceTime: new Date(0).toISOString() })),
      ),
    );
    expect(again.applied).toEqual(first.applied);
    expect(again.refused).toEqual(first.refused);
    expect(again.mouth.records).toEqual(first.mouth.records);
    expect(again.visit).toEqual({ ...first.visit, writtenOn: null });
    expect(await eventRows(visitId)).toHaveLength(1);
    // What is kept says nothing of what was sent.
    const kept = await keptCommands([caries.sent.commandId]);
    expect(JSON.stringify(kept)).not.toMatch(/caries/);
  });

  it('after the signing too; a new command there is refused and not kept', async () => {
    const { visitId } = await draftOf(w, doctor);
    const caries = add('caries', 46, 0, { surfaces: ['O'] });
    const { applied } = await wrote(w, doctor.cookie, visitId, caries.sent);
    await signedNow(w, doctor.cookie, visitId);
    const late = add('caries', 45, 0, { surfaces: ['O'] });
    const result = written(await writeOf(w, doctor.cookie, visitId, [caries.sent, late.sent]));
    expect(result.applied).toEqual(applied);
    expect(result.refused).toMatchObject([
      { commandId: late.sent.commandId, code: 'visit_signed' },
    ]);
    expect(result.mouth.records.flatMap((r) => r.allowed)).toEqual([]);
    expect(await keptCommands([late.sent.commandId])).toEqual([]);
    expect(await eventRows(visitId)).toHaveLength(1);
  });

  it('an id used for something else, by another or elsewhere is refused without a word of it', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const caries = add('caries', 46, 0, { surfaces: ['O'] });
    await wrote(w, doctor.cookie, visitId, caries.sent);
    const { commandId } = caries.sent;
    const mine = await draftOf(w, other, patientId);
    for (const [cookie, visit, sent] of [
      [doctor.cookie, visitId, { ...caries.sent, surfaces: ['D'] }],
      [other.cookie, mine.visitId, caries.sent],
    ] as const) {
      const result = written(await writeOf(w, cookie, visit, [sent]));
      expect(result.refused).toMatchObject([{ commandId, code: 'command_id_taken', teeth: [] }]);
      expect(result.mouth.records).toEqual([]);
    }
    // A note's command is another kind.
    const saved = randomUUID();
    noted(await saveOf(w, doctor.cookie, visitId, [section('plan', 'راحة')], saved));
    const sent = { ...add('caries', 45, 0).sent, commandId: saved };
    expect(await refusedAs(w, doctor.cookie, visitId, sent)).toEqual(['command_id_taken', null]);
  });
});

describe('two who write (criterion 20)', () => {
  it('on different teeth both are kept; on one the later is refused with what is there', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const second = await draftOf(w, other, patientId);
    const mine = add('caries', 46, 0, { surfaces: ['O'] });
    const theirs = add('caries', 36, 0, { surfaces: ['O'] });
    await Promise.all([
      wrote(w, doctor.cookie, visitId, mine.sent),
      wrote(w, other.cookie, second.visitId, theirs.sent),
    ]);
    const late = add('filling', 46, 0, { surfaces: ['O'] });
    const { refused, mouth: part } = written(
      await writeOf(w, other.cookie, second.visitId, [late.sent]),
    );
    expect(refused).toMatchObject([{ code: 'stale_tooth', teeth: [46] }]);
    expect(part.records.map((r) => r.id)).toEqual([mine.recordId]);
    expect(part.versions).toEqual(at([46, 1]));
  });

  it('at the same moment one of the two is written', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const second = await draftOf(w, other, patientId);
    const results = await Promise.all([
      writeOf(w, doctor.cookie, visitId, [add('crown', 11, 0).sent]),
      writeOf(w, other.cookie, second.visitId, [add('veneer', 11, 0).sent]),
    ]);
    const all = results.map(written);
    expect(all.flatMap((r) => r.applied)).toHaveLength(1);
    expect(all.flatMap((r) => r.refused).map((r) => r.code)).toEqual(['stale_tooth']);
    expect(mouth(await mouthOf(w, doctor.cookie, patientId)).records).toHaveLength(1);
  });

  it('the same request twice at once is written once', async () => {
    const { visitId } = await draftOf(w, doctor);
    const { sent } = add('caries', 46, 0, { surfaces: ['O'] });
    const all = await Promise.all([1, 2].map(() => writeOf(w, doctor.cookie, visitId, [sent])));
    expect(all.map((r) => written(r).applied)).toEqual([
      [{ commandId: sent.commandId, teeth: [46], ...UNCHARGED }],
      [{ commandId: sent.commandId, teeth: [46], ...UNCHARGED }],
    ]);
    expect(await eventRows(visitId)).toHaveLength(1);
  });

  it('commands made offline one after the other on a tooth name each other as their base', async () => {
    const { visitId } = await draftOf(w, doctor);
    const first = add('caries', 46, 0, { surfaces: ['O'] });
    const next = {
      ...ask('change', first.recordId, 46, 0, { surfaces: ['O', 'M'] }),
      after: [first.sent.commandId],
    };
    const result = await wrote(w, doctor.cookie, visitId, first.sent, next);
    expect(result.mouth.records).toMatchObject([{ surfaces: ['O', 'M'], version: 2 }]);
  });
});

describe('taking back (criterion 4)', () => {
  it('undo and remove leave their trace; another visit marks as wrong with a reason', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const caries = add('caries', 46, 0, { surfaces: ['O'] });
    const crown = add('crown', 16, 0);
    await wrote(w, doctor.cookie, visitId, caries.sent, crown.sent);
    await wrote(w, doctor.cookie, visitId, ask('undo', caries.recordId, 46, 1));
    const body = mouth(await mouthOf(w, doctor.cookie, patientId, visitId));
    expect(body.records.map((r) => r.ended?.how ?? null)).toEqual(['undone', null]);
    expect((await eventRows(visitId)).map((e) => e.kind)).toEqual(['added', 'added', 'undone']);
    await signedNow(w, doctor.cookie, visitId);

    const next = await draftOf(w, doctor, patientId);
    const remove = ask('remove', crown.recordId, 16, 1);
    expect(await refusedAs(w, doctor.cookie, next.visitId, remove)).toEqual([
      'impossible',
      'not_allowed',
    ]);
    const wrong = ask('mark_wrong', crown.recordId, 16, 1, { wrongReason: 'السن المجاور' });
    const { mouth: part } = await wrote(w, doctor.cookie, next.visitId, wrong);
    expect(part.records[0]?.ended).toMatchObject({ how: 'wrong', reason: 'السن المجاور' });
    expect(part.records[0]).toMatchObject({ visitId, visitState: 'signed' });
    const again = ask('mark_wrong', crown.recordId, 16, 2, { wrongReason: 'مرة أخرى' });
    expect(await refusedAs(w, doctor.cookie, next.visitId, again)).toEqual(['already_ended', null]);
  });
});

describe('signing (criterion 4)', () => {
  it('needs the version the last write answered: a screen that missed it reads again', async () => {
    const { visitId } = await draftOf(w, doctor);
    noted(await saveOf(w, doctor.cookie, visitId, [section('chief_complaint', 'ألم')]));
    const read = visited(await visitOf(w, doctor.cookie, visitId));
    const { visit } = await wrote(w, doctor.cookie, visitId, add('crown', 11, 0).sent);
    expect(visit.writtenOn).toBe(read.version);
    const stale = await signOf(w, doctor.cookie, visitId, read.version);
    expect([stale.statusCode, errorOf(stale).code]).toEqual([409, 'stale']);
    expect((await signOf(w, doctor.cookie, visitId, visit.version)).statusCode).toBe(200);
  });

  it('a signing and a write at once: the write is in the signed visit or refused', async () => {
    const { visitId } = await draftOf(w, doctor);
    noted(await saveOf(w, doctor.cookie, visitId, [section('chief_complaint', 'ألم')]));
    const { version } = visited(await visitOf(w, doctor.cookie, visitId));
    const [signed, wrote2] = await Promise.all([
      signOf(w, doctor.cookie, visitId, version),
      writeOf(w, doctor.cookie, visitId, [add('crown', 11, 0).sent]),
    ]);
    const { applied, refused } = written(wrote2);
    expect([signed.statusCode, applied.length, refused[0]?.code ?? null]).toEqual(
      signed.statusCode === 200 ? [200, 0, 'visit_signed'] : [409, 1, null],
    );
  });
});
