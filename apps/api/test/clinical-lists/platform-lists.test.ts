// Spec A-07 criteria 60, 61 (slice A-07-04; contract rows «القوائم السريرية»): the super admin
// browses a list's versions, compares them, records a version's clinical review once, enables a
// reviewed one for every clinic and hides the list; every call is audited by list and version, never
// with the reason; clinic members reach none of it.

import {
  ALLERGENS_2026_1,
  DENTAL_DIAGNOSES_2026_1,
  DIAGNOSES_2026_1,
  type DiagnosisList,
  PHRASES_2026_1,
} from '@shifa/clinical-templates';
import {
  ClinicalList,
  ClinicalListDiff,
  type ClinicalListItem,
  ClinicalListItems,
  ClinicalLists,
  ClinicalListVersion,
  ClinicalListVersions,
  ClinicalSettings,
  HiddenClinicalList,
} from '@shifa/contracts';
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { asc, like } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { testClock } from '../identity/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { type Clinic, get, post, type TeamWorld, teamWorld } from '../team/support.ts';

const ADDED = { code: 'Z99.9', nameAr: 'بند تجريبي', nameEn: 'Test item' };
const NEXT: DiagnosisList = {
  ...DIAGNOSES_2026_1,
  version: '2027.1',
  items: [
    ...DIAGNOSES_2026_1.items
      .filter((i) => i.code !== 'J45.9')
      .map((i) => (i.code === 'G43.9' ? { ...i, nameAr: 'الصداع النصفي' } : i)),
    { ...ADDED, lateral: false },
  ],
};
const COUNT = DIAGNOSES_2026_1.items.length;
const REASON = 'اعتماد المراجع السريري للنسخة';
const REVIEW = {
  reviewerName: 'د. مراجع تجريبي',
  reviewedOn: '2026-12-01',
  note: 'مراجعة كاملة',
};

let world: TeamWorld;
let clinic: Clinic;

beforeAll(async () => {
  world = await teamWorld(testClock(), 2026_12_83, {
    clinicalContent: { ...PUBLISHED_CONTENT, diagnoses: [DIAGNOSES_2026_1, NEXT] },
  });
  clinic = await world.clinic();
});

afterAll(async () => {
  await world.app.app.close();
});

const BASE = '/platform/clinical-lists';
const read = (path: string) => get(world.app, `${BASE}${path}`, world.admin.cookie);
const write = (path: string, body: unknown) =>
  post(world.app, `${BASE}${path}`, body, world.admin.cookie);
function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}
const versions = async () => ClinicalListVersions.parse(ok(await read('/diagnoses/versions')));
const refusal = (res: LightMyRequestResponse) => [res.statusCode, errorOf(res).code];
const audit = () =>
  superuserDb(workerDatabaseName())
    .select()
    .from(auditEvent)
    .where(like(auditEvent.event, 'clinical_list.%'))
    .orderBy(asc(auditEvent.at));
const codes = (items: readonly ClinicalListItem[]) => items.map((i) => i.code);

describe('browsing', () => {
  it('lists the nine, none enabled, and a list’s versions newest first', async () => {
    const { lists } = ClinicalLists.parse(ok(await read('')));
    expect(lists).toEqual(
      [
        'diagnoses',
        'allergens',
        'phrases',
        'vital_ranges',
        'drugs',
        'rx_templates',
        'report_wording',
        'dental_diagnoses',
        'consent_texts',
      ].map((key) => ({
        key,
        // The first ranges are in force before any review (OD-247).
        live: key === 'vital_ranges' ? '2026.1' : null,
        hidden: false,
      })),
    );
    const body = await versions();
    expect(body.versions).toEqual(
      ['2027.1', '2026.1'].map((version) => ({
        version,
        count: COUNT,
        source: 'shifa_names',
        codeSystem: 'ICD-10 2019',
        state: 'pending_review',
        review: null,
        reviews: [],
        enabled: null,
      })),
    );
    const ranges = ClinicalListVersions.parse(ok(await read('/vital_ranges/versions')));
    expect(ranges.versions[0]).toMatchObject({ source: 'common_references', codeSystem: null });
    // A-07-05: the common allergens (criterion 51).
    const agents = ClinicalListVersions.parse(ok(await read('/allergens/versions')));
    const { version, items } = ALLERGENS_2026_1;
    expect(agents.versions).toMatchObject([{ version, count: items.length, codeSystem: null }]);
    const page = ClinicalListItems.parse(ok(await read(`/allergens/versions/${version}/items`)));
    expect(page.items[0]).toMatchObject({ code: items[0]?.id, nameAr: items[0]?.nameAr });
    // B-01-03: the tooth card's diagnoses, each with its kind (criterion 17 of B-01a).
    const dental = ClinicalListVersions.parse(ok(await read('/dental_diagnoses/versions')));
    const of = DENTAL_DIAGNOSES_2026_1;
    expect(dental.versions).toMatchObject([
      { version: of.version, count: of.items.length, state: 'pending_review', codeSystem: null },
    ]);
    const teeth = ClinicalListItems.parse(
      ok(await read('/dental_diagnoses/versions/2026.1/items')),
    );
    expect(teeth.items[0]).toMatchObject({
      code: of.items[0]?.id,
      nameAr: of.items[0]?.nameAr,
      diagnosisKind: of.items[0]?.kind,
    });
    // A-07-06: the note's phrases, each code naming its section (criterion 6).
    const phrases = ClinicalListVersions.parse(ok(await read('/phrases/versions')));
    expect(phrases.versions).toMatchObject([
      { version: PHRASES_2026_1.version, count: PHRASES_2026_1.items.length, enabled: null },
    ]);
    const first = ClinicalListItems.parse(ok(await read('/phrases/versions/2026.1/items')));
    expect(first.items[0]).toMatchObject({
      code: PHRASES_2026_1.items[0]?.id,
      nameAr: PHRASES_2026_1.items[0]?.text,
    });
  });

  it('pages a version’s items', async () => {
    const page = async (n: number) =>
      ClinicalListItems.parse(ok(await read(`/diagnoses/versions/2026.1/items?page=${String(n)}`)));
    const all: ClinicalListItem[] = [];
    for (let next: number | null = 1; next !== null; ) {
      const body: ClinicalListItems = await page(next);
      expect(body.items.length).toBeLessThanOrEqual(50);
      all.push(...body.items);
      next = body.next;
    }
    expect(codes(all)).toEqual(DIAGNOSES_2026_1.items.map((i) => i.code));
    expect(all[0]).toMatchObject({ low: null, high: null, lateral: false });
    expect(await page(1000)).toEqual({ items: [], next: null });
    const ranges = ClinicalListItems.parse(ok(await read('/vital_ranges/versions/2026.1/items')));
    expect(ranges.items).toContainEqual({
      code: 'pulse:adult',
      nameAr: null,
      nameEn: null,
      lateral: null,
      low: '60',
      high: '100',
    });
  });

  it('compares two versions by code; with nothing before, all is added', async () => {
    const diff = async (query = '') =>
      ClinicalListDiff.parse(ok(await read(`/diagnoses/versions/2027.1/diff${query}`)));
    const body = await diff('?from=2026.1');
    expect(body).toMatchObject({
      from: '2026.1',
      to: '2027.1',
      counts: { added: 1, renamed: 1, regrouped: 0, removed: 1 },
      regrouped: [],
      renamed: [
        { code: 'G43.9', before: { nameAr: 'الشقيقة' }, after: { nameAr: 'الصداع النصفي' } },
      ],
    });
    expect([codes(body.added), codes(body.removed)]).toEqual([[ADDED.code], ['J45.9']]);
    expect(await diff()).toMatchObject({ from: null, counts: { added: COUNT, removed: 0 } });
  });

  it('knows no other version or list', async () => {
    for (const path of [
      '/diagnoses/versions/9.9/items',
      '/diagnoses/versions/2026.1/diff?from=9.9',
    ]) {
      expect((await read(path)).statusCode, path).toBe(404);
    }
    expect((await read('/medicines/versions')).statusCode).toBe(400);
  });
});

describe('review, enable, hide (criterion 60)', () => {
  it('goes in that order, each with its who, when and why', async () => {
    expect(refusal(await write('/diagnoses/versions/2026.1/enable', { reason: REASON }))).toEqual([
      409,
      'not_reviewed',
    ]);
    expect(refusal(await write('/diagnoses/hide', { reason: REASON }))).toEqual([
      409,
      'list_hidden',
    ]);
    const future = await write('/diagnoses/versions/2026.1/review', {
      ...REVIEW,
      reviewedOn: '2099-01-01',
    });
    expect(errorOf(future).details).toEqual([
      { path: 'body.reviewedOn', code: 'custom', reason: 'future_date' },
    ]);
    const reviewed = ClinicalListVersion.parse(
      ok(await write('/diagnoses/versions/2026.1/review', REVIEW)),
    );
    expect(reviewed).toMatchObject({
      state: 'reviewed',
      review: { ...REVIEW, reviewerRole: null },
      enabled: null,
    });
    expect(refusal(await write('/diagnoses/versions/2026.1/review', REVIEW))).toEqual([
      409,
      'already_reviewed',
    ]);

    const short = await write('/diagnoses/versions/2026.1/enable', { reason: 'قصير' });
    expect(errorOf(short).details).toEqual([
      { path: 'body.reason', code: 'custom', reason: 'reason_too_short' },
    ]);
    const enable = async (version: string) =>
      ClinicalList.parse(
        ok(await write(`/diagnoses/versions/${version}/enable`, { reason: REASON })),
      );
    expect(await enable('2026.1')).toEqual({ key: 'diagnoses', live: '2026.1', hidden: false });
    const [, first] = (await versions()).versions;
    expect(first).toMatchObject({ state: 'live', enabled: { reason: REASON } });
    expect(first?.enabled?.byName).not.toBe('');
    // Again: nothing more is recorded.
    await enable('2026.1');
    expect((await versions()).versions[1]).toEqual(first);

    ok(await write('/diagnoses/versions/2027.1/review', REVIEW));
    await enable('2027.1');
    expect((await versions()).versions.map((v) => v.state)).toEqual(['live', 'previous']);
    // Back to the one before (a rollback), then hidden and enabled again.
    await enable('2026.1');
    const hidden = HiddenClinicalList.parse(ok(await write('/diagnoses/hide', { reason: REASON })));
    expect(hidden).toEqual({ key: 'diagnoses', live: '2026.1', hidden: true, alsoHidden: [] });
    expect(refusal(await write('/diagnoses/hide', { reason: REASON }))).toEqual([
      409,
      'list_hidden',
    ]);
    expect(await enable('2026.1')).toMatchObject({ hidden: false });
  });

  it('hides the first vital ranges too, in force before any review; their return needs one', async () => {
    const settings = () => get(world.app, '/clinical/settings', clinic.owner.cookie);
    const pulse = async () =>
      ClinicalSettings.parse(ok(await settings())).ranges.find(
        (r) => r.vital === 'pulse' && r.band === 'adult',
      )?.low;
    expect(await pulse()).toBe('60');
    // Counted in characters, as the database counts them.
    const emoji = await write('/vital_ranges/hide', { reason: '😀😀😀😀😀' });
    expect(emoji.statusCode).toBe(400);
    const hidden = HiddenClinicalList.parse(
      ok(await write('/vital_ranges/hide', { reason: REASON })),
    );
    expect(hidden).toMatchObject({ key: 'vital_ranges', live: '2026.1', hidden: true });
    expect(await pulse()).toBeNull();
    const enable = () => write('/vital_ranges/versions/2026.1/enable', { reason: REASON });
    expect(refusal(await enable())).toEqual([409, 'not_reviewed']);
    ok(await write('/vital_ranges/versions/2026.1/review', REVIEW));
    ok(await enable());
    expect(await pulse()).toBe('60');
  });

  it('leaves audit rows of the list and version, without the reason or the reviewer', async () => {
    const rows = await audit();
    expect(new Set(rows.map((r) => r.event))).toEqual(
      new Set([
        'clinical_list.listed',
        'clinical_list.viewed',
        'clinical_list.reviewed',
        'clinical_list.enabled',
        'clinical_list.hidden',
      ]),
    );
    expect(new Set(rows.map((r) => r.actorId)).size).toBe(1);
    const enabled = rows.findLast((r) => r.event === 'clinical_list.enabled');
    expect(enabled?.data).toMatchObject({ list: 'vital_ranges', version: '2026.1' });
    const text = JSON.stringify(rows) + world.app.logs.text();
    for (const secret of [REASON, REVIEW.reviewerName, REVIEW.note]) {
      expect(text.includes(secret)).toBe(false);
    }
  });

  it('is the super admin’s alone (criterion 61)', async () => {
    const { cookie } = clinic.owner;
    expect((await get(world.app, BASE, cookie)).statusCode).toBe(403);
    const hide = await post(world.app, `${BASE}/diagnoses/hide`, { reason: REASON }, cookie);
    expect(hide.statusCode).toBe(403);
    expect((await get(world.app, BASE)).statusCode).toBe(401);
  });
});
