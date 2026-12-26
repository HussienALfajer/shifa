// Spec A-08 criteria 5–8, 13–16, 36, 39–42 (slice A-08-03, part 1; contract rows «الوصفة»): a draft is
// its doctor's, saved whole over the version it was typed on without losing a line; every answer
// checks the lines against the chart's allergies and says what was not compared; a reason answers
// the allergies it was given for and no other; the search, recent drugs and the visit follow.
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1, PUBLISHED_ALLERGENS } from '@shifa/clinical-templates';
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { type DayWorld, dayWorld, type Member, post } from '../queue/support.ts';
import { enableList, hideList } from './diagnoses-support.ts';
import { addOf, drugBody, drugged, okBody } from './drugs-support.ts';
import { addItemOf, endItemOf, item, stated, stateNoneOf, todayOf } from './history-support.ts';
import {
  AMOXICILLIN,
  acknowledged,
  acknowledgeRaw,
  beginRaw,
  begun,
  CEFIXIME,
  DOSE,
  discardRaw,
  draftOf,
  freeLine,
  line,
  lineRows,
  PARACETAMOL,
  pageOf,
  pageRaw,
  prescriptionRow,
  refused,
  rxSignals,
  saved,
  saveRaw,
  visitFor,
} from './prescriptions-support.ts';
import { deleteEmptyOf, signOf } from './signing-support.ts';
import { clinicalAudit, visited, visitOf } from './support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2027_03_11, {
    clinicalContent: {
      ...PUBLISHED_CONTENT,
      drugs: [DRUGS_2026_1],
      allergens: PUBLISHED_ALLERGENS,
    },
  });
  doctor = await w.doctor();
  other = await w.doctor();
  await enableList('drugs', '2026.1');
  await enableList('allergens', '2026.1');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const allergic = async (patientId: string, agent: string, extra: Record<string, unknown> = {}) =>
  item(
    await addItemOf(w, doctor.cookie, patientId, {
      type: 'allergy',
      flagged: false,
      agent,
      ...extra,
    }),
  );
const save = (id: string, version: number, lines: Parameters<typeof saveRaw>[4], extra = {}) =>
  saveRaw(w, doctor.cookie, id, version, lines, extra);

describe('a draft', () => {
  it('begins once, is on the visit’s card and goes away when discarded', async () => {
    const { visitId } = await visitFor(w, doctor);
    const before = visited(await visitOf(w, doctor.cookie, visitId));
    expect(before.allowed).toContain('write_prescription');
    expect([before.prescriptions, before.empty]).toEqual([[], true]);

    const commandId = randomUUID();
    const first = saved(await beginRaw(w, doctor.cookie, visitId, commandId));
    expect(first).toMatchObject({ version: 1, lines: [], advice: null, replaces: null });
    expect(first.allowed).toEqual([
      'edit_prescription',
      'issue_prescription',
      'discard_prescription',
      'save_template',
    ]);
    expect(saved(await beginRaw(w, doctor.cookie, visitId, commandId)).id).toBe(first.id);

    const during = visited(await visitOf(w, doctor.cookie, visitId));
    expect(during.prescriptions).toEqual([
      {
        draft: { id: first.id, lineCount: 0, updatedAt: first.updatedAt },
        document: null,
        drugs: [],
        allowed: first.allowed,
      },
    ]);
    // Something is in it: it is no empty draft to sweep away.
    expect(during.empty).toBe(false);
    expect(during.allowed).not.toContain('delete_empty');
    expect(refused(await deleteEmptyOf(w, doctor.cookie, [visitId])).code).toBe('not_empty');

    expect((await discardRaw(w, doctor.cookie, first.id, 1)).statusCode).toBe(204);
    expect((await pageRaw(w, doctor.cookie, first.id)).statusCode).toBe(404);
    expect(visited(await visitOf(w, doctor.cookie, visitId)).empty).toBe(true);
    const events = await clinicalAudit(w.clinic.clinicId);
    expect(events.filter((e) => e.targetId === first.id).map((e) => e.event)).toEqual([
      'clinical.prescription_added',
      'clinical.prescription_discarded',
    ]);
    expect(await rxSignals(w.clinic.clinicId, visitId)).toEqual([
      { kind: 'clinical.prescription', visitId, prescriptionId: first.id, version: 1 },
      { kind: 'clinical.prescription', visitId, prescriptionId: first.id, version: 2 },
    ]);
  });

  it('keeps its lines in order with their Arabic line and counted quantity', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    stated(await stateNoneOf(w, doctor.cookie, patientId));
    const { id } = await begun(w, doctor.cookie, visitId);
    const lines = [
      line(PARACETAMOL),
      line(AMOXICILLIN, { dose: { ...DOSE, amount: '0.5', unit: 'ml' }, note: 'رجّ العبوة' }),
      line(CEFIXIME, { dose: null, quantity: { value: 12, computed: false } }),
      freeLine('شراب الأعشاب', 'ملعقة صباحًا'),
    ];
    const answer = saved(await save(id, 1, lines, { advice: 'أكثر من السوائل' }));
    expect(answer).toMatchObject({ version: 2, advice: 'أكثر من السوائل' });
    expect(answer.lines.map((l) => [l.id, l.position])).toEqual(lines.map((l, i) => [l.id, i + 1]));
    expect(answer.lines[0]).toMatchObject({
      drug: { id: PARACETAMOL, state: 'active' },
      instruction: 'حبة واحدة · 3 مرات يوميًا · بعد الطعام · لمدة 5 أيام',
      quantity: { value: 15, computed: true },
      duplicate: false,
    });
    expect(answer.lines[1]).toMatchObject({
      dose: { amount: '0.5' },
      quantity: { value: null, computed: true },
      note: 'رجّ العبوة',
    });
    expect(answer.lines[2]).toMatchObject({
      instruction: '',
      quantity: { value: 12, computed: false },
    });
    expect(answer.lines[3]).toMatchObject({
      drug: null,
      dose: null,
      quantity: null,
      instruction: 'ملعقة صباحًا',
    });
    expect((await pageOf(w, doctor.cookie, id)).prescription).toEqual(answer);
  });

  it('refuses what a line cannot be, naming the rule', async () => {
    const { visitId } = await visitFor(w, doctor);
    const { id } = await begun(w, doctor.cookie, visitId);
    const reason = async (lines: Parameters<typeof saveRaw>[4], extra = {}) =>
      refused(await save(id, 1, lines, extra)).reason;
    expect(await reason(Array.from({ length: 16 }, () => line(PARACETAMOL)))).toBe(
      'too_many_lines',
    );
    expect(await reason([], { advice: 'ا'.repeat(501) })).toBe('advice_too_long');
    expect(await reason([line('no-such-drug')])).toBe('unknown_drug');
    expect(
      await reason([line(randomUUID(), { drug: { source: 'clinic', id: randomUUID() } })]),
    ).toBe('unknown_drug');
    const syrup = { dose: { ...DOSE, unit: 'ml' }, quantity: { value: 2, computed: false } };
    expect(await reason([line(PARACETAMOL, syrup)])).toBe('not_countable');
    // Both or neither of a drug and free text, and one id twice.
    const both = { freeText: { name: 'أ', instruction: 'ب' } };
    const twice = line(PARACETAMOL);
    for (const lines of [[line(PARACETAMOL, both)], [line('', { drug: null })], [twice, twice]]) {
      expect(refused(await save(id, 1, lines)).code).toBe('validation_failed');
    }
    expect((await prescriptionRow(id))?.version).toBe(1);
  });

  it('a stale save answers what the server holds and loses nothing; a repeat writes once', async () => {
    const { visitId } = await visitFor(w, doctor);
    const { id } = await begun(w, doctor.cookie, visitId);
    const mine = [line(PARACETAMOL)];
    const commandId = randomUUID();
    const first = saved(await save(id, 1, mine, { commandId }));
    const views = async () =>
      (await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed')).length;
    const before = await views();
    expect(saved(await save(id, 1, mine, { commandId }))).toEqual(first);
    // What the server holds now was read once more.
    expect(await views()).toBe(before + 1);
    expect(refused(await save(id, 1, [], { commandId })).code).toBe('command_id_taken');
    const stale = refused(await save(id, 1, [line(CEFIXIME)]));
    expect([stale.status, stale.code, stale.prescription]).toEqual([409, 'stale', first]);
    const late = refused(await discardRaw(w, doctor.cookie, id, 1));
    expect([late.code, late.prescription]).toEqual(['stale', first]);
    expect(await lineRows(id)).toHaveLength(1);
  });

  it('the same medicine twice is marked, in another strength or as text too', async () => {
    const { visitId } = await visitFor(w, doctor);
    const lines = [
      line(AMOXICILLIN),
      line('amoxicillin-250-mg-capsule'),
      line(PARACETAMOL),
      freeLine('Paracetamol'),
      line(CEFIXIME),
    ];
    const answer = await draftOf(w, doctor.cookie, visitId, lines);
    expect(answer.lines.map((l) => l.duplicate)).toEqual([true, true, true, true, false]);
  });

  it('is read by the visit’s readers and written by its doctor alone', async () => {
    const { visitId } = await visitFor(w, doctor);
    const { id } = await draftOf(w, doctor.cookie, visitId, [line(PARACETAMOL)]);
    const read = await pageOf(w, other.cookie, id);
    expect(read.prescription.allowed).toEqual([]);
    const { cookie } = other;
    for (const res of [
      await beginRaw(w, cookie, visitId),
      await saveRaw(w, cookie, id, 2, []),
      await discardRaw(w, cookie, id, 2),
    ]) {
      expect([res.statusCode, refused(res).code]).toEqual([403, 'forbidden']);
    }
    expect((await pageRaw(w, w.desk.cookie, id)).statusCode).toBe(403);
    const { tab } = await supportTabOn(w.world, w.clinic);
    expect((await pageOf(w, tab, id)).prescription.allowed).toEqual([]);
    expect((await saveRaw(w, tab, id, 2, [])).statusCode).toBe(403);
    const views = await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed');
    const ofVisit = views.filter((v) => (v.data as { visitId?: string }).visitId === visitId);
    // The opening, and one for each of the two reads.
    expect(ofVisit).toHaveLength(3);
  });

  it('stops the signing until it is issued or discarded; a signed visit takes no other', async () => {
    const { visitId } = await visitFor(w, doctor);
    const { id, updatedAt } = await draftOf(w, doctor.cookie, visitId, [line(PARACETAMOL)]);
    const { version } = visited(await visitOf(w, doctor.cookie, visitId));
    const stopped = refused(await signOf(w, doctor.cookie, visitId, version));
    expect([stopped.status, stopped.code, stopped.drafts]).toEqual([
      409,
      'draft_prescription',
      [{ id, lineCount: 1, updatedAt }],
    ]);
    await discardRaw(w, doctor.cookie, id, 2);
    const { signedNow } = await import('./signing-support.ts');
    const signed = await signedNow(w, doctor.cookie, visitId);
    expect(signed.allowed).not.toContain('write_prescription');
    expect(refused(await beginRaw(w, doctor.cookie, visitId)).code).toBe('visit_signed');
  });
});

describe('the allergy check', () => {
  it('names the allergies a drug meets, asks for a reason, and asks again for a new one', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const held = await allergic(patientId, 'البنسلين', { severity: 'severe', reaction: 'طفح' });
    const lines = [line(AMOXICILLIN), line(CEFIXIME), line(PARACETAMOL)];
    const draft = await draftOf(w, doctor.cookie, visitId, lines);
    const said = { agent: 'البنسلين', reaction: 'طفح', severity: 'severe' };
    const met = { historyItemId: held.id, ...said, revision: 0 };
    expect(draft.lines.map((l) => l.safety)).toEqual([
      { state: 'match', cause: null, allergies: [met], acknowledgement: null },
      { state: 'related', cause: null, allergies: [met], acknowledgement: null },
      { state: 'clear', cause: null, allergies: [], acknowledgement: null },
    ]);
    expect(draft.safety).toEqual({
      compared: lines.map((l) => l.id),
      unchecked: [],
      agentsUnknown: [],
      allergyState: 'recorded',
      namesOnly: false,
    });

    const { id } = draft;
    const ack = (lineId: string, expectVersion: number, reason: string) =>
      acknowledgeRaw(w, doctor.cookie, id, lineId, { expectVersion, reason });
    const [first, , safe] = lines;
    if (!first || !safe) throw new Error('lines');
    expect(refused(await ack(first.id, 2, '  ')).reason).toBe('reason_required');
    expect(refused(await ack(safe.id, 2, 'سبب')).reason).toBe('nothing_to_acknowledge');
    expect((await ack(randomUUID(), 2, 'سبب')).statusCode).toBe(404);
    expect(refused(await ack(first.id, 1, 'سبب')).code).toBe('stale');
    const done = acknowledged(await ack(first.id, 2, 'تناوله سابقًا دون تفاعل'));
    expect(done.version).toBe(3);
    expect(done.line.safety.acknowledgement?.reason).toBe('تناوله سابقًا دون تفاعل');
    const audit = await clinicalAudit(w.clinic.clinicId, 'clinical.allergy_acknowledged');
    expect(audit.filter((a) => a.targetId === id).map((a) => a.data)).toEqual([
      { visitId, version: 3, lineId: first.id, historyItemIds: [held.id] },
    ]);

    // The reason stays with its line over a save, and not with another drug in its place.
    const kept = saved(await save(id, 3, [{ ...first, note: 'ملاحظة' }]));
    expect(kept.lines[0]?.safety.acknowledgement).not.toBeNull();
    const swapped = saved(await save(id, 4, [{ ...line(CEFIXIME), id: first.id }]));
    expect(swapped.lines[0]?.safety.acknowledgement).toBeNull();

    const again = saved(await save(id, 5, [first]));
    acknowledged(await ack(first.id, again.version, 'سبب'));
    await allergic(patientId, 'الأموكسيسيلين');
    const [asked] = (await pageOf(w, doctor.cookie, id)).prescription.lines;
    expect(asked?.safety.allergies).toHaveLength(2);
    expect(asked?.safety.acknowledgement).toBeNull();
    // An ended allergy is no longer met.
    const day = todayOf(w);
    await endItemOf(w, doctor.cookie, held.id, { expectVersion: 1, on: day, reason: 'نُفيت' });
    const [left] = (await pageOf(w, doctor.cookie, id)).prescription.lines;
    expect(left?.safety.allergies.map((a) => a.agent)).toEqual(['الأموكسيسيلين']);
  });

  it('says what it could not compare, and that nothing is recorded', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    const own = drugged(await addOf(w, doctor.cookie, drugBody('Shifazol')));
    const mine = line('', { drug: { source: 'clinic', id: own.drug.id } });
    const lines = [line(PARACETAMOL), freeLine('شراب الأعشاب'), mine];
    const draft = await draftOf(w, doctor.cookie, visitId, lines);
    expect(draft.safety.allergyState).toBe('not_recorded');
    expect(draft.safety.compared).toEqual([]);
    expect(draft.lines.map((l) => l.safety.cause)).toEqual([
      'allergy_not_recorded',
      'free_text',
      'allergy_not_recorded',
    ]);
    const page = await pageOf(w, doctor.cookie, draft.id);
    expect(page.alerts.map((a) => a.kind)).toContain('allergy_not_recorded');
    expect(page.lastWeight).toBeNull();
    expect(page.patient.id).toBe(patientId);

    stated(await stateNoneOf(w, doctor.cookie, patientId));
    const none = (await pageOf(w, doctor.cookie, draft.id)).prescription;
    expect(none.safety.allergyState).toBe('none_known');
    expect(none.lines.map((l) => l.safety.cause)).toEqual([null, 'free_text', 'no_group']);

    // The penicillin in it is known; the word beside it is not (audit PAT-01).
    await allergic(patientId, 'بنسلين وزعتر بري');
    const unknown = (await pageOf(w, doctor.cookie, draft.id)).prescription;
    expect(unknown.safety.agentsUnknown).toEqual(['بنسلين وزعتر بري']);
    expect(unknown.lines[0]?.safety).toMatchObject({ state: 'unchecked', cause: 'unknown_agent' });
  });

  it('the search says it of each drug, for the doctor’s own draft alone', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    await allergic(patientId, 'البنسلين');
    const { id: prescriptionId } = await begun(w, doctor.cookie, visitId);
    const views = async () =>
      (await clinicalAudit(w.clinic.clinicId, 'clinical.visit_viewed')).filter(
        (v) => v.targetId === patientId && v.actorId === doctor.userId,
      ).length;
    // The visit was opened a while ago (the log is append-only for everybody else).
    await superuserDb(workerDatabaseName()).transaction(async (tx) => {
      await tx.execute(sql`set local session_replication_role = replica`);
      await tx
        .update(auditEvent)
        .set({ at: sql`${auditEvent.at} - interval '11 minutes'` })
        .where(eq(auditEvent.targetId, patientId));
    });
    const before = await views();
    const search = (cookie: string, body: Record<string, unknown>) =>
      post(w.world.app, '/clinical/drugs/search', { query: 'amoxicillin', ...body }, cookie);
    const { DrugSearchResult } = await import('@shifa/contracts');
    const found = DrugSearchResult.parse(okBody(await search(doctor.cookie, { prescriptionId })));
    expect(found.items.length).toBeGreaterThan(0);
    for (const { safety } of found.items) expect(safety).toEqual({ state: 'match', cause: null });
    // It reads the chart: one row, not one for each letter typed.
    await search(doctor.cookie, { prescriptionId });
    expect(await views()).toBe(before + 1);
    const plain = DrugSearchResult.parse(okBody(await search(doctor.cookie, {})));
    expect(plain.items.every((i) => i.safety === null)).toBe(true);
    expect((await search(other.cookie, { prescriptionId })).statusCode).toBe(404);
    expect((await search(doctor.cookie, { prescriptionId: randomUUID() })).statusCode).toBe(404);
  });

  it('compares names alone while a list is hidden, and says so (criterion 15)', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    await allergic(patientId, 'البنسلين');
    await allergic(patientId, 'الأموكسيسيلين');
    const lines = [line(AMOXICILLIN), line(CEFIXIME)];
    const { id } = await draftOf(w, doctor.cookie, visitId, lines);
    await hideList('allergens', '2026.1');
    const hidden = (await pageOf(w, doctor.cookie, id)).prescription;
    expect(hidden.safety.namesOnly).toBe(true);
    expect(hidden.lines.map((l) => [l.safety.state, l.safety.cause])).toEqual([
      ['match', null],
      ['unchecked', 'list_hidden'],
    ]);
    // The drugs of a draft stay named when their list is hidden, and it still saves.
    await hideList('drugs', '2026.1');
    const still = saved(await save(id, 2, lines));
    expect(still.lines.map((l) => l.drug?.id)).toEqual([AMOXICILLIN, CEFIXIME]);
    await enableList('drugs', '2026.1');
    await enableList('allergens', '2026.1');
  });
});
