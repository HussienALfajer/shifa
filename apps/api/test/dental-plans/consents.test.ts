// Spec B-02c criteria 4, 5, 10 and Permissions (slice B-02-09): what a consent is started with and
// names, who does what with one, and how it ends.
import { randomUUID } from 'node:crypto';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { chartAssistant, dentalAudit, dentalPack } from '../clinical/teeth-support.ts';
import { DAY } from '../queue/support.ts';
import {
  archived,
  archiveTextRaw,
  cancelRaw,
  consentIn,
  consentNow,
  consentRow,
  consentsOf,
  consentsRaw,
  handOverRaw,
  kindTexts,
  oneRaw,
  onPaper,
  paperRaw,
  printRaw,
  pulling,
  refuseRaw,
  saveTextRaw,
  started,
  startRaw,
  TEXT,
  textsOf,
  textsRaw,
  withdrawRaw,
} from './consent-support.ts';
import {
  figures,
  item,
  made,
  mouthWith,
  offered,
  type PlanWorld,
  planned,
  planWorld,
  refusal,
  stopRaw,
} from './support.ts';

let w: PlanWorld;
let me: string;
let garage: TestGarage;
beforeAll(async () => {
  garage = await startGarage();
  w = await planWorld(2030_09_01, { storage: garage.config });
  me = w.dentist.cookie;
}, 240_000);
afterAll(async () => {
  await w.world.app.app.close();
  await garage.stop();
});
const TOMORROW = addDays(DAY, 1);

describe('a clinic without a text', () => {
  it('is told what there is instead: its own paper, or to write one', async () => {
    const pull = planned('extracted', 48);
    const patientId = await mouthWith(w, [pull]);
    const asked = { recordIds: [pull.recordId] };
    const none = await startRaw(w, me, patientId, asked);
    expect(refusal(none)).toEqual([409, 'no_text']);
    expect(figures(none)).toMatchObject({ consentOffers: ['paper', 'write'] });
    expect(await consentsOf(w, me, patientId)).toMatchObject({ kinds: [], mayStart: true });

    expect((await saveTextRaw(w, w.owner, 'general', 0)).statusCode).toBe(200);
    expect(figures(await startRaw(w, me, patientId, asked))).toMatchObject({
      consentOffers: ['general', 'paper', 'write'],
    });
    const general = await started(w, me, patientId, { ...asked, kind: 'general' });
    expect(general.text).toMatchObject({ source: 'clinic', version: '1' });

    const own = await started(w, me, patientId, { ...asked, ownPaper: true });
    expect(own).toMatchObject({ kind: 'extraction', text: null, state: 'draft' });
    expect(own.allowed).toEqual(['attach_paper', 'refuse', 'cancel']);
    expect(refusal(await handOverRaw(w, me, own))).toEqual([409, 'stale']);
    expect(refusal(await printRaw(w, me, own.id))).toEqual([409, 'stale']);
    const { consent } = await onPaper(w, me, own);
    expect(consent).toMatchObject({ state: 'on_paper', text: null });
    expect(consent.number).toMatch(/^2026-\d{6}$/);
  });
});

describe('the clinic’s own texts', () => {
  it('are written by the owner or a dentist, each saving a version, archived, and never lost', async () => {
    const first = kindTexts(await saveTextRaw(w, me, 'extraction', 0));
    expect(first).toMatchObject({ kind: 'extraction', revision: 1, shifa: null });
    expect(first.versions).toMatchObject([{ version: 1, ...TEXT, current: true, signedCount: 0 }]);
    const { consent } = await pulling(w);
    const second = { title: 'قلع سن: ما يجب أن تعرفه' };
    expect(refusal(await saveTextRaw(w, w.owner, 'extraction', 0, second))).toEqual([409, 'stale']);
    const two = kindTexts(await saveTextRaw(w, w.owner, 'extraction', 1, second));
    expect(two.versions.map((v) => [v.version, v.title, v.current])).toEqual([
      [2, second.title, true],
      [1, TEXT.title, false],
    ]);
    // What was started keeps its words.
    expect((await consentNow(w, me, consent.id)).text).toMatchObject({ version: '1', ...TEXT });

    const off = kindTexts(await archiveTextRaw(w, me, 'extraction', 2));
    expect([off.revision, off.versions.map((v) => v.current)]).toEqual([3, [false, false]]);
    expect(refusal(await archiveTextRaw(w, me, 'extraction', 3))).toEqual([409, 'stale']);
    const third = kindTexts(await saveTextRaw(w, me, 'extraction', 3));
    expect(third.versions.map((v) => v.version)).toEqual([3, 2, 1]);
    const { kinds, mayWrite } = await textsOf(w, me);
    expect([kinds.length, mayWrite]).toEqual([6, true]);
    const audit = await dentalAudit(w.clinic.clinicId, 'dental.consent_text_saved');
    expect(audit.at(-1)?.data).toEqual({ kind: 'extraction', version: 3 });
  });

  it('refuse a missing part, a repeated number of a command, and whoever is neither', async () => {
    const missing = await saveTextRaw(w, me, 'implant', 0, {
      parts: { ...TEXT.parts, risks: '  ' },
    });
    expect(refusal(missing)).toEqual([400, 'validation_failed', 'missing_part']);
    const commandId = randomUUID();
    const once = await saveTextRaw(w, me, 'implant', 0, { commandId });
    const again = await saveTextRaw(w, me, 'implant', 0, { commandId });
    expect([once.statusCode, again.statusCode]).toEqual([200, 200]);
    expect(kindTexts(again).versions).toHaveLength(1);
    const other = await saveTextRaw(w, me, 'implant', 0, { commandId, title: 'غيره' });
    expect(refusal(other)).toEqual([409, 'command_id_taken']);
    const plain = await w.doctor();
    expect(refusal(await saveTextRaw(w, plain.cookie, 'implant', 1))).toEqual([403, 'forbidden']);
    expect((await textsOf(w, plain.cookie)).mayWrite).toBe(false);
    for (const { cookie } of [w.desk, w.accountant]) {
      expect(refusal(await textsRaw(w, cookie))).toEqual([403, 'forbidden']);
      expect(refusal(await saveTextRaw(w, cookie, 'implant', 1))).toEqual([403, 'forbidden']);
    }
  });
});

describe('starting one', () => {
  it('names the treatments and teeth of the records, frozen from then on', async () => {
    const [pull, root] = [planned('extracted', 38), planned('root_canal', 36)];
    const patientId = await mouthWith(w, [pull, root]);
    const draft = await made(w, me, patientId, [[root.recordId, 'root_molar']]);
    const before = await consentsOf(w, me, patientId);
    expect(before.needs).toMatchObject([
      { planItemId: item(draft).id, kind: 'root_canal', teeth: [36], word: 'none', on: null },
      { planItemId: null, recordIds: [pull.recordId], kind: 'extraction', teeth: [38] },
    ]);
    const line = 'السن قريب من العصب، وقد يخدر الشفة أيامًا.';
    const consent = await started(w, me, patientId, { recordIds: [pull.recordId], line });
    expect(consent).toMatchObject({
      ...{ version: 1, state: 'draft', number: null, line, on: null, validUntil: null },
      ...{ signedBy: null, documentId: null, photoId: null, reason: null },
      items: [{ name: before.needs[1]?.name, teeth: [38], area: null }],
      allowed: ['hand_over', 'print', 'attach_paper', 'refuse', 'cancel'],
    });
    // Of one kind each, but a general text is for any.
    const both = { recordIds: [pull.recordId], planItemIds: [item(draft).id] };
    expect(refusal(await startRaw(w, me, patientId, both))).toEqual([
      ...[400, 'validation_failed', 'one_kind'],
    ]);
    const general = await started(w, me, patientId, { ...both, kind: 'general' });
    expect(general.items.map((i) => i.teeth)).toEqual([[36], [38]]);
    expect((await consentsOf(w, me, patientId)).consents.map((c) => c.id)).toEqual([
      general.id,
      consent.id,
    ]);
    const [audit] = (await dentalAudit(w.clinic.clinicId, 'dental.consent_started')).slice(-1);
    expect(audit).toMatchObject({ targetId: general.id });
    expect(audit?.data).toEqual({
      ...{ patientId, kind: 'general', version: 1, treatments: 2 },
      ...{ source: 'clinic', textVersion: '1' },
    });
  });

  it('is refused for what is not on the chart any more, naming it', async () => {
    const pull = planned('extracted', 28);
    const patientId = await mouthWith(w, [pull]);
    const plan = await offered(
      w,
      me,
      await made(w, me, patientId, [[pull.recordId, 'extraction']]),
      TOMORROW,
    );
    const itemId = item(plan).id;
    const [strange, lost] = [randomUUID(), randomUUID()];
    const sent = { planItemIds: [itemId, strange], recordIds: [lost] };
    const res = await startRaw(w, me, patientId, sent);
    expect(refusal(res)).toEqual([409, 'record_changed']);
    expect(figures(res)).toMatchObject({ itemIds: [strange], recordIds: [lost] });
    expect((await stopRaw(w, me, plan, { reason: 'لا يلزم' })).statusCode).toBe(200);
    expect(refusal(await startRaw(w, me, patientId, { planItemIds: [itemId] }))).toEqual([
      ...[409, 'record_changed'],
    ]);
    // In no plan again, so it is asked for by its record.
    expect((await started(w, me, patientId, { recordIds: [pull.recordId] })).items).toHaveLength(1);
  });

  it('answers the same command with the same consent, and refuses another under its number', async () => {
    const { patientId, recordId, consent } = await pulling(w);
    const body = { commandId: randomUUID(), recordIds: [recordId] };
    const [one, two] = [
      await started(w, me, patientId, body),
      await started(w, me, patientId, body),
    ];
    expect([two.id, one.id === consent.id]).toEqual([one.id, false]);
    const other = await startRaw(w, me, patientId, { ...body, line: 'غيرها' });
    expect(refusal(other)).toEqual([409, 'command_id_taken']);
  });
});

describe('who does what', () => {
  it('reception and the accountant have nothing of consents, by any route', async () => {
    const { patientId, consent } = await pulling(w);
    for (const { cookie } of [w.desk, w.accountant]) {
      const answers = [
        await consentsRaw(w, cookie, patientId),
        await startRaw(w, cookie, patientId, { recordIds: [randomUUID()] }),
        await oneRaw(w, cookie, consent.id),
        await handOverRaw(w, cookie, consent),
        await printRaw(w, cookie, consent.id),
        await paperRaw(w, cookie, consent, { attachmentId: randomUUID() }),
        await refuseRaw(w, cookie, consent),
        await withdrawRaw(w, cookie, consent),
        await cancelRaw(w, cookie, consent),
      ];
      for (const res of answers) expect(refusal(res)).toEqual([403, 'forbidden']);
    }
  });

  it('an assistant of the dentist hands over, prints and attaches the paper, and no more', async () => {
    const { patientId, recordId, consent } = await pulling(w);
    const assistant = await chartAssistant(w);
    const seen = await consentNow(w, assistant.cookie, consent.id);
    expect(seen.allowed).toEqual(['hand_over', 'print', 'attach_paper']);
    expect((await consentsOf(w, assistant.cookie, patientId)).mayStart).toBe(false);
    for (const res of [
      await startRaw(w, assistant.cookie, patientId, { recordIds: [recordId] }),
      await refuseRaw(w, assistant.cookie, consent),
      await cancelRaw(w, assistant.cookie, consent),
    ]) {
      expect(refusal(res)).toEqual([403, 'forbidden']);
    }
    const { consent: signed } = await onPaper(w, assistant.cookie, consent);
    expect(signed).toMatchObject({ state: 'on_paper', allowed: [] });
    expect(refusal(await withdrawRaw(w, assistant.cookie, signed))).toEqual([403, 'forbidden']);
    // An assistant whom the owner did not let near the chart reads, and does nothing.
    const plain = await w.member('assistant');
    const { consent: next } = await pulling(w);
    expect((await consentNow(w, plain.cookie, next.id)).allowed).toEqual([]);
    expect(refusal(await handOverRaw(w, plain.cookie, next))).toEqual([403, 'forbidden']);
    expect(refusal(await printRaw(w, plain.cookie, next.id))).toEqual([403, 'forbidden']);
  });

  it('another dentist goes on with it, but does not cancel it; a doctor who is none only reads', async () => {
    const { patientId, consent } = await pulling(w);
    const theirs = await consentNow(w, w.other.cookie, consent.id);
    expect(theirs.allowed).toEqual(['hand_over', 'print', 'attach_paper', 'refuse']);
    expect(refusal(await cancelRaw(w, w.other.cookie, consent))).toEqual([403, 'forbidden']);
    const refused = consentIn(await refuseRaw(w, w.other.cookie, consent));
    expect(refused).toMatchObject({ state: 'refused', on: DAY, number: null, allowed: [] });
    const doctor = await w.doctor();
    expect((await consentsOf(w, doctor.cookie, patientId)).mayStart).toBe(false);
    expect((await consentNow(w, doctor.cookie, consent.id)).allowed).toEqual([]);
  });

  it('a clinic without the pack reads what it has and writes nothing', async () => {
    const { patientId, recordId, consent } = await pulling(w);
    await dentalPack(w, false);
    try {
      const seen = await consentsOf(w, me, patientId);
      expect([seen.mayStart, seen.mayWriteTexts]).toEqual([false, false]);
      expect(seen.consents).toMatchObject([{ id: consent.id, allowed: [] }]);
      for (const res of [
        await startRaw(w, me, patientId, { recordIds: [recordId] }),
        await handOverRaw(w, me, consent),
        await refuseRaw(w, me, consent),
        await cancelRaw(w, me, consent),
        await saveTextRaw(w, w.owner, 'whitening', 0),
      ]) {
        expect(refusal(res)).toEqual([403, 'feature_unavailable']);
      }
    } finally {
      await dentalPack(w, true);
    }
  });

  it('a chart archived meanwhile takes nothing', async () => {
    const { patientId, recordId, consent } = await pulling(w);
    await archived(w, patientId);
    expect((await consentNow(w, me, consent.id)).allowed).toEqual([]);
    expect(refusal(await startRaw(w, me, patientId, { recordIds: [recordId] }))).toEqual([
      ...[409, 'patient_archived'],
    ]);
    expect(refusal(await refuseRaw(w, me, consent))).toEqual([409, 'patient_archived']);
  });
});

describe('how one ends', () => {
  it('withdrawn from the day it was signed on, once, and the paper of it stays, marked', async () => {
    const { consent } = await pulling(w);
    const { consent: signed } = await onPaper(w, me, consent, { signedOn: addDays(DAY, -2) });
    expect(signed).toMatchObject({ on: addDays(DAY, -2), allowed: ['withdraw', 'cancel'] });
    const early = await withdrawRaw(w, me, signed, { on: addDays(DAY, -3) });
    expect(refusal(early)).toEqual([400, 'validation_failed', 'range']);
    const late = await withdrawRaw(w, me, signed, { on: TOMORROW });
    expect(refusal(late)).toEqual([400, 'validation_failed', 'future_date']);
    const reason = 'يريد رأيًا آخر';
    const commandId = randomUUID();
    const back = consentIn(await withdrawRaw(w, me, signed, { reason, commandId }));
    expect(back).toMatchObject({
      ...{ state: 'withdrawn', on: DAY, reason, number: signed.number, validUntil: null },
      ...{ documentId: signed.documentId, allowed: ['cancel'] },
    });
    expect(consentIn(await withdrawRaw(w, me, signed, { reason, commandId })).version).toBe(
      back.version,
    );
    expect(refusal(await withdrawRaw(w, me, back))).toEqual([409, 'stale']);
    const rows = await dentalAudit(w.clinic.clinicId, 'dental.consent_withdrawn');
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(reason);
  });

  it('cancelled by its own dentist with a reason, from any state, once', async () => {
    const { consent } = await pulling(w);
    const none = await cancelRaw(w, me, consent, { reason: ' ' });
    expect(refusal(none)).toEqual([400, 'validation_failed', 'reason_needed']);
    const { consent: signed } = await onPaper(w, me, consent);
    const gone = consentIn(await cancelRaw(w, me, signed));
    expect(gone).toMatchObject({ state: 'cancelled', on: DAY, allowed: [], validUntil: null });
    expect(gone.reason).toBe('بدأتها لمريض آخر');
    expect(refusal(await cancelRaw(w, me, gone))).toEqual([409, 'stale']);
    // An older screen that acts on what it saw is told to read again.
    const { consent: other } = await pulling(w);
    await refuseRaw(w, me, other);
    expect(refusal(await onPaperOf(other))).toEqual([409, 'stale']);
    expect((await consentRow(other.id)).state).toBe('refused');
  });
});
const onPaperOf = (consent: { id: string; version: number }) =>
  paperRaw(w, me, consent, { attachmentId: randomUUID() });
