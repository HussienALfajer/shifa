// Spec A-08 criteria 2, 57, 58 (slice A-08-02; contract rows «القوائم السريرية»): the drugs, Shifa's
// prescription templates and the reports' wording are lists like A-07's. Their review names the
// reviewer's profession; a version is searched and filtered by group and by the special mark; a
// drug moved to another group shows as such; the templates never live without the drugs.
import { DRUGS_2026_1, type DrugList, RX_TEMPLATES_2026_1 } from '@shifa/clinical-templates';
import {
  ClinicalListDiff,
  ClinicalListFound,
  ClinicalListItems,
  ClinicalLists,
  ClinicalListVersion,
  HiddenClinicalList,
} from '@shifa/contracts';
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { like } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { testClock } from '../identity/support.ts';
import { errorOf } from '../scheduling/support.ts';
import { get, post, type TeamWorld, teamWorld } from '../team/support.ts';

const AMOXICILLIN = 'amoxicillin-500-mg-capsule';
const PARACETAMOL = 'paracetamol-500-mg-tablet';
/** A later list: one drug in another group, one with other trade names, one without. */
const NEXT: DrugList = {
  ...DRUGS_2026_1,
  version: '2027.1',
  items: DRUGS_2026_1.items.slice(1).map((d) => {
    if (d.id === AMOXICILLIN) return { ...d, group: 'cephalosporins' };
    return d.id === PARACETAMOL ? { ...d, tradeNames: ['Test'] } : d;
  }),
};
const REASON = { reason: 'اعتماد المراجع الصيدلاني للنسخة' };
const REVIEW = { reviewerName: 'صيدلاني تجريبي', reviewedOn: '2026-12-01' };
const BASE = '/platform/clinical-lists';

let world: TeamWorld;

beforeAll(async () => {
  world = await teamWorld(testClock(), 2027_02_03, {
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1, NEXT] },
  });
});

afterAll(async () => {
  await world.app.app.close();
});

const read = (path: string) => get(world.app, `${BASE}${path}`, world.admin.cookie);
const write = (path: string, body: unknown) =>
  post(world.app, `${BASE}${path}`, body, world.admin.cookie);
function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}
const refusal = (res: LightMyRequestResponse) => [res.statusCode, errorOf(res).code];
const search = async (body: object, key = 'drugs') =>
  ClinicalListFound.parse(
    ok(
      await write(`/${key}/versions/2026.1/items/search`, {
        query: null,
        group: null,
        special: false,
        cursor: null,
        ...body,
      }),
    ),
  );

describe('browsing', () => {
  it('shows a drug whole, a template’s lines and a sentence', async () => {
    const drugs = await search({ query: 'اموكسيسيلين ٥٠٠' });
    expect(drugs.items.find((i) => i.code === AMOXICILLIN)).toMatchObject({
      nameEn: 'Amoxicillin',
      drug: { strength: '500 mg', form: 'capsule', route: 'oral', group: 'penicillins' },
    });
    const templates = ClinicalListItems.parse(
      ok(await read('/rx_templates/versions/2026.1/items')),
    );
    expect(templates.items).toHaveLength(RX_TEMPLATES_2026_1.items.length);
    const lines = templates.items.flatMap((i) => i.lines ?? []);
    expect(lines.find((l) => l.drugId === AMOXICILLIN)?.drugName).toBe('Amoxicillin 500 mg');
    const wording = ClinicalListItems.parse(
      ok(await read('/report_wording/versions/2026.1/items')),
    );
    expect(wording.items[0]?.code).toMatch(/^sick_leave:/);
    expect(wording.items.every((i) => i.drug === undefined && i.lines === undefined)).toBe(true);
  });

  it('is filtered by group and by the special mark, by page (criterion 57)', async () => {
    const all = await search({});
    expect(all).toMatchObject({ count: DRUGS_2026_1.items.length, next: 2 });
    expect(all.items).toHaveLength(50);
    expect(all.groups.reduce((sum, g) => sum + g.count, 0)).toBe(all.count);
    const penicillins = await search({ group: 'penicillins' });
    expect(penicillins.count).toBe(all.groups.find((g) => g.key === 'penicillins')?.count);
    const special = await search({ special: true });
    expect(special.count).toBeGreaterThan(0);
    expect(special.items.every((i) => i.drug?.special === true)).toBe(true);
    const last = await search({ cursor: Math.ceil(all.count / 50) });
    expect(last.next).toBeNull();
    // A template is found by its drugs; signs alone name nothing.
    expect((await search({ query: 'amoxicillin' }, 'rx_templates')).count).toBeGreaterThan(0);
    expect(await search({ query: '+' })).toMatchObject({ items: [], count: 0 });
  });

  it('says which drugs moved to another group', async () => {
    const diff = ClinicalListDiff.parse(ok(await read('/drugs/versions/2027.1/diff?from=2026.1')));
    expect(diff.counts).toEqual({ added: 0, renamed: 1, regrouped: 1, removed: 1 });
    expect(diff.regrouped).toMatchObject([
      {
        code: AMOXICILLIN,
        before: { drug: { group: 'penicillins' } },
        after: { drug: { group: 'cephalosporins' } },
      },
    ]);
    expect(diff.renamed.map((r) => r.code)).toEqual([PARACETAMOL]);
  });
});

describe('review and enabling', () => {
  const review = (key: string, extra: object) =>
    write(`/${key}/versions/2026.1/review`, { ...REVIEW, ...extra });

  it('the review names a pharmacist or a doctor (criterion 57)', async () => {
    expect(errorOf(await review('drugs', {})).details).toEqual([
      { path: 'body.reviewerRole', code: 'custom', reason: 'reviewer_role_required' },
    ]);
    expect((await review('drugs', { reviewerRole: 'nurse' })).statusCode).toBe(400);
    const version = ClinicalListVersion.parse(
      ok(await review('drugs', { reviewerRole: 'pharmacist' })),
    );
    const kept = { ...REVIEW, reviewerRole: 'pharmacist', profession: null, note: null };
    expect(version.review).toEqual(kept);
    expect(version.reviews).toEqual([kept]);
    ok(await review('rx_templates', { reviewerRole: 'doctor' }));
  });

  it('the templates follow the drugs, in and out (criterion 58)', async () => {
    const enable = (key: string) => write(`/${key}/versions/2026.1/enable`, REASON);
    expect(refusal(await enable('rx_templates'))).toEqual([409, 'needs_drug_list']);
    ok(await enable('drugs'));
    ok(await enable('rx_templates'));
    const states = async () =>
      ClinicalLists.parse(ok(await read('')))
        .lists.filter((l) => l.key === 'drugs' || l.key === 'rx_templates')
        .map((l) => l.hidden);
    expect(await states()).toEqual([false, false]);
    const hidden = HiddenClinicalList.parse(ok(await write('/drugs/hide', REASON)));
    expect(hidden).toEqual({
      key: 'drugs',
      live: '2026.1',
      hidden: true,
      alsoHidden: ['rx_templates'],
    });
    expect(await states()).toEqual([true, true]);
    expect(refusal(await enable('rx_templates'))).toEqual([409, 'needs_drug_list']);
    // The drugs alone again; hiding them then takes nothing else.
    ok(await enable('drugs'));
    expect(await states()).toEqual([false, true]);
    const again = HiddenClinicalList.parse(ok(await write('/drugs/hide', REASON)));
    expect(again.alsoHidden).toEqual([]);
  });

  it('leaves no query in the audit or the log', async () => {
    const rows = await superuserDb(workerDatabaseName())
      .select()
      .from(auditEvent)
      .where(like(auditEvent.event, 'clinical_list.%'));
    const text = JSON.stringify(rows) + world.app.logs.text();
    for (const word of ['اموكسيسيلين', REVIEW.reviewerName, REASON.reason]) {
      expect(text.includes(word), word).toBe(false);
    }
  });
});
