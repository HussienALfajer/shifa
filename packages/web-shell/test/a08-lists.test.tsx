// Slice A-08-08, admin web's three lists of A-08 (drawing `A08ClinicalLists`; spec A-08 criteria 2,
// 57, 58; improvements 19, 24): the drugs searched by name, group and mark; the prescription
// templates that wait for the drugs and go with them; the reviewer's profession.
import type { Schemas } from '@shifa/api-client-ts';
import {
  ClinicalListDiff,
  ClinicalListFound,
  ClinicalLists,
  ReviewClinicalListRequest,
  SearchClinicalListRequest,
} from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { DIMA, SAMER } from './a05-board-support.ts';
import { bodiesOf, buttonNamed, dialog, hasButton, one, toasts } from './a05d-support.ts';
import { adminApi, openAdmin } from './admin-support.ts';
import { click, field, flush, type Rendered, type as typeInto } from './render.tsx';
import { type FakeApi, json } from './support.ts';

type Version = Schemas['ClinicalListVersion'];
type List = Schemas['ClinicalList'];
type Item = Schemas['ClinicalListItem'];

let page: Rendered | undefined;
afterEach(async () => {
  await page?.unmount();
  page = undefined;
});

const LISTS = '/platform/clinical-lists';
const versionsOf = (key: string) => `${LISTS}/${key}/versions`;
const SEARCH = `${versionsOf('drugs')}/2026.1/items/search`;
const REASON = 'خطأ في اسم دواء';
const REVIEW = {
  reviewerName: DIMA.name,
  reviewerRole: 'pharmacist' as const,
  profession: null,
  reviewedOn: '2026-12-01',
  note: null,
};
const version = (extra: Partial<Version> = {}): Version => ({
  version: '2026.1',
  count: 312,
  source: 'shifa_names',
  codeSystem: null,
  state: 'reviewed',
  review: REVIEW,
  reviews: [],
  enabled: null,
  ...extra,
});
const LIVE = version({
  state: 'live',
  enabled: { at: '2026-12-02T08:00:00.000Z', byName: SAMER.name, reason: REASON },
});
const drug = (
  code: string,
  name: string,
  extra: Partial<NonNullable<Item['drug']>> = {},
): Item => ({
  code,
  nameAr: 'أموكسيسيلين',
  nameEn: name,
  lateral: null,
  low: null,
  high: null,
  drug: {
    form: 'capsule',
    group: 'penicillins',
    groupNameAr: 'البنسلينات',
    route: 'oral',
    special: false,
    strength: '500 mg',
    tradeNames: ['Amoxil'],
    ...extra,
  },
});
const AMOXICILLIN = drug('amoxicillin-500-capsule', 'Amoxicillin');
const TRAMADOL = drug('tramadol-50-capsule', 'Tramadol', { special: true, tradeNames: [] });
const GROUPS = [
  { key: 'penicillins', nameAr: 'البنسلينات', count: 14 },
  { key: 'opioids', nameAr: 'الأفيونات', count: 5 },
];
const found = (items: Item[], next: number | null = null) => ({
  count: items.length,
  groups: GROUPS,
  items,
  next,
});

/** The eight lists, those named in `live` in use. */
function listsApi(live: List['key'][] = [], versions: Version[] = [version()]): FakeApi {
  const api = adminApi();
  const keys = [
    'diagnoses',
    'allergens',
    'phrases',
    'vital_ranges',
    'drugs',
    'rx_templates',
    'report_wording',
    'dental_diagnoses',
  ] as const;
  const lists = keys.map(
    (key): List => ({ key, live: live.includes(key) ? '2026.1' : null, hidden: false }),
  );
  api.answers[`/api${LISTS}`] = () => json(200, { lists });
  for (const list of lists)
    api.answers[`/api${versionsOf(list.key)}`] = () => json(200, { list, versions });
  return api;
}
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(60);
};
async function openTab(api: FakeApi, name: string): Promise<void> {
  page = await openAdmin(api, '/clinical-lists');
  await flush(100);
  const tab = [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((t) =>
    t.textContent.startsWith(name),
  );
  await click(must(tab, `tab ${name}`));
  await flush(60);
}
const state = () => one('[data-testid="list-state"]').textContent;
const row = () => one('[data-testid="version-2026.1"]').textContent;

describe('the drugs', () => {
  it('say who reviewed them, as what', async () => {
    const api = listsApi(['drugs'], [LIVE]);
    await openTab(api, 'الأدوية');
    expect(state()).toContain('تظهر في بحث الوصفة بالاسم العربي واللاتيني والتجاري.');
    expect(row()).toContain(`المراجع: ${DIMA.name} (صيدلاني) · 01/12/2026`);
    expect(
      ClinicalLists.safeParse({ lists: [{ key: 'drugs', live: '2026.1', hidden: false }] }).success,
    ).toBe(true);
  });

  it('are searched by any name, by group and by the special mark', async () => {
    const api = listsApi();
    api.answers[`/api${SEARCH}`] = (body) => {
      const { query, cursor } = body as Schemas['SearchClinicalListRequest'];
      if (query === 'لا شيء') return json(200, found([]));
      if (query !== null) return json(200, found([TRAMADOL]));
      return cursor === null ? json(200, found([AMOXICILLIN], 50)) : json(200, found([TRAMADOL]));
    };
    expect(ClinicalListFound.safeParse(found([AMOXICILLIN, TRAMADOL], 50)).success).toBe(true);
    await openTab(api, 'الأدوية');
    await press('تصفّح النسخة 2026.1');
    const drawer = () => one('[data-testid="browse"]');
    expect(drawer().textContent).toContain('Amoxicillin 500 mg');
    expect(drawer().textContent).toContain('أموكسيسيلين · كبسول');
    expect(drawer().textContent).toContain('البنسلينات · تجاري: Amoxil');
    // Its key is a machine's.
    expect(drawer().textContent).not.toContain('amoxicillin-500-capsule');
    await press('المزيد');
    expect(drawer().textContent).toContain('Tramadol 500 mg');
    await click(must(drawer().querySelector<HTMLElement>('[role="checkbox"]'), 'the mark'));
    await typeInto(field(drawer(), 'ابحث'), 'tram');
    await flush(300);
    await flush(100);
    expect(drawer().textContent).not.toContain('Amoxicillin');
    const bodies = bodiesOf(api, SEARCH);
    expect(bodies.every((body) => SearchClinicalListRequest.safeParse(body).success)).toBe(true);
    expect(bodies.at(-1)).toEqual({ query: 'tram', group: null, special: true, cursor: null });
    await typeInto(field(drawer(), 'ابحث'), 'لا شيء');
    await flush(300);
    await flush(100);
    expect(drawer().textContent).toContain('لا شيء بهذا البحث.');
  });

  it('say which changed their group', async () => {
    const versions = [version({ version: '2026.2' }), LIVE];
    const api = listsApi(['drugs'], versions);
    const diff = {
      from: '2026.1',
      to: '2026.2',
      added: [],
      renamed: [],
      regrouped: [
        {
          code: TRAMADOL.code,
          before: TRAMADOL,
          after: drug(TRAMADOL.code, 'Tramadol', {
            special: true,
            tradeNames: [],
            group: 'opioids',
            groupNameAr: 'الأفيونات',
          }),
        },
      ],
      removed: [],
      counts: { added: 0, renamed: 0, regrouped: 1, removed: 0 },
    };
    expect(ClinicalListDiff.safeParse(diff).success).toBe(true);
    api.answers[`/api${versionsOf('drugs')}/2026.2/diff`] = () => json(200, diff);
    await openTab(api, 'الأدوية');
    await press('ما تغيّر في النسخة 2026.2');
    const shown = one('[data-testid="diff"]').textContent;
    expect(shown).toContain('تغيّرت مجموعته');
    expect(shown).toContain('الأفيونات');
    expect(shown).toContain('البنسلينات');
  });

  it('take the prescription templates with them when hidden', async () => {
    const api = listsApi(['drugs', 'rx_templates'], [LIVE]);
    await openTab(api, 'الأدوية');
    await press('إخفاء القائمة');
    expect(dialog().textContent).toContain('وتُخفى معها قوالب شفاء، لأنها تستعمل أدويتها.');
    await typeInto(field(dialog(), 'السبب (10 أحرف على الأقل)'), REASON);
    api.answers[`/api${LISTS}/drugs/hide`] = () =>
      json(200, { key: 'drugs', live: '2026.1', hidden: true, alsoHidden: ['rx_templates'] });
    await press('أخفِها', dialog());
    expect(toasts()).toContain('وأُخفيت معها قوالب الوصفات.');
  });

  it('are hidden alone when no clinic has the templates', async () => {
    await openTab(listsApi(['drugs'], [LIVE]), 'الأدوية');
    await press('إخفاء القائمة');
    expect(dialog().textContent).not.toContain('وتُخفى معها');
  });
});

describe('the review', () => {
  it('needs the reviewer’s profession', async () => {
    const api = listsApi([], [version({ state: 'pending_review', review: null })]);
    await openTab(api, 'الأدوية');
    await press('سجّل مراجعة النسخة 2026.1');
    await typeInto(field(dialog(), 'المراجِع'), DIMA.name);
    const parts = [...dialog().querySelectorAll<HTMLInputElement>('[role="group"] input')];
    for (const [i, value] of ['01', '12', '2026'].entries())
      await typeInto(must(parts[i], 'date part'), value);
    await press('احفظ المراجعة', dialog());
    expect(dialog().textContent).toContain('اختر صفة المراجِع.');
    const POST = `${versionsOf('drugs')}/2026.1/review`;
    expect(bodiesOf(api, POST)).toEqual([]);
    const pharmacist = [...dialog().querySelectorAll<HTMLElement>('label')].find((l) =>
      l.textContent.includes('صيدلاني'),
    );
    await click(must(pharmacist, 'the pharmacist'));
    api.answers[`/api${POST}`] = () => json(200, version());
    await press('احفظ المراجعة', dialog());
    const [body] = bodiesOf(api, POST);
    expect(ReviewClinicalListRequest.safeParse(body).success).toBe(true);
    expect(body).toEqual({
      reviewerName: DIMA.name,
      reviewedOn: '2026-12-01',
      reviewerRole: 'pharmacist',
    });
  });
});

describe('the prescription templates', () => {
  it('wait for the drugs, and can be reviewed meanwhile', async () => {
    const versions = [
      version({ version: '2026.2', state: 'pending_review', review: null }),
      version(),
    ];
    await openTab(listsApi([], versions), 'قوالب الوصفات');
    expect(state()).toContain('فعّل قائمة الأدوية أولًا');
    expect(hasButton(document, 'فعّل النسخة 2026.1 للعيادات')).toBe(false);
    expect(hasButton(document, 'سجّل مراجعة النسخة 2026.2')).toBe(true);
  });

  it('are enabled once the drugs are in use', async () => {
    await openTab(listsApi(['drugs']), 'قوالب الوصفات');
    expect(state()).not.toContain('فعّل قائمة الأدوية أولًا');
    await press('فعّل النسخة 2026.1 للعيادات');
    expect(dialog().textContent).toContain(`راجعها ${DIMA.name} (صيدلاني) في 01/12/2026.`);
  });

  it('show their lines as a doctor would find them', async () => {
    const api = listsApi(['drugs']);
    const template: Item = {
      ...AMOXICILLIN,
      code: 'tonsillitis',
      nameAr: 'التهاب اللوزتين',
      nameEn: null,
      lines: [
        {
          drugId: '018f0000-0000-7000-8000-000000000001',
          drugName: 'Amoxicillin 500 mg',
          form: 'capsule',
          note: 'أكمل المدة كلها',
          dose: {
            amount: '1',
            unit: 'capsule',
            frequency: { kind: 'perDay', value: 3 },
            timing: 'after',
            duration: { count: 7, unit: 'day' },
            asNeeded: false,
          },
        },
      ],
    };
    delete template.drug;
    api.answers[`/api${versionsOf('rx_templates')}/2026.1/items/search`] = () =>
      json(200, { ...found([template]), groups: [] });
    await openTab(api, 'قوالب الوصفات');
    await press('تصفّح النسخة 2026.1');
    const shown = one('[data-testid="browse"]').textContent;
    expect(shown).toContain('التهاب اللوزتين');
    expect(shown).toContain('Amoxicillin 500 mg');
    expect(shown).toContain('أكمل المدة كلها');
    expect(shown).not.toContain('المجموعة');
  });
});

describe('the diagnoses of the tooth card (B-01-03)', () => {
  const pending = () => listsApi([], [version({ state: 'pending_review', review: null })]);

  it('are reviewed by a dentist, who is not asked for a profession', async () => {
    await openTab(pending(), 'تشخيصات الأسنان');
    expect(state()).toContain('نصًا حرًا حتى تُفعَّل نسخة راجعها طبيب أسنان');
    await press('سجّل مراجعة النسخة 2026.1');
    expect(dialog().textContent).toContain('طبيب الأسنان المستشار');
    expect(dialog().textContent).not.toContain('صيدلاني');
  });

  it('show their kind, and no key that only a machine reads', async () => {
    const api = pending();
    const item: Item = {
      code: 'apical:acute-abscess',
      nameAr: 'خراج حاد حول الذروة',
      nameEn: 'Acute apical abscess',
      lateral: null,
      low: null,
      high: null,
      diagnosisKind: 'apical',
    };
    api.answers[`/api${versionsOf('dental_diagnoses')}/2026.1/items`] = () =>
      json(200, { items: [item], next: null });
    await openTab(api, 'تشخيصات الأسنان');
    await press('تصفّح النسخة 2026.1');
    const shown = one('[data-testid="browse"]').textContent;
    expect(shown).toContain('خراج حاد حول الذروة');
    expect(shown).toContain('ذروة الجذر · Acute apical abscess');
    expect(shown).not.toContain('apical:acute-abscess');
  });
});
