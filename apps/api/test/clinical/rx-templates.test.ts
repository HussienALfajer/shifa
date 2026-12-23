// Spec A-08 criteria 7, 42, 45 (slice A-08-03, part 1; contract rows «قوالبي وباقاتي»): a doctor's own
// templates, at most a hundred, one of a name; sorted by use; an archived drug is marked.
import { randomUUID } from 'node:crypto';
import { DRUGS_2026_1 } from '@shifa/clinical-templates';
import { PRESCRIPTION_RULES } from '@shifa/contracts';
import { prescriptionTemplate } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { type DayWorld, dayWorld, get, type Member } from '../queue/support.ts';
import { enableList } from './diagnoses-support.ts';
import { addOf, changeOf, drugBody, drugged } from './drugs-support.ts';
import {
  addTemplate,
  begun,
  changeTemplate,
  DOSE,
  freeLine,
  line,
  PARACETAMOL,
  refused,
  removeTemplate,
  saved,
  saveRaw,
  template,
  templatesOf,
  unnamed,
  visitFor,
} from './prescriptions-support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2027_03_12, {
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1] },
  });
  doctor = await w.doctor();
  other = await w.doctor();
  await enableList('drugs', '2026.1');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

it('is kept once for a command, changed over its version and deleted, by its doctor alone', async () => {
  const lines = [line(PARACETAMOL), freeLine('شراب الأعشاب')];
  const commandId = randomUUID();
  const made = template(await addTemplate(w, doctor.cookie, 'التهاب بلعوم', lines, commandId));
  expect(made).toMatchObject({ name: 'التهاب بلعوم', useCount: 0, lastUsedAt: null, version: 1 });
  expect(made.lines.map((l) => l.instruction)).toEqual([
    'حبة واحدة · 3 مرات يوميًا · بعد الطعام · لمدة 5 أيام',
    'مرة عند النوم',
  ]);
  const again = template(await addTemplate(w, doctor.cookie, 'التهاب بلعوم', lines, commandId));
  expect(again).toEqual(made);
  const reused = await addTemplate(w, doctor.cookie, 'آخر', lines, commandId);
  expect(refused(reused).code).toBe('command_id_taken');

  const taken = refused(await addTemplate(w, doctor.cookie, ' إلتهاب  بلعوم ', lines));
  expect([taken.code, taken.existingName]).toEqual(['name_taken', 'التهاب بلعوم']);
  // Another doctor's names are their own.
  template(await addTemplate(w, other.cookie, 'التهاب بلعوم', lines));
  expect((await templatesOf(w, other.cookie)).items).toHaveLength(1);

  const next = { expectVersion: 1, name: 'التهاب حلق', lines: unnamed([line(PARACETAMOL)]) };
  expect((await changeTemplate(w, other.cookie, made.id, next)).statusCode).toBe(404);
  const changed = template(await changeTemplate(w, doctor.cookie, made.id, next));
  expect([changed.version, changed.name, changed.lines.length]).toEqual([2, 'التهاب حلق', 1]);
  expect(refused(await changeTemplate(w, doctor.cookie, made.id, next)).code).toBe('stale');

  expect((await removeTemplate(w, other.cookie, made.id, 2)).statusCode).toBe(404);
  expect(refused(await removeTemplate(w, doctor.cookie, made.id, 1)).code).toBe('stale');
  expect((await removeTemplate(w, doctor.cookie, made.id, 2)).statusCode).toBe(204);
  expect((await templatesOf(w, doctor.cookie)).items).toEqual([]);
  for (const cookie of [w.desk.cookie, w.clinic.owner.cookie]) {
    expect((await get(w.world.app, '/me/prescription-templates', cookie)).statusCode).toBe(403);
  }
});

it('refuses a line a prescription refuses, and no line at all', async () => {
  const add = async (lines: Parameters<typeof addTemplate>[3]) =>
    refused(await addTemplate(w, doctor.cookie, 'قالب مرفوض', lines));
  expect((await add([])).code).toBe('validation_failed');
  expect((await add(Array.from({ length: 16 }, () => line(PARACETAMOL)))).reason).toBe(
    'too_many_lines',
  );
  expect((await add([line('no-such-drug')])).reason).toBe('unknown_drug');
  const nameless = await addTemplate(w, doctor.cookie, 'ـــ', [line(PARACETAMOL)]);
  expect(refused(nameless).code).toBe('validation_failed');
  const syrup = { dose: { ...DOSE, unit: 'ml' }, quantity: { value: 2, computed: false } };
  expect((await add([line(PARACETAMOL, syrup)])).reason).toBe('not_countable');
});

it('counts its uses, the most used first, and marks an archived drug', async () => {
  const own = drugged(await addOf(w, doctor.cookie, drugBody('Shifazol')));
  const mine = line('', { drug: { source: 'clinic', id: own.drug.id } });
  const rare = template(await addTemplate(w, doctor.cookie, 'أ نادر', [line(PARACETAMOL)]));
  const usual = template(await addTemplate(w, doctor.cookie, 'ب معتاد', [mine]));
  const theirs = template(await addTemplate(w, other.cookie, 'لغيري', [mine]));
  const { visitId } = await visitFor(w, doctor);
  const { id } = await begun(w, doctor.cookie, visitId);
  const use = async (version: number, usedTemplateId: string) =>
    saved(await saveRaw(w, doctor.cookie, id, version, [mine], { usedTemplateId }));
  await use(1, usual.id);
  // Another doctor's template, or one deleted meanwhile, counts nothing and stops nothing.
  await use(2, theirs.id);
  await changeOf(w, doctor.cookie, own.drug.id, { expectVersion: 1, state: 'archived' });
  const { items, limit } = await templatesOf(w, doctor.cookie);
  expect(limit).toBe(PRESCRIPTION_RULES.templatesMax);
  expect(items.map((i) => [i.id, i.useCount])).toEqual([
    [usual.id, 1],
    [rare.id, 0],
  ]);
  expect(items[0]?.lastUsedAt).toBe(w.clock.now().toISOString());
  expect(items[0]?.lines[0]?.drug?.state).toBe('archived');
  expect((await templatesOf(w, other.cookie)).items.every((i) => i.useCount === 0)).toBe(true);
});

it('a hundred at most (criterion 7)', async () => {
  const third = await w.doctor();
  const at = w.clock.now();
  await superuserDb(workerDatabaseName())
    .insert(prescriptionTemplate)
    .values(
      Array.from({ length: PRESCRIPTION_RULES.templatesMax }, (_, i) => ({
        tenantId: w.clinic.clinicId,
        memberId: third.membershipId,
        name: `قالب ${String(i)}`,
        matchKey: `قالب ${String(i)}`,
        lines: unnamed([line(PARACETAMOL)]),
        createdAt: at,
        updatedAt: at,
      })),
    );
  const full = refused(await addTemplate(w, third.cookie, 'زائد', [line(PARACETAMOL)]));
  expect([full.code, full.limitReached]).toEqual([
    'limit_reached',
    { key: 'rx_templates', limit: 100, used: 100 },
  ]);
});
