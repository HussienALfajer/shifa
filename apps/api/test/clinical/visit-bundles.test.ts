// Spec A-08 criteria 18, 46 (slice A-08-05, part 2; contract rows «تطبيق باقة»): a bundle's ticked parts
// are added to one's own draft visit in one transaction, after what is written and never over it;
// the follow-up is proposed; undone whole, until something it added was changed.
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1, PUBLISHED_ALLERGENS } from '@shifa/clinical-templates';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { DAY, type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import {
  addBundle,
  allOf,
  applicationRows,
  applied,
  applyBundle,
  bundle,
  bundlesOf,
  changeBundle,
  coded,
  J02,
  partsWith,
  planned,
  previewBundle,
  previewOf,
  removeBundle,
  undoBundle,
  written,
} from './bundles-support.ts';
import { changeOf, addOf as diagnose, diagnosed, enableList, listed } from './diagnoses-support.ts';
import { addItemOf, item } from './history-support.ts';
import {
  AMOXICILLIN,
  CEFIXIME,
  draftOf,
  freeLine,
  issueRaw,
  line,
  lineRows,
  PARACETAMOL,
  pageRaw,
  prescriptionRow,
  refused,
  saved,
  saveRaw,
  visitFor,
} from './prescriptions-support.ts';
import {
  clinicalAudit,
  noted,
  saveOf,
  section,
  sectionRows,
  signDirectly,
  textOf,
  visited,
  visitOf,
} from './support.ts';

const ADVICE = 'راحة وسوائل دافئة';

let w: DayWorld;
let doctor: Member;
let other: Member;
/** Two diagnoses, two lines, advice and a week's follow-up. */
let whole: string;

const keep = async (parts: Parameters<typeof partsWith>[0], body = {}) =>
  bundle(
    await addBundle(w, doctor.cookie, `باقة ${randomUUID().slice(0, 8)}`, {
      parts: partsWith(parts),
      ...body,
    }),
  );

beforeAll(async () => {
  w = await dayWorld(2027_04_07, {
    clinicalContent: {
      ...PUBLISHED_CONTENT,
      drugs: [DRUGS_2026_1],
      allergens: PUBLISHED_ALLERGENS,
    },
  });
  doctor = await w.doctor();
  other = await w.doctor();
  for (const key of ['diagnoses', 'drugs', 'allergens'] as const) await enableList(key, '2026.1');
  const made = await keep(
    {
      diagnoses: [coded(J02), written('إرهاق عام')],
      lines: [line(AMOXICILLIN), freeLine('غرغرة')],
      advice: ADVICE,
      followUp: '1w',
    },
    { shared: true },
  );
  whole = made.id;
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const visit = async (id: string) => visited(await visitOf(w, doctor.cookie, id));
const preview = (visitId: string, id = whole) => previewOf(w, doctor.cookie, visitId, id);
const apply = (visitId: string, body: Record<string, unknown>, m = doctor) =>
  applyBundle(w, m.cookie, visitId, body);
const undo = (visitId: string, applicationId: string, m = doctor) =>
  undoBundle(w, m.cookie, visitId, applicationId);

/** All a bundle could have written to a visit. */
async function stateOf(visitId: string) {
  const { version, sections, diagnoses, prescriptions, bundles } = await visit(visitId);
  return { version, sections, diagnoses, prescriptions, bundles };
}

describe('applying', () => {
  it('the whole of it to an empty visit; the follow-up is proposed, not booked', async () => {
    const { visitId } = await visitFor(w, doctor);
    const plan = await applied(w, doctor.cookie, visitId, whole);
    const week = { interval: '1w', date: addDays(DAY, 7) };
    expect(plan).toMatchObject({
      version: 2,
      plan: { linkId: 'plan', text: ADVICE, version: 1, copiedFrom: null },
      diagnoses: [{ list: { code: J02 }, version: 1 }, { text: 'إرهاق عام' }],
      prescription: { lines: [{ drug: { id: AMOXICILLIN } }, { position: 2 }] },
      followUp: week,
    });
    const now = await visit(visitId);
    expect(now).toMatchObject({ version: 2, followUp: null, empty: false });
    expect(textOf(now, 'plan')).toBe(ADVICE);
    expect(now.bundles).toMatchObject([{ applicationId: plan.applicationId, followUp: week }]);
    const rows = (await clinicalAudit(w.clinic.clinicId, 'clinical.bundle_applied')).filter(
      (r) => r.targetId === visitId,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.data).toMatchObject({
      applicationId: plan.applicationId,
      bundleId: whole,
      diagnoses: 2,
      lines: 2,
      advice: true,
      followUp: true,
    });
    const [used] = (await bundlesOf(w, doctor.cookie)).items.filter((b) => b.id === whole);
    expect(used?.lastUsedAt).not.toBeNull();
    expect(used?.version).toBe(1);
  });

  it('only what is ticked, once for one command', async () => {
    const { visitId } = await visitFor(w, other);
    const shown = await previewOf(w, other.cookie, visitId, whole);
    const second = shown.diagnoses[1]?.id ?? '';
    const body = { ...allOf(shown), commandId: randomUUID(), parts: [second, 'advice'] };
    const plan = planned(await apply(visitId, body, other));
    expect(plan.diagnoses.map((d) => d.text)).toEqual(['إرهاق عام']);
    expect([plan.plan.text, plan.prescription, plan.followUp]).toEqual([ADVICE, null, null]);
    expect(planned(await apply(visitId, body, other))).toEqual(plan);
    expect(await applicationRows(visitId)).toHaveLength(1);
    const changed = refused(await apply(visitId, { ...body, parts: ['advice'] }, other));
    expect(changed.code).toBe('command_id_taken');
    const strange = { ...allOf(shown), expectVersion: 2, parts: [randomUUID()] };
    expect(refused(await apply(visitId, strange, other))).toMatchObject({
      status: 400,
      details: [{ path: 'body.parts' }],
    });
  });

  it('after what is there, never over it, and never a thing twice', async () => {
    const { visitId, patientId } = await visitFor(w, doctor);
    await saveOf(w, doctor.cookie, visitId, [section('plan', 'تحليل دم')]);
    await diagnose(w, doctor.cookie, visitId, listed(J02, { certainty: 'provisional' }));
    const own = [line(PARACETAMOL), freeLine('غرغرة', 'صباحًا')];
    const draft = await draftOf(w, doctor.cookie, visitId, own, { advice: 'بعد الطعام' });
    const allergy = { type: 'allergy', flagged: false, agent: 'الأموكسيسيلين' };
    item(await addItemOf(w, doctor.cookie, patientId, allergy));
    const shown = await preview(visitId);
    expect(shown.diagnoses.map((d) => d.already)).toEqual([true, false]);
    expect(shown.lines.map((l) => [l.already, l.safety.state])).toEqual([
      [false, 'match'],
      [true, 'unchecked'],
    ]);
    expect(shown).toMatchObject({
      advice: { text: ADVICE, already: false, fits: true },
      prescription: { id: draft.id },
      linesLeft: 13,
    });
    const plan = planned(await apply(visitId, allOf(shown)));
    expect(plan.plan.text).toBe(`تحليل دم\n${ADVICE}`);
    expect(plan.diagnoses.map((d) => [d.list?.code ?? d.text, d.certainty])).toEqual([
      [J02, 'provisional'],
      ['إرهاق عام', 'confirmed'],
    ]);
    const { prescription } = plan;
    expect([prescription?.id, prescription?.advice]).toEqual([draft.id, 'بعد الطعام']);
    expect(prescription?.lines.map((l) => l.drug?.id ?? l.freeText?.instruction)).toEqual([
      PARACETAMOL,
      'صباحًا',
      AMOXICILLIN,
    ]);
    // The allergy is met on the draft as on any other: it is not issued without a reason.
    expect(prescription?.lines[2]?.safety).toMatchObject({ state: 'match', acknowledgement: null });
    const issue = await issueRaw(w, doctor.cookie, draft.id, prescription?.version ?? 0);
    expect(refused(issue).code).toBe('allergy_unacknowledged');
    // A second one joins, and its follow-up takes the place of the first's.
    const more = await keep({ lines: [line(CEFIXIME)], followUp: '1m' });
    const next = await preview(visitId, more.id);
    expect(next.followUp?.replaces?.interval).toBe('1w');
    const last = planned(await apply(visitId, allOf(next)));
    expect([last.followUp?.interval, last.prescription?.lines.length]).toEqual(['1m', 4]);
    expect((await visit(visitId)).bundles).toHaveLength(2);
  });

  it('a dose taken down in steps goes in whole; applied again it adds nothing', async () => {
    const steps = [line(CEFIXIME), line(CEFIXIME, { note: 'ثم نصف الجرعة' })];
    const { id } = await keep({ lines: steps, advice: ADVICE });
    const { visitId } = await visitFor(w, doctor);
    const first = await applied(w, doctor.cookie, visitId, id);
    expect(first.prescription?.lines.map((l) => l.note)).toEqual([null, 'ثم نصف الجرعة']);
    const again = await preview(visitId, id);
    expect([again.advice?.already, again.lines.map((l) => l.already)]).toEqual([
      true,
      [true, true],
    ]);
    const second = planned(await apply(visitId, allOf(again)));
    expect([second.plan.text, second.prescription?.lines.length]).toEqual([ADVICE, 2]);
    // Undoing the second takes nothing of the first's.
    const left = planned(await undoBundle(w, doctor.cookie, visitId, second.applicationId));
    expect([left.plan.text, left.prescription?.lines.length]).toEqual([ADVICE, 2]);
  });
});

describe('all of it or nothing', () => {
  it('a plan that would be too long, more lines or more diagnoses than fit', async () => {
    const { visitId } = await visitFor(w, doctor);
    noted(await saveOf(w, doctor.cookie, visitId, [section('plan', 'س'.repeat(3990))]));
    const shown = await preview(visitId);
    expect(shown.advice?.fits).toBe(false);
    const before = await stateOf(visitId);
    expect(refused(await apply(visitId, allOf(shown)))).toMatchObject({
      status: 400,
      reason: 'section_too_long',
    });
    expect(await stateOf(visitId)).toEqual(before);

    const full = Array.from({ length: 14 }, (_, i) => freeLine(`مادة ${String(i)}`));
    await draftOf(w, doctor.cookie, visitId, full);
    const crowded = await preview(visitId);
    expect(crowded.linesLeft).toBe(1);
    const body = allOf(crowded);
    body.parts = body.parts.filter((p) => p !== 'advice');
    const held = await stateOf(visitId);
    expect(refused(await apply(visitId, body)).reason).toBe('too_many_lines');
    expect(await stateOf(visitId)).toEqual(held);
  });

  it('a write the database refuses at the end leaves none of the earlier ones', async () => {
    const { visitId } = await visitFor(w, doctor);
    const body = allOf(await preview(visitId));
    const before = await stateOf(visitId);
    const db = superuserDb(workerDatabaseName());
    await db.execute(
      sql`alter table plan_bundle_application add constraint refused check (bundle_name = 'x') not valid`,
    );
    const res = await apply(visitId, body);
    await db.execute(sql`alter table plan_bundle_application drop constraint refused`);
    expect(res.statusCode).toBe(500);
    expect(await stateOf(visitId)).toEqual(before);
    expect(await sectionRows(visitId)).toEqual([]);
    expect((await apply(visitId, body)).statusCode).toBe(200);
  });

  it('a visit or a bundle changed since it was read, or a visit signed', async () => {
    const { visitId } = await visitFor(w, doctor);
    const { id, name } = await keep({ advice: 'أولى' });
    const body = allOf(await preview(visitId, id));
    const parts = partsWith({ advice: 'ثانية' });
    const change = { expectVersion: 1, name, shared: false, parts };
    expect((await changeBundle(w, doctor.cookie, id, change)).statusCode).toBe(200);
    expect(refused(await apply(visitId, body)).code).toBe('bundle_changed');
    const again = allOf(await preview(visitId, id));
    await applied(w, doctor.cookie, visitId, whole);
    expect(refused(await apply(visitId, again)).code).toBe('stale');
    const last = allOf(await preview(visitId, id));
    await signDirectly(visitId);
    expect(refused(await apply(visitId, last)).code).toBe('visit_signed');
    expect(refused(await previewBundle(w, doctor.cookie, visitId, id)).code).toBe('visit_signed');
  });

  it('nobody but the visit’s doctor, nor with a bundle they may not use', async () => {
    const { visitId } = await visitFor(w, doctor);
    const body = allOf(await preview(visitId));
    const { tab } = await supportTabOn(w.world, w.clinic);
    for (const cookie of [other.cookie, w.desk.cookie, w.owner, tab]) {
      expect((await applyBundle(w, cookie, visitId, body)).statusCode).toBe(403);
      expect((await previewBundle(w, cookie, visitId, whole)).statusCode).toBe(403);
    }
    const secret = await keep({ advice: 'خاصة' });
    const theirs = await visitFor(w, other);
    const mine = { ...body, bundleId: secret.id, parts: ['advice'] };
    expect((await apply(theirs.visitId, mine, other)).statusCode).toBe(404);
    expect((await apply(randomUUID(), body)).statusCode).toBe(404);
  });
});

describe('undoing', () => {
  it('takes out all it added and nothing else; asked again it answers the visit', async () => {
    const { visitId } = await visitFor(w, doctor);
    await saveOf(w, doctor.cookie, visitId, [section('plan', 'تحليل دم')]);
    await diagnose(w, doctor.cookie, visitId, listed(J02));
    const draft = await draftOf(w, doctor.cookie, visitId, [line(PARACETAMOL)]);
    const before = await stateOf(visitId);
    const { applicationId } = await applied(w, doctor.cookie, visitId, whole);
    // What the doctor wrote after it stays.
    await saveOf(w, doctor.cookie, visitId, [section('plan', `تحليل دم\n${ADVICE}\nصورة صدر`, 2)]);
    expect((await undo(visitId, applicationId, other)).statusCode).toBe(403);
    const plan = planned(await undo(visitId, applicationId));
    expect(plan.plan.text).toBe('تحليل دم\nصورة صدر');
    expect(plan.diagnoses).toEqual(before.diagnoses);
    expect(plan.prescription?.lines.map((l) => l.drug?.id)).toEqual([PARACETAMOL]);
    expect([plan.prescription?.id, plan.followUp]).toEqual([draft.id, null]);
    expect((await visit(visitId)).bundles).toEqual([]);
    expect(planned(await undo(visitId, applicationId))).toEqual(plan);
    const other_ = await visitFor(w, doctor);
    expect((await undo(other_.visitId, applicationId)).statusCode).toBe(404);
    const undone = await clinicalAudit(w.clinic.clinicId, 'clinical.bundle_undone');
    expect(undone.filter((r) => r.targetId === visitId)).toHaveLength(1);
  });

  it('a prescription it began goes with its last line, unless advice was written on it', async () => {
    const lines = await keep({ lines: [line(CEFIXIME)] });
    const { visitId } = await visitFor(w, doctor);
    const first = await applied(w, doctor.cookie, visitId, lines.id);
    const rx = first.prescription?.id ?? '';
    const gone = planned(await undo(visitId, first.applicationId));
    expect(gone.prescription).toBeNull();
    expect((await pageRaw(w, doctor.cookie, rx)).statusCode).toBe(404);
    expect(await prescriptionRow(rx)).toBeUndefined();

    const next = await applied(w, doctor.cookie, visitId, lines.id);
    const { id = '', version = 0, lines: added = [] } = next.prescription ?? {};
    const same = added.map(({ id: lineId, drug, freeText, dose, quantity, note }) => ({
      id: lineId,
      drug: drug && { source: drug.source, id: drug.id },
      freeText,
      dose,
      quantity: quantity && {
        value: quantity.computed ? null : quantity.value,
        computed: quantity.computed,
      },
      note,
    }));
    saved(await saveRaw(w, doctor.cookie, id, version, same, { advice: 'مع الطعام' }));
    const kept = planned(await undo(visitId, next.applicationId));
    expect(kept.prescription).toMatchObject({ id, lines: [], advice: 'مع الطعام' });
    expect(await lineRows(id)).toEqual([]);
  });

  it('two of them in any order', async () => {
    const one = await keep({ lines: [line(CEFIXIME)], advice: 'أولى' });
    const two = await keep({ lines: [line(PARACETAMOL)], advice: 'ثانية' });
    const { visitId } = await visitFor(w, doctor);
    const first = await applied(w, doctor.cookie, visitId, one.id);
    const second = await applied(w, doctor.cookie, visitId, two.id);
    const left = planned(await undo(visitId, first.applicationId));
    expect([left.plan.text.trim(), left.prescription?.lines.length]).toEqual(['ثانية', 1]);
    // Deleted meanwhile: what it added is still known.
    expect((await removeBundle(w, doctor.cookie, two.id, 1)).statusCode).toBe(204);
    const none = planned(await undo(visitId, second.applicationId));
    expect([none.plan.text.trim(), none.prescription]).toEqual(['', null]);
  });

  it('not once something it added was changed, and then nothing of it goes', async () => {
    const start = async () => {
      const { visitId, patientId } = await visitFor(w, doctor);
      return { visitId, patientId, plan: await applied(w, doctor.cookie, visitId, whole) };
    };
    type Applied = Awaited<ReturnType<typeof start>>;
    const changes: Record<string, (on: Applied) => Promise<unknown>> = {
      plan: ({ visitId }) => saveOf(w, doctor.cookie, visitId, [section('plan', 'راحة', 1)]),
      diagnosis: ({ visitId, plan }) =>
        changeOf(w, doctor.cookie, visitId, plan.diagnoses[0]?.id ?? '', {
          expectVersion: 1,
          certainty: 'provisional',
        }).then(diagnosed),
      line: ({ plan }) =>
        saveRaw(w, doctor.cookie, plan.prescription?.id ?? '', plan.prescription?.version ?? 0, [
          freeLine('غيرها'),
        ]).then(saved),
    };
    for (const [what, change] of Object.entries(changes)) {
      const on = await start();
      await change(on);
      const before = await stateOf(on.visitId);
      const res = refused(await undo(on.visitId, on.plan.applicationId));
      expect([res.status, res.code], what).toEqual([409, 'changed_since']);
      expect(await stateOf(on.visitId), what).toEqual(before);
    }
    const signed = await start();
    await signDirectly(signed.visitId);
    expect(refused(await undo(signed.visitId, signed.plan.applicationId)).code).toBe(
      'visit_signed',
    );
  });

  it('not once the lines it added were issued', async () => {
    const lines = await keep({ lines: [line(CEFIXIME)] });
    const { visitId } = await visitFor(w, doctor);
    const plan = await applied(w, doctor.cookie, visitId, lines.id);
    const { id = '', version = 0 } = plan.prescription ?? {};
    expect((await issueRaw(w, doctor.cookie, id, version)).statusCode).toBe(200);
    expect(refused(await undo(visitId, plan.applicationId)).code).toBe('changed_since');
    // The next bundle begins a prescription of its own.
    const more = await applied(w, doctor.cookie, visitId, lines.id);
    expect(more.prescription?.id).not.toBe(id);
  });
});
