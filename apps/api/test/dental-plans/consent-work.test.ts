// Spec B-02c criteria 11 to 14 (slice B-02-09): «تم اليوم» without a consent that covers the work. The
// screen that can ask is told once and goes on; a screen that cannot is never refused; what was kept
// with the work stays when a signature comes later.
import { service } from '@shifa/db';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { issueOf, parsed } from '../billing/invoices-support.ts';
import { add, dentalAudit, mouth, mouthOf } from '../clinical/teeth-support.ts';
import { DAY } from '../queue/support.ts';
import {
  atWork,
  bridgeOf,
  type ChargeWorld,
  chargeWorld,
  doneRows,
  itemOf,
  onlyInvoice,
  planOfWork,
} from './charge-support.ts';
import {
  cancelRaw,
  consentIn,
  consentsOf,
  db,
  goneOnRows,
  onPaper,
  refuseRaw,
  saveTextRaw,
  started,
  withdrawRaw,
} from './consent-support.ts';
import { type Body, item, mouthWith, planNow, planned } from './support.ts';

let w: ChargeWorld;
let me: string;
let garage: TestGarage;
beforeAll(async () => {
  garage = await startGarage();
  w = await chargeWorld(2030_09_03, { storage: garage.config });
  me = w.dentist.cookie;
  await saveTextRaw(w, me, 'extraction', 0);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});

const PULL = ['extracted', 48, 'extraction'] as const;
const ROOT = ['root_canal', 36, 'root_molar'] as const;
/** A plan with an extraction the patient said yes to, in a visit of its dentist. */
async function pulling() {
  const { plan, patientId, records } = await planOfWork(w, [PULL]);
  const work = await atWork(w, patientId, w.dentist);
  const recordId = records[0] ?? '';
  const now = async () => item(await planNow(w, me, patientId, plan.id)).consent;
  return { plan, patientId, work, recordId, now };
}
type Pulling = Awaited<ReturnType<typeof pulling>>;
const consentFor = ({ patientId, plan }: Pick<Pulling, 'patientId' | 'plan'>, body: Body = {}) =>
  started(w, me, patientId, { planItemIds: [itemOf(plan)], ...body });
/** «تم اليوم», and what it is answered: the refusal, or the word kept with it. */
async function doneWith({ work, recordId }: Pick<Pulling, 'work' | 'recordId'>, body: Body = {}) {
  const sent = await work.doneSent(recordId, 48, { ask: true, ...body });
  const { applied, refused } = await work.send(sent);
  return { sent, applied: applied[0], refused: refused[0] };
}

describe('the question at «تم اليوم»', () => {
  it('is asked once, keeps nothing, and is kept with the work once the dentist went on', async () => {
    const of = await pulling();
    expect(await of.now()).toEqual({ word: 'none', on: null });
    const { sent, refused, applied } = await doneWith(of);
    expect(applied).toBeUndefined();
    expect(refused).toMatchObject({
      code: 'needs_consent_answer',
      consent: 'none',
      consentOn: null,
      consentKind: 'extraction',
    });
    expect(await goneOnRows(sent.commandId)).toEqual([]);
    // The same command again asks again, and goes through with the answer.
    expect((await of.work.send(sent)).refused[0]?.code).toBe('needs_consent_answer');
    const answer = { ...sent, consentAnswer: 'went_on' };
    const { applied: done } = await of.work.send(answer);
    expect(done[0]).toMatchObject({ consent: 'none', charges: [{ how: 'added' }] });
    // A repeat of it answers the same, whatever it is said with.
    for (const again of [answer, { ...answer, ask: false }]) {
      expect((await of.work.send(again)).applied[0]).toMatchObject({ consent: 'none' });
    }
    const rows = await goneOnRows(sent.commandId);
    expect(rows).toEqual([
      expect.objectContaining({ word: 'none', wentOn: true, kind: 'extraction', consentId: null }),
    ]);
    const audit = await dentalAudit(w.clinic.clinicId, 'dental.consent_missing');
    expect(audit.filter((r) => r.data['doneId'] === rows[0]?.doneId)).toMatchObject([
      { data: { patientId: of.patientId, word: 'none', wentOn: true } },
    ]);
    expect(await of.now()).toEqual({ word: 'none', on: null });
  });

  it('is not asked of a treatment that needs none, nor of one that is signed for', async () => {
    const crown = await planOfWork(w, [['crown', 16, 'crown_zirconia']]);
    const work = await atWork(w, crown.patientId, w.dentist);
    const sent = await work.doneSent(crown.records[0] ?? '', 16, { ask: true });
    expect((await work.send(sent)).applied[0]?.consent).toBeNull();
    expect(item(crown.plan).consent).toBeNull();

    const of = await pulling();
    await onPaper(w, me, await consentFor(of));
    expect(await of.now()).toEqual({ word: 'signed', on: DAY });
    const { applied, sent: signed } = await doneWith(of);
    expect(applied?.consent).toBeNull();
    expect(await goneOnRows(signed.commandId)).toEqual([]);
    expect(await of.now()).toEqual({ word: 'signed', on: DAY });
  });

  it('says a refusal, a withdrawal and an old signature with their day', async () => {
    const no = await pulling();
    await refuseRaw(w, me, await consentFor(no));
    expect((await doneWith(no)).refused).toMatchObject({ consent: 'refused', consentOn: DAY });

    const back = await pulling();
    const { consent } = await onPaper(w, me, await consentFor(back), {
      signedOn: addDays(DAY, -3),
    });
    await withdrawRaw(w, me, consent, { on: addDays(DAY, -1) });
    expect(await back.now()).toEqual({ word: 'withdrawn', on: addDays(DAY, -1) });
    const asked = await doneWith(back);
    expect(asked.refused).toMatchObject({ consent: 'withdrawn', consentOn: addDays(DAY, -1) });
    // The day itself is kept with the work, and which consent it was.
    const went = { ...asked.sent, consentAnswer: 'went_on' };
    expect((await back.work.send(went)).applied[0]?.consent).toBe('withdrawn');
    expect(await goneOnRows(asked.sent.commandId)).toEqual([
      expect.objectContaining({ consentId: consent.id, consentOn: addDays(DAY, -1) }),
    ]);

    const old = await pulling();
    const long = addDays(DAY, -200);
    await onPaper(w, me, await consentFor(old), { signedOn: long });
    expect((await doneWith(old)).refused).toMatchObject({ consent: 'old', consentOn: long });
    // One that waits, and one cancelled as a mistake, say nothing.
    const waits = await pulling();
    await cancelRaw(w, me, await consentFor(waits));
    await consentFor(waits);
    expect((await doneWith(waits)).refused).toMatchObject({ consent: 'none', consentOn: null });
  });

  it('comes with the question of the charge, and one answer of both goes through', async () => {
    const pull = planned('extracted', 48);
    const patientId = await mouthWith(w, [pull]);
    const work = await atWork(w, patientId, w.dentist);
    const { sent, refused } = await doneWith({ work, recordId: pull.recordId });
    expect(refused).toMatchObject({ code: 'needs_charge', consent: 'none', consentOn: null });
    const first = refused?.treatments?.[0];
    if (first?.serviceId === undefined) throw new Error('nothing to charge');
    const charges = [{ serviceId: first.serviceId }];
    // The charge alone leaves the question of the consent; and it comes to nothing.
    const half = await work.send({ ...sent, charges });
    expect(half.refused[0]).toMatchObject({ code: 'needs_consent_answer', consent: 'none' });
    const whole = await work.send({ ...sent, charges, consentAnswer: 'went_on' });
    expect(whole.applied[0]).toMatchObject({ consent: 'none', charges: [{ how: 'added' }] });
  });
});

describe('«تم» is never refused for a consent', () => {
  it('without a screen that asks: the work is recorded and charged, and the word is kept', async () => {
    const of = await pulling();
    await refuseRaw(w, me, await consentFor(of));
    const { applied, sent } = await doneWith(of, { ask: false });
    expect(applied).toMatchObject({ consent: 'refused', charges: [{ how: 'added' }] });
    expect(await goneOnRows(sent.commandId)).toMatchObject([{ word: 'refused', wentOn: false }]);
    // Work of the chair, whose treatment nobody named, by what it is on the chart.
    const sentAlone = add('extracted', 38, 0, { status: 'done_here' });
    expect((await of.work.send(sentAlone.sent)).applied[0]?.consent).toBe('none');
    expect(
      (await of.work.send(add('crown', 11, 0, { status: 'done_here' }).sent)).applied[0],
    ).toMatchObject({
      consent: null,
    });
  });

  it('of several works in one request, each with its own word', async () => {
    const { plan, patientId, records } = await planOfWork(w, [PULL, ROOT]);
    await refuseRaw(w, me, await consentFor({ plan, patientId }));
    const work = await atWork(w, patientId, w.dentist);
    const all = [
      await work.doneSent(records[0] ?? '', 48),
      await work.doneSent(records[1] ?? '', 36),
    ];
    const { applied } = await work.send(...all);
    expect(applied.map((a) => a.consent)).toEqual(['refused', 'none']);
  });

  it('a bridge of the list asks for its own kind, and a work corrected asks nothing again', async () => {
    const of = await pulling();
    await of.work.send(add('missing', 15).sent);
    const { sent } = await bridgeOf(
      of.work,
      [
        [14, 'abutment'],
        [15, 'pontic'],
        [16, 'abutment'],
      ],
      {
        status: 'done_here',
        ask: true,
        charges: undefined,
      },
    );
    const { refused } = await of.work.send(sent);
    expect(refused[0]).toMatchObject({ code: 'needs_charge' });
    expect(refused[0]?.consent).toBeUndefined();
    const done = await doneWith(of, { consentAnswer: 'went_on' });
    expect(done.applied?.consent).toBe('none');
    const [row] = await goneOnRows(done.sent.commandId);
    // Taken back and done again under a consent that came meanwhile: it is asked nothing.
    await of.work.undo(of.recordId, 48);
    expect(await of.now()).toEqual({ word: 'none', on: null });
    await onPaper(w, me, await consentFor(of));
    const again = await doneWith(of);
    expect(again.applied?.consent).toBeNull();
    expect(row?.wentOn).toBe(true);
  });
});

describe('what the owner says a treatment needs', () => {
  it('is what counts: one that needs none is neither listed nor asked about', async () => {
    const { serviceId } = item((await pulling()).plan);
    const set = (kind: string | null) =>
      db()
        .update(service)
        .set({
          dental: sql`jsonb_set(${service.dental}, '{consentKind}', ${JSON.stringify(kind)}::jsonb)`,
        })
        .where(eq(service.id, serviceId));
    await set(null);
    try {
      const pull = planned('extracted', 48);
      const patientId = await mouthWith(w, [pull]);
      expect((await consentsOf(w, me, patientId)).needs).toEqual([]);
      const work = await atWork(w, patientId, w.dentist);
      const { refused, sent } = await doneWith({ work, recordId: pull.recordId });
      expect(refused?.consent).toBeUndefined();
      const quiet = await work.send({ ...sent, ask: false });
      expect(quiet.applied[0]?.consent).toBeNull();
      // Another kind than the chart would say: the question names it, for the consent that is begun.
      await set('general');
      const other = planned('extracted', 48);
      const theirs = await atWork(w, await mouthWith(w, [other]), w.dentist);
      const asked = await doneWith({ work: theirs, recordId: other.recordId });
      expect(asked.refused).toMatchObject({ consent: 'none', consentKind: 'general' });
    } finally {
      await set('extraction');
    }
  });
});

describe('a signature that comes late', () => {
  it('counts for a work taken back and done again, on an invoice that is out too', async () => {
    const of = await pulling();
    await doneWith(of, { consentAnswer: 'went_on' });
    parsed(await issueOf(w.money, await onlyInvoice(w, of.work.visitId)));
    await of.work.undo(of.recordId, 48);
    const { consent: signed } = await onPaper(w, me, await consentFor(of));
    const again = await doneWith(of);
    expect(again.applied?.consent).toBeNull();
    expect(await doneRows(of.work.visitId)).toHaveLength(1);
    expect(await of.now()).toEqual({ word: 'signed', on: DAY });
    const audit = await dentalAudit(w.clinic.clinicId, 'dental.consent_missing');
    expect(audit.filter((r) => r.targetId === of.work.visitId)).toHaveLength(1);
    // That signature was a mistake: nothing says any more that the treatment was signed for.
    expect((await cancelRaw(w, me, signed)).statusCode).toBe(200);
    expect(await of.now()).toBeNull();
  });

  it('stands on its own, and what was kept with the work stays', async () => {
    const of = await pulling();
    await doneWith(of, { consentAnswer: 'went_on' });
    const { consent } = await onPaper(w, me, await consentFor(of));
    expect(consent.state).toBe('on_paper');
    expect(await of.now()).toEqual({ word: 'none', on: null });
    const { consents, needs } = await consentsOf(w, me, of.patientId);
    expect(consents.map((c) => c.state)).toEqual(['on_paper']);
    expect(needs).toEqual([]);
    // The tooth's history names it.
    const { consents: ofTeeth } = mouth(await mouthOf(w, me, of.patientId));
    expect(ofTeeth).toEqual([
      {
        ...{ id: consent.id, kind: 'extraction', state: 'on_paper', on: DAY, teeth: [48] },
        ...{ number: consent.number, recordIds: [of.recordId] },
      },
    ]);
    const cancelled = consentIn(await cancelRaw(w, me, consent));
    expect(mouth(await mouthOf(w, me, of.patientId)).consents[0]).toMatchObject({
      ...{ state: 'cancelled', on: cancelled.on },
    });
  });
});

// Last: it moves the clock.
describe('work that reached the server later than it was done', () => {
  const missing = async ({ visitId }: { visitId: string }) =>
    (await dentalAudit(w.clinic.clinicId, 'dental.consent_missing'))
      .filter((r) => r.targetId === visitId)
      .map((r) => [r.data['word'], r.data['since']]);

  it('is judged by what the patient had said then, not since', async () => {
    const no = await pulling();
    const went = await pulling();
    const paper = await pulling();
    const back = await pulling();
    const earlier = { ask: false, deviceTime: w.clock.now().toISOString() };
    w.clock.advanceBy(12 * 60_000);
    await refuseRaw(w, me, await consentFor(no));
    expect((await doneWith(no, earlier)).applied?.consent).toBe('none');
    // «متابعة دون موافقة» on the device, and a paper of that day attached since.
    await onPaper(w, me, await consentFor(went));
    const { sent, applied } = await doneWith(went, { ...earlier, consentAnswer: 'went_on' });
    expect(applied?.consent).toBe('none');
    expect(await goneOnRows(sent.commandId)).toMatchObject([{ word: 'none', wentOn: true }]);
    expect(await went.now()).toEqual({ word: 'none', on: null });
    // Nobody said so: a paper has no hour, and one of the day was there.
    await onPaper(w, me, await consentFor(paper));
    expect((await doneWith(paper, earlier)).applied?.consent).toBeNull();
    const signedOn = addDays(DAY, -3);
    const { consent } = await onPaper(w, me, await consentFor(back), { signedOn });
    await withdrawRaw(w, me, consent);
    expect((await doneWith(back, earlier)).applied?.consent).toBeNull();
    // What the device's own time changed is in the audit log.
    expect(await missing(no.work)).toEqual([['none', 'refused']]);
    expect(await missing(went.work)).toEqual([['none', 'signed']]);
    expect(await missing(paper.work)).toEqual([]);
    expect(await missing(back.work)).toEqual([['signed', 'withdrawn']]);
  });

  it('is never of before the visit, whatever the device’s clock says', async () => {
    const { plan, patientId, records } = await planOfWork(w, [PULL]);
    await refuseRaw(w, me, await consentFor({ plan, patientId }));
    w.clock.advanceBy(60_000);
    const work = await atWork(w, patientId, w.dentist);
    const slow = { ask: false, deviceTime: `${addDays(DAY, -30)}T09:00:00.000Z` };
    const { applied } = await doneWith({ work, recordId: records[0] ?? '' }, slow);
    expect(applied?.consent).toBe('refused');
    expect(await missing(work)).toEqual([['refused', undefined]]);
  });
});
