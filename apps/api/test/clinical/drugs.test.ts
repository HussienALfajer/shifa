// Spec A-08 criteria 2, 4, 42, 45, 58 (slice A-08-02; contract rows «الوصفة»): the platform's drugs,
// templates and wording reach doctors only while a reviewed version is live; the search finds a
// drug by an Arabic or Latin, generic or trade name, favourites first; a favourite keeps the usual
// dose, stays while the list is hidden and is marked once its drug is put away; a member's own.
import { DRUGS_2026_1, type DrugList } from '@shifa/clinical-templates';
import { DRUG_RULES, PlatformRxTemplates, ReportWordings } from '@shifa/contracts';
import { doctorDrugFavourite } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { type DayWorld, dayWorld, get, type Member } from '../queue/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { enableList, hideList } from './diagnoses-support.ts';
import {
  addOf,
  changeOf,
  drugBody,
  drugged,
  favouritesOf,
  okBody,
  searchOf,
  searchRaw,
  starOf,
  startOf,
  unstarOf,
} from './drugs-support.ts';

const AMOXICILLIN = 'amoxicillin-500-mg-capsule';
/** A later list without this amoxicillin. */
const NEXT: DrugList = {
  ...DRUGS_2026_1,
  version: '2027.1',
  items: DRUGS_2026_1.items.filter((d) => d.id !== AMOXICILLIN),
};
const DOSE = {
  amount: '1',
  unit: 'capsule',
  frequency: { kind: 'perDay', value: 3 },
  asNeeded: false,
  timing: 'after',
  duration: { unit: 'day', count: 7 },
} as const;
const HIDDEN = { state: 'hidden', version: null };
const LIVE = { state: 'live', version: '2026.1' };

let w: DayWorld;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  w = await dayWorld(2027_02_01, {
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1, NEXT] },
  });
  doctor = await w.doctor();
  other = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const search = (query: string, m = doctor) => searchOf(w, m.cookie, query);
const ids = async (query: string, m = doctor) =>
  (await search(query, m)).items.map((i) => i.drug.id);
const refusal = (res: Parameters<typeof errorOf>[0]) => [res.statusCode, errorOf(res).code];
const templates = async () =>
  PlatformRxTemplates.parse(
    okBody(await get(w.world.app, '/clinical/rx-templates', doctor.cookie)),
  );
const wording = async (kind: string) =>
  ReportWordings.parse(
    okBody(await get(w.world.app, `/clinical/report-wording?kind=${kind}`, doctor.cookie)),
  );

describe('before any version is enabled (criterion 2)', () => {
  it('only the clinic’s own drugs are found; nothing of Shifa’s is offered', async () => {
    expect(await search('باراسيتامول')).toEqual({ items: [], listState: HIDDEN });
    const own = drugged(await addOf(w, doctor.cookie, drugBody('باراسيتامول العيادة')));
    expect((await search('باراسيتامول')).items).toEqual([
      { drug: own.drug, favourite: false, safety: null },
    ]);
    expect(await startOf(w, doctor.cookie)).toEqual({
      favourites: [],
      recent: [],
      listState: HIDDEN,
    });
    expect(await templates()).toEqual({ items: [], listState: HIDDEN });
    expect(await wording('sick_leave')).toEqual({ items: [], listState: HIDDEN });
    // Never offered: not to be starred either.
    expect((await starOf(w, doctor.cookie, 'platform', AMOXICILLIN)).statusCode).toBe(404);
  });

  it('the templates stay hidden even enabled, while the drugs are (criterion 58)', async () => {
    await enableList('rx_templates', '2026.1');
    expect(await templates()).toEqual({ items: [], listState: HIDDEN });
  });
});

describe('the search over the live list (criterion 4)', () => {
  beforeAll(async () => {
    await enableList('drugs', '2026.1');
  });

  it.each([
    ['اموكسيسيلين', 'amoxicillin'],
    ['الأموكسيسيلين', 'amoxicillin'],
    ['أَمُوكسِي', 'amoxicillin'],
    ['AMOXI', 'amoxicillin'],
    ['بنادول', 'paracetamol'],
    ['panadol', 'paracetamol'],
    ['بروفين', 'ibuprofen'],
    ['ايبوبروفين', 'ibuprofen'],
    ['Augmentin', 'amoxicillin-clavulanic'],
    ['فولتارين', 'diclofenac'],
    ['سيتامول', 'paracetamol'],
    ['ميفيناميك', 'mefenamic-acid'],
    ['حمض الميفيناميك', 'mefenamic-acid'],
    ['غلوكوفاج', 'metformin'],
    // «أل…» is no article: from the third letter, with its hamza or without.
    ['ألب', 'alprazolam'],
    ['ألبي', 'albendazole'],
    ['البيندازول', 'albendazole'],
    ['ألوبي', 'allopurinol'],
    ['ألبرا', 'alprazolam'],
    ['الحديد متعدد', 'iron-polymaltose'],
  ])('%s finds %s', async (query, id) => {
    const [first] = await ids(query);
    expect(first?.startsWith(id), first).toBe(true);
  });

  it.each(['amoxicillin 500', 'اموكسيسيلين ٥٠٠', 'amoxicillin 500mg', 'اموكسيسيلين 500 ملغم'])(
    '%s finds that strength alone',
    async (query) => {
      const found = (await search(query)).items.map((i) => i.drug);
      expect(found.map((d) => d.id)).toContain(AMOXICILLIN);
      expect(found.every((d) => d.strength?.includes('500'))).toBe(true);
    },
  );

  it('finds nothing by the middle of a word, by signs or by a word it lacks', async () => {
    for (const query of ['xicillin', '++', 'amoxicillin سكري']) {
      expect(await ids(query), query).toEqual([]);
    }
    expect((await searchRaw(w, doctor.cookie, 'a')).statusCode).toBe(400);
  });

  it('puts the doctor’s favourites first, then the clinic’s, then the platform’s', async () => {
    const own = drugged(
      await addOf(w, doctor.cookie, drugBody('Amoxicillin Clinic', { strength: null })),
    );
    expect((await starOf(w, doctor.cookie, 'platform', AMOXICILLIN)).statusCode).toBe(204);
    const { items, listState } = await search('amoxicillin');
    expect(listState).toEqual(LIVE);
    expect(items.slice(0, 2).map((i) => [i.drug.source, i.drug.id, i.favourite])).toEqual([
      ['platform', AMOXICILLIN, true],
      ['clinic', own.drug.id, false],
    ]);
    expect(items.slice(2).every((i) => i.drug.source === 'platform' && !i.favourite)).toBe(true);
    expect(items.filter((i) => i.drug.id === AMOXICILLIN)).toHaveLength(1);
    expect(items.length).toBeLessThanOrEqual(DRUG_RULES.resultsMax);
    // Another doctor’s favourites are theirs.
    expect((await search('amoxicillin', other)).items.some((i) => i.favourite)).toBe(false);
  });

  it('leaves no query, name or favourite in the log', () => {
    const log = w.world.app.logs.text();
    for (const word of ['amoxi', 'باراسيتامول', 'panadol']) {
      expect(log.toLowerCase().includes(word), word).toBe(false);
    }
  });
});

describe('favourites (criterion 42)', () => {
  it('keep the usual dose, replaced by the next, once each, the newest first', async () => {
    const paracetamol = 'paracetamol-500-mg-tablet';
    await starOf(w, doctor.cookie, 'platform', AMOXICILLIN, DOSE);
    w.clock.advanceBy(1000);
    await starOf(w, doctor.cookie, 'platform', paracetamol);
    const kept = await favouritesOf(w, doctor.cookie);
    expect(kept.map((f) => [f.drug.id, f.dose])).toEqual([
      [paracetamol, null],
      [AMOXICILLIN, DOSE],
    ]);
    expect((await startOf(w, doctor.cookie)).favourites).toEqual(kept);
    expect(await favouritesOf(w, other.cookie)).toEqual([]);
    for (let i = 0; i < 2; i += 1) {
      const gone = await unstarOf(w, doctor.cookie, 'platform', paracetamol);
      expect(gone.statusCode).toBe(204);
    }
    expect(await favouritesOf(w, doctor.cookie)).toHaveLength(1);
  });

  it('refuse a drug that is none, and a dose that is not one', async () => {
    for (const [source, id] of [
      ['platform', 'none-of-them'],
      ['clinic', 'none-of-them'],
      ['clinic', '00000000-0000-4000-8000-000000000001'],
    ] as const) {
      expect((await starOf(w, doctor.cookie, source, id)).statusCode, id).toBe(404);
    }
    const seven = { ...DOSE, frequency: { kind: 'perDay', value: 7 } };
    const res = await starOf(w, doctor.cookie, 'platform', AMOXICILLIN, seven);
    expect(res.statusCode).toBe(400);
  });

  it('stay while the list is hidden, and are marked once a newer list drops the drug', async () => {
    await hideList('drugs', '2026.1');
    expect(await search('amoxi')).toMatchObject({
      items: [
        { drug: { id: AMOXICILLIN, state: 'active' }, favourite: true },
        { drug: { source: 'clinic' }, favourite: false },
      ],
      listState: HIDDEN,
    });
    await enableList('drugs', '2027.1');
    const [kept] = await favouritesOf(w, doctor.cookie);
    expect(kept).toMatchObject({ drug: { id: AMOXICILLIN, state: 'withdrawn' }, dose: DOSE });
    expect(await ids('amoxicillin 500', other)).not.toContain(AMOXICILLIN);
    // Shifa’s templates mark it too, where they name it.
    const states = (await templates()).items.flatMap((t) =>
      t.lines.filter((l) => l.drug.id === AMOXICILLIN).map((l) => l.drug.state),
    );
    expect(new Set(states)).toEqual(new Set(['withdrawn']));
    await enableList('drugs', '2026.1');
  });

  it('of an archived clinic drug are marked, and not offered by the search', async () => {
    const { drug } = drugged(await addOf(w, doctor.cookie, drugBody('دواء يؤرشف')));
    await starOf(w, doctor.cookie, 'clinic', drug.id);
    expect((await search('يؤرشف')).items).toEqual([{ drug, favourite: true, safety: null }]);
    await changeOf(w, doctor.cookie, drug.id, { expectVersion: 1, state: 'archived' });
    const kept = await favouritesOf(w, doctor.cookie);
    expect(kept.find((f) => f.drug.id === drug.id)?.drug.state).toBe('archived');
    expect((await search('يؤرشف')).items).toEqual([]);
    expect((await starOf(w, other.cookie, 'clinic', drug.id)).statusCode).toBe(404);
  });

  it('stop at a hundred, also when two are starred at once', async () => {
    const at = new Date();
    await superuserDb(workerDatabaseName())
      .insert(doctorDrugFavourite)
      .values(
        DRUGS_2026_1.items.slice(0, DRUG_RULES.favouritesMax - 1).map(({ id }) => ({
          tenantId: w.clinic.clinicId,
          memberId: other.membershipId,
          source: 'platform' as const,
          drugId: id,
          createdAt: at,
          updatedAt: at,
        })),
      );
    const both = await Promise.all(
      DRUGS_2026_1.items.slice(-2).map(({ id }) => starOf(w, other.cookie, 'platform', id)),
    );
    expect(both.map((r) => r.statusCode).sort()).toEqual([204, 409]);
    const refused = both.find((r) => r.statusCode === 409);
    expect(refused && errorOf(refused)).toMatchObject({
      code: 'limit_reached',
      limitReached: { key: 'favourite_drugs', limit: 100, used: 100 },
    });
  });
});

describe('Shifa’s templates and wording once live (criteria 2, 45)', () => {
  it('are offered whole, the wording of the report asked for', async () => {
    const { items, listState } = await templates();
    expect(listState).toEqual(LIVE);
    expect(items).toHaveLength(24);
    expect(items.every((t) => t.lines.every((l) => l.drug.state === 'active'))).toBe(true);
    await enableList('report_wording', '2026.1');
    const referral = await wording('referral');
    expect(referral.items.length).toBeGreaterThan(0);
    expect(referral.items.every((i) => i.id.startsWith('referral:'))).toBe(true);
    const unknown = await get(w.world.app, '/clinical/report-wording?kind=invoice', doctor.cookie);
    expect(unknown.statusCode).toBe(400);
  });
});

describe('who searches', () => {
  it('the owner may (for the clinic’s list); reception may not', async () => {
    expect((await searchOf(w, w.owner, 'amoxi')).items.length).toBeGreaterThan(0);
    expect(refusal(await searchRaw(w, w.desk.cookie, 'amoxi'))).toEqual([403, 'forbidden']);
  });

  it('a member past the limit waits', async () => {
    w.clock.advanceBy(60_000);
    // Ten at a time, the size of the database pool: all at once, a slow machine lets one wait past
    // the pool's limit (503) before it is counted.
    const statuses: number[] = [];
    while (statuses.length < DRUG_RULES.searchesPerMinute) {
      const ten = Array.from({ length: 10 }, () => searchRaw(w, other.cookie, 'amoxi'));
      statuses.push(...(await Promise.all(ten)).map((r) => r.statusCode));
    }
    expect(new Set(statuses)).toEqual(new Set([200]));
    const limited = await searchRaw(w, other.cookie, 'amoxi');
    expect([limited.statusCode, errorOf(limited).code]).toEqual([429, 'rate_limited']);
    w.clock.advanceBy(60_000);
    expect((await searchRaw(w, other.cookie, 'amoxi')).statusCode).toBe(200);
  });
});
