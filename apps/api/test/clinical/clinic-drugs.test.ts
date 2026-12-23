// Spec A-08 criteria 3, 35, 54 (slice A-08-02; contract rows «أدوية العيادة»): the clinic's own drugs,
// one list for the owner and the doctors, from the first day. The same name, strength and form is
// refused, also when archived, with the one that is there; the owner changes any, a doctor what
// they added; none is deleted; another clinic never sees them; audit rows hold no name.
import { randomUUID } from 'node:crypto';
import { DRUG_RULES } from '@shifa/contracts';
import { auditEvent, clinicDrug } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { addOf, changeOf, drugBody, drugged, listOf, listRaw } from './drugs-support.ts';

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2027_02_02);
  doctor = await w.doctor();
  other = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const db = () => superuserDb(workerDatabaseName());
const refusal = (res: Parameters<typeof errorOf>[0]) => [res.statusCode, errorOf(res).code];
const add = async (name: string, extra = {}, m = doctor) =>
  drugged(await addOf(w, m.cookie, drugBody(name, extra)));
const names = async (body = {}) =>
  (await listOf(w, doctor.cookie, body)).items.map((i) => i.drug.nameAr ?? i.drug.nameLatin);

describe('adding (criterion 3)', () => {
  it('answers the drug as every screen shows it, once per command', async () => {
    const body = drugBody('  شراب السعال  ', {
      strength: null,
      form: 'syrup',
      tradeName: 'Tussin',
      group: 'cough',
    });
    const first = await addOf(w, doctor.cookie, { ...body, group: 'none' });
    expect(errorOf(first).details).toEqual([
      { path: 'body.group', code: 'custom', reason: 'unknown_group' },
    ]);
    const sent = { ...body, group: 'penicillins' };
    const added = drugged(await addOf(w, doctor.cookie, sent));
    expect(added).toMatchObject({
      drug: {
        source: 'clinic',
        nameAr: 'شراب السعال',
        nameLatin: null,
        strength: null,
        form: 'syrup',
        route: 'oral',
        group: 'penicillins',
        tradeNames: ['Tussin'],
        special: false,
        state: 'active',
      },
      useCount: 0,
      version: 1,
      allowed: ['edit_drug', 'archive_drug'],
    });
    expect(added.addedByName).not.toBeNull();
    expect(drugged(await addOf(w, doctor.cookie, sent))).toEqual(added);
    const reused = await addOf(w, doctor.cookie, { ...sent, name: 'غيره' });
    expect(refusal(reused)).toEqual([409, 'command_id_taken']);
    expect(refusal(await addOf(w, other.cookie, sent))).toEqual([409, 'command_id_taken']);
    expect((await add('Latin Syrup')).drug).toMatchObject({
      nameLatin: 'Latin Syrup',
      nameAr: null,
    });
  });

  it('refuses the same name, strength and form, however spelled, with the one there', async () => {
    const { drug } = await add('أموكسيل', { strength: '500 mg' });
    const again = await addOf(w, other.cookie, drugBody('اموكسيل', { strength: '٥٠٠ ملغ' }));
    expect(refusal(again)).toEqual([409, 'duplicate_drug']);
    expect(errorOf(again)).toMatchObject({ drug: { id: drug.id, state: 'active' } });
    // Another strength or form is another drug.
    await add('أموكسيل', { strength: '250 mg' });
    await add('أموكسيل', { form: 'capsule' });
    await changeOf(w, doctor.cookie, drug.id, { expectVersion: 1, state: 'archived' });
    const archived = await addOf(w, doctor.cookie, drugBody('أموكسيل'));
    expect(errorOf(archived)).toMatchObject({ drug: { id: drug.id, state: 'archived' } });
  });

  it('keeps one of two added at once', async () => {
    const both = await Promise.all(
      [doctor, other].map((m) => addOf(w, m.cookie, drugBody('سباق'))),
    );
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
  });
});

describe('changing, archiving and restoring (criteria 3, 54)', () => {
  it('goes over the version read, and says what it repeats', async () => {
    const { drug } = await add('دواء أول');
    const second = await add('دواء ثان');
    const change = (body: object, m = doctor) =>
      changeOf(w, m.cookie, drug.id, { expectVersion: 1, ...body });
    const renamed = drugged(await change({ name: 'First', strength: null }));
    expect(renamed).toMatchObject({ drug: { nameLatin: 'First', strength: null }, version: 2 });
    const stale = await change({ name: 'غيره' });
    expect(refusal(stale)).toEqual([409, 'stale']);
    expect(errorOf(stale).stale?.updatedByName).not.toBeNull();
    const repeated = await change({ expectVersion: 2, name: 'دواء ثان', strength: '500mg' });
    expect(errorOf(repeated)).toMatchObject({
      code: 'duplicate_drug',
      drug: { id: second.drug.id, state: 'active' },
    });
    // The fields or the state, never both or neither.
    expect((await change({ expectVersion: 2 })).statusCode).toBe(400);
    expect((await change({ expectVersion: 2, name: 'x', state: 'archived' })).statusCode).toBe(400);
    // The same words change nothing.
    expect(drugged(await change({ expectVersion: 2, name: 'First' })).version).toBe(2);
  });

  it('is restored unless its place was taken', async () => {
    const { drug } = await add('يعود');
    const move = (state: string, expectVersion: number) =>
      changeOf(w, doctor.cookie, drug.id, { expectVersion, state });
    expect(drugged(await move('archived', 1)).drug.state).toBe('archived');
    expect(drugged(await move('active', 2))).toMatchObject({ drug, version: 3 });
    await move('archived', 3);
    const taker = await add('غيره');
    await changeOf(w, doctor.cookie, taker.drug.id, { expectVersion: 1, name: 'يعود' });
    const refused = await move('active', 4);
    expect(errorOf(refused)).toMatchObject({
      code: 'duplicate_drug',
      drug: { id: taker.drug.id, state: 'active' },
    });
  });

  it('is the owner’s for every drug, a doctor’s for their own', async () => {
    const { drug } = await add('من الطبيب الأول');
    const seen = async (cookie: string) =>
      (await listOf(w, cookie, { query: 'الطبيب' })).items[0]?.allowed;
    expect(await seen(other.cookie)).toEqual([]);
    expect(await seen(w.owner)).toEqual(['edit_drug', 'archive_drug']);
    const archive = (cookie: string) =>
      changeOf(w, cookie, drug.id, { expectVersion: 1, state: 'archived' });
    expect(refusal(await archive(other.cookie))).toEqual([403, 'forbidden']);
    expect(drugged(await archive(w.owner)).drug.state).toBe('archived');
    const assistant = await w.member('assistant');
    for (const cookie of [w.desk.cookie, assistant.cookie]) {
      expect((await listRaw(w, cookie)).statusCode).toBe(403);
      expect((await addOf(w, cookie, drugBody('مرفوض'))).statusCode).toBe(403);
      expect((await archive(cookie)).statusCode).toBe(403);
    }
  });
});

describe('the list', () => {
  it('is searched like the platform’s, active or archived, the newest first, with counts', async () => {
    await add('ترتيب واحد');
    await add('ترتيب اثنان');
    expect(await names({ query: 'الترتيب' })).toEqual(['ترتيب اثنان', 'ترتيب واحد']);
    expect(await names({ query: 'tussin' })).toEqual(['شراب السعال']);
    const active = await listOf(w, doctor.cookie);
    const archived = await listOf(w, doctor.cookie, { state: 'archived' });
    expect(active.counts).toEqual(archived.counts);
    expect(archived.items).toHaveLength(archived.counts.archived);
    expect(archived.items.every((i) => i.drug.state === 'archived')).toBe(true);
  });

  it('is the clinic’s alone', async () => {
    const { drug } = await add('سر العيادة');
    const stranger = (await w.world.clinic()).owner.cookie;
    expect((await listOf(w, stranger)).counts).toEqual({ active: 0, archived: 0 });
    const res = await changeOf(w, stranger, drug.id, { expectVersion: 1, state: 'archived' });
    expect(res.statusCode).toBe(404);
  });

  it('pages by fifty and stops at a thousand', async () => {
    const [held] = await db()
      .select({ n: db().$count(clinicDrug, eq(clinicDrug.tenantId, w.clinic.clinicId)) })
      .from(clinicDrug)
      .limit(1);
    const at = new Date();
    await db()
      .insert(clinicDrug)
      .values(
        Array.from({ length: DRUG_RULES.clinicDrugsMax - (held?.n ?? 0) }, (_, i) => ({
          tenantId: w.clinic.clinicId,
          name: `ملء ${String(i)}`,
          form: 'tablet',
          matchKey: `ملء ${String(i)}|`,
          addedBy: other.userId,
          addedAt: at,
          updatedBy: other.userId,
          updatedAt: at,
        })),
      );
    const seen = new Set<string>();
    let cursor: string | null = null;
    let pages = 0;
    do {
      const page: Awaited<ReturnType<typeof listOf>> = await listOf(w, doctor.cookie, { cursor });
      expect(page.items.length).toBeLessThanOrEqual(DRUG_RULES.clinicPage);
      for (const i of page.items) seen.add(i.drug.id);
      cursor = page.next;
      pages += 1;
      if (cursor === null) expect(seen.size).toBe(page.counts.active);
    } while (cursor !== null && pages < 30);
    const full = await addOf(w, doctor.cookie, drugBody('زائد'));
    expect(errorOf(full)).toMatchObject({
      code: 'limit_reached',
      limitReached: { key: 'clinic_drugs', limit: 1000, used: 1000 },
    });
  });
});

describe('the audit (criterion 35)', () => {
  it('names the drug by id, with its version and the fields changed', async () => {
    const rows = await db()
      .select()
      .from(auditEvent)
      .where(
        and(
          eq(auditEvent.tenantId, w.clinic.clinicId),
          like(auditEvent.event, 'clinical.clinic_drug_%'),
        ),
      )
      .orderBy(asc(auditEvent.at));
    expect(new Set(rows.map((r) => r.event))).toEqual(
      new Set(['added', 'changed', 'archived', 'restored'].map((e) => `clinical.clinic_drug_${e}`)),
    );
    const changed = rows.find((r) => r.event === 'clinical.clinic_drug_changed');
    expect(changed?.data).toEqual({ version: 2, fields: ['name', 'strength'] });
    const text = JSON.stringify(rows) + w.world.app.logs.text();
    for (const word of ['شراب', 'أموكسيل', 'Tussin', 'First']) {
      expect(text.includes(word), word).toBe(false);
    }
  });

  it('knows no drug of another id', async () => {
    const res = await changeOf(w, w.owner, randomUUID(), { expectVersion: 1, state: 'archived' });
    expect(refusal(res)).toEqual([404, 'not_found']);
  });
});
