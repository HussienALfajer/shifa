// Spec B-01a criteria 19, 20 (slice B-01-03; the B-01 screen contract, «Late sending»): what a
// dentist recorded without a connection arrives in one request or in many, in order or not, twice or
// after the signing, and is written once; what was made after a refused command follows it on its
// tooth and nowhere else; and what two people wrote on one tooth stays readable, whoever is chosen.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { signedNow } from './signing-support.ts';
import {
  add,
  ask,
  at,
  chartAssistant,
  dentalPack,
  dentist,
  draftOf,
  eventRows,
  keptCommands,
  mouth,
  mouthOf,
  note,
  refusedAs,
  type Sent,
  writeOf,
  written,
  wrote,
} from './teeth-support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;
let helper: { cookie: string };

beforeAll(async () => {
  w = await dayWorld(2028_03_01);
  doctor = await dentist(w);
  other = await dentist(w);
  helper = await chartAssistant(w);
  await dentalPack(w, true);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const after = (sent: Sent, ...before: Sent[]): Sent => ({
  ...sent,
  after: before.map((c) => c.commandId),
});
/** A plan on 16, more said of it, done today, and a caries on 26: made offline in this order. */
function morning() {
  const crown = add('crown', 16, 0, { status: 'planned' });
  const changed = after(ask('change', crown.recordId, 16, 0, { detail: 'zirconia' }), crown.sent);
  const done = after(ask('mark_done', crown.recordId, 16, 0), crown.sent, changed);
  const caries = add('caries', 26, 0, { surfaces: ['O'] });
  return { crown, caries, all: [crown.sent, changed, done, after(caries.sent, crown.sent)] };
}
const send = async (visitId: string, ...commands: Sent[]) =>
  written(await writeOf(w, doctor.cookie, visitId, commands));
const codes = ({ refused }: Awaited<ReturnType<typeof send>>) => refused.map((r) => r.code);

describe('a morning without a connection (criterion 19)', () => {
  it('arrives in one request or one by one, with the same mouth', async () => {
    const [together, apart] = [await draftOf(w, doctor), await draftOf(w, doctor)];
    const [one, many] = [morning(), morning()];
    await wrote(w, doctor.cookie, together.visitId, ...one.all);
    for (const sent of many.all) await wrote(w, doctor.cookie, apart.visitId, sent);
    const said = async (d: typeof together) => {
      const { records, versions } = mouth(await mouthOf(w, doctor.cookie, d.patientId));
      return { versions, records: records.map((r) => [r.tooth, r.item, r.status, r.detail]) };
    };
    expect(await said(apart)).toEqual(await said(together));
    expect(await said(apart)).toEqual({
      versions: at([16, 3], [26, 1]),
      records: [
        [16, 'crown', 'done_here', 'zirconia'],
        [26, 'caries', 'finding', null],
      ],
    });
  });

  it('twice, and again after the signing: written once, answered the same', async () => {
    const { visitId } = await draftOf(w, doctor);
    const { all } = morning();
    const first = await send(visitId, ...all);
    expect((await send(visitId, ...all)).applied).toEqual(first.applied);
    await signedNow(w, doctor.cookie, visitId);
    const late = after(add('watch', 16, 0).sent, ...all.slice(0, 3));
    const last = await send(visitId, ...all, late);
    expect(last.applied).toEqual(first.applied);
    expect(codes(last)).toEqual(['visit_signed']);
    expect(await keptCommands([late.commandId])).toEqual([]);
    expect(await eventRows(visitId)).toHaveLength(4);
  });

  it('out of order: what waits for another says so, is not kept, and is written after it', async () => {
    const { visitId } = await draftOf(w, doctor);
    const [crown, changed, done, caries] = morning().all as [Sent, Sent, Sent, Sent];
    expect(codes(await send(visitId, done))).toEqual(['earlier_missing']);
    // In one request too: the order is the one sent.
    expect(codes(await send(visitId, changed, crown))).toEqual(['earlier_missing']);
    expect(await keptCommands([changed.commandId, done.commandId])).toEqual([]);
    await wrote(w, doctor.cookie, visitId, changed, done, caries);
    expect((await eventRows(visitId)).map((e) => e.commandId)).toEqual(
      [crown, changed, done, caries].map((c) => c.commandId),
    );
  });

  it('keeps when the device says each was made, beside the server’s time, which rules', async () => {
    const { visitId } = await draftOf(w, doctor);
    const { all } = morning();
    const said = '2020-01-01T03:00:00.000Z';
    await wrote(w, doctor.cookie, visitId, ...all.map((c) => ({ ...c, deviceTime: said })));
    const kept = await keptCommands(all.map((c) => c.commandId));
    expect(kept.map((c) => c.deviceTime?.toISOString())).toEqual(all.map(() => said));
    const rows = await eventRows(visitId);
    expect(rows.every((e) => e.writtenAt.getUTCFullYear() > 2020 && e.day > '2021')).toBe(true);
  });
});

describe('what was made after a refused one (criterion 19)', () => {
  it('follows it on that tooth to the end of the chain, and nothing on another', async () => {
    const [together, apart] = [await draftOf(w, doctor), await draftOf(w, doctor)];
    for (const { visitId, each } of [
      { visitId: together.visitId, each: false },
      { visitId: apart.visitId, each: true },
    ]) {
      // Somebody's note is there already.
      await wrote(w, doctor.cookie, visitId, note(16, 0, 'للمراقبة').sent);
      const { all } = morning();
      const [crown, changed, done, caries] = all as [Sent, Sent, Sent, Sent];
      const answers = each
        ? [await send(visitId, crown), await send(visitId, changed), await send(visitId, done)]
        : [await send(visitId, crown, changed, done, caries)];
      expect(answers.flatMap(codes)).toEqual(['stale_tooth', 'earlier_refused', 'earlier_refused']);
      if (each) await wrote(w, doctor.cookie, visitId, caries);
      expect(await keptCommands(all.map((c) => c.commandId))).toHaveLength(4);
      // Final: the same answer when it is sent again.
      expect(codes(await send(visitId, done))).toEqual(['earlier_refused']);
      expect((await eventRows(visitId)).map((e) => e.tooth)).toEqual([16, 26]);
    }
  });

  it('a command that names a record nobody holds follows the refused ones it names', async () => {
    const { visitId } = await draftOf(w, doctor);
    const crown = add('crown', 16, 7);
    // It names the wrong tooth beside the record that was never written.
    const lost = after(ask('remove', crown.recordId, 26, 0), crown.sent);
    expect(codes(await send(visitId, crown.sent, lost))).toEqual([
      'stale_tooth',
      'earlier_refused',
    ]);
  });

  it('what only a dentist writes is refused to the assistant for good, with what follows', async () => {
    const { visitId } = await draftOf(w, doctor);
    const said = note(16, 0, 'نص');
    const again = after(note(16, 0, 'نص آخر').sent, said.sent);
    const crown = after(add('crown', 16, 0).sent, said.sent);
    const all = written(await writeOf(w, helper.cookie, visitId, [said.sent, again, crown]));
    expect(all.refused.map((r) => r.code)).toEqual([
      'forbidden',
      'earlier_refused',
      'earlier_refused',
    ]);
    expect(await keptCommands([said.sent.commandId])).toHaveLength(1);
  });

  it('another person’s command is nobody’s base: it reads as one never answered', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const mine = await draftOf(w, other, patientId);
    const crown = add('crown', 16, 0);
    await wrote(w, doctor.cookie, visitId, crown.sent);
    const next = after(add('watch', 16, 0).sent, crown.sent);
    expect(await refusedAs(w, other.cookie, mine.visitId, next)).toEqual(['earlier_missing', null]);
    expect(await refusedAs(w, other.cookie, mine.visitId, { ...next, after: [] })).toEqual([
      'stale_tooth',
      null,
    ]);
  });
});

describe('two people on one tooth (criterion 20)', () => {
  /** Two drafts of one chart; the second dentist's crown on 16 came after the first one's caries. */
  async function twoOn16() {
    const first = await draftOf(w, doctor);
    const { visitId } = await draftOf(w, other, first.patientId);
    const theirs = add('filling', 16, 0, { surfaces: ['O'] });
    await wrote(w, doctor.cookie, first.visitId, theirs.sent);
    const mine = add('veneer', 16, 0);
    const elsewhere = add('caries', 26, 0, { surfaces: ['O'] });
    const answer = written(await writeOf(w, other.cookie, visitId, [mine.sent, elsewhere.sent]));
    return { first, visitId, patientId: first.patientId, theirs, mine, answer };
  }

  it('the later one is told what is there, and only of that tooth; the other tooth is written', async () => {
    const { answer, theirs } = await twoOn16();
    expect(answer.applied).toMatchObject([{ teeth: [26] }]);
    expect(answer.refused).toMatchObject([{ code: 'stale_tooth', teeth: [16] }]);
    expect(answer.mouth.records.map((r) => [r.tooth, r.id === theirs.recordId])).toEqual([
      [16, true],
      [26, false],
    ]);
    expect(answer.mouth.versions).toEqual(at([16, 1], [26, 1]));
  });

  it('theirs is chosen: mine is written and set aside, so both are read', async () => {
    const { visitId, patientId } = await twoOn16();
    const mine = add('watch', 16, 1);
    const aside = after(ask('set_aside', mine.recordId, 16, 1), mine.sent);
    await wrote(w, other.cookie, visitId, mine.sent, aside);
    const body = mouth(await mouthOf(w, other.cookie, patientId, visitId));
    expect(body.records.map((r) => [r.item, r.ended?.how ?? null])).toEqual([
      ['filling', null],
      ['caries', null],
      ['watch', 'undone'],
    ]);
    const [ending] = body.records[2]?.events.slice(-1) ?? [];
    expect(ending?.command).toBe('set_aside');
  });

  it('mine is chosen in one draft: theirs is set aside and stays in the history', async () => {
    const { visitId, patientId } = await draftOf(w, doctor);
    const theirs = add('filling', 16, 0, { surfaces: ['O'] });
    await wrote(w, helper.cookie, visitId, theirs.sent);
    const mine = add('crown', 16, 0);
    expect(await refusedAs(w, doctor.cookie, visitId, mine.sent)).toEqual(['stale_tooth', null]);
    const aside = ask('set_aside', theirs.recordId, 16, 1);
    const chosen = after({ ...add('crown', 16, 1).sent }, aside);
    await wrote(w, doctor.cookie, visitId, aside, chosen);
    const body = mouth(await mouthOf(w, doctor.cookie, patientId));
    expect(body.records.map((r) => [r.item, r.ended?.how ?? null])).toEqual([
      ['filling', 'undone'],
      ['crown', null],
    ]);
  });

  it('of another visit nothing is set aside: its dentist’s record is ended as wrong', async () => {
    const { visitId, theirs } = await twoOn16();
    const aside = ask('set_aside', theirs.recordId, 16, 1);
    expect(await refusedAs(w, other.cookie, visitId, aside)).toEqual(['impossible', 'not_allowed']);
    const wrong = ask('mark_wrong', theirs.recordId, 16, 1, { wrongReason: 'السن المجاور' });
    await wrote(w, other.cookie, visitId, wrong, after(add('veneer', 16, 1).sent, wrong));
  });

  it('the assistant sets their own aside, and no word', async () => {
    const { visitId } = await draftOf(w, doctor);
    const crown = add('crown', 16, 0);
    const said = note(26, 0, 'للمراقبة');
    await wrote(w, helper.cookie, visitId, crown.sent);
    await wrote(w, doctor.cookie, visitId, said.sent);
    await wrote(w, helper.cookie, visitId, ask('set_aside', crown.recordId, 16, 1));
    const word = ask('set_aside', said.recordId, 26, 1);
    expect(await refusedAs(w, helper.cookie, visitId, word)).toEqual(['forbidden', null]);
  });
});

it('a command id nobody answered is not a base that hides a change', async () => {
  const { visitId } = await draftOf(w, doctor);
  const sent = { ...add('crown', 16, 3).sent, after: [randomUUID()] };
  expect(await refusedAs(w, doctor.cookie, visitId, sent)).toEqual(['earlier_missing', null]);
});
