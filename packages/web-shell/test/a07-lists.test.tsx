// Slice A-07-15, admin web's «القوائم السريرية» (drawing `A07ClinicalLists`; spec A-07 criteria 60, 61;
// gaps 29, 30; improvement 24): what clinics have of each list, its versions, browsing, the
// comparison, the review, enabling and hiding with a reason, and what another admin did first.
import type { Schemas } from '@shifa/api-client-ts';
import {
  ClinicalListDiff,
  ClinicalListItems,
  ClinicalListReasonRequest,
  ClinicalLists,
  ClinicalListVersions,
  ReviewClinicalListRequest,
} from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { DIMA, SAMER } from './a05-board-support.ts';
import { bodiesOf, buttonNamed, dialog, hasButton, noDialog, one, toasts } from './a05d-support.ts';
import { adminApi, openAdmin } from './admin-support.ts';
import { click, field, flush, type Rendered, type as typeInto } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

type Version = Schemas['ClinicalListVersion'];
type List = Schemas['ClinicalList'];
type Item = Schemas['ClinicalListItem'];

let page: Rendered | undefined;
afterEach(async () => {
  await page?.unmount();
  page = undefined;
});

const LISTS = '/platform/clinical-lists';
const of = (key: string) => `${LISTS}/${key}/versions`;
const FIRST = `${of('diagnoses')}/2026.1`;
const NEXT = `${of('diagnoses')}/2026.2`;
const REASON = 'اعتمدها المستشار السريري';

const list = (extra: Partial<List> = {}): List => ({
  key: 'diagnoses',
  live: null,
  hidden: false,
  ...extra,
});
const version = (extra: Partial<Version> = {}): Version => ({
  version: '2026.1',
  count: 412,
  source: 'shifa_names',
  codeSystem: 'ICD-10 2019',
  state: 'pending_review',
  review: null,
  reviews: [],
  enabled: null,
  ...extra,
});
const REVIEW = {
  reviewerName: DIMA.name,
  reviewerRole: null,
  profession: null,
  reviewedOn: '2026-12-01',
  note: 'راجعتُ الأسماء.',
};
const ENABLED = { at: '2026-12-02T08:00:00.000Z', byName: SAMER.name, reason: REASON };
const item = (code: string, nameAr: string, extra: Partial<Item> = {}): Item => ({
  code,
  nameAr,
  nameEn: null,
  lateral: null,
  low: null,
  high: null,
  ...extra,
});
const LIVE = version({ state: 'live', review: REVIEW, enabled: ENABLED });
const REVIEWED = version({ version: '2026.2', count: 424, state: 'reviewed', review: REVIEW });

function listsApi(shown: List = list(), versions: Version[] = [version()]): FakeApi {
  const api = adminApi();
  const others = (['allergens', 'phrases', 'vital_ranges'] as const).map((key) => list({ key }));
  // Their own tests are in a08-lists.test.tsx.
  const later = (['drugs', 'rx_templates', 'report_wording', 'dental_diagnoses'] as const).map(
    (key) => list({ key }),
  );
  api.answers[`/api${LISTS}`] = () => json(200, { lists: [shown, ...others, ...later] });
  api.answers[`/api${of(shown.key)}`] = () => json(200, { list: shown, versions });
  return api;
}
async function openLists(api: FakeApi = listsApi()): Promise<FakeApi> {
  page = await openAdmin(api, '/clinical-lists');
  await flush(100);
  return api;
}
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(60);
};
const tab = (name: string) =>
  must(
    [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((t) =>
      t.textContent.startsWith(name),
    ),
    `tab ${name}`,
  );
const state = () => one('[data-testid="list-state"]').textContent;
const row = (name: string) => one(`[data-testid="version-${name}"]`);
const reasonField = () => field(dialog(), 'السبب (10 أحرف على الأقل)');

describe('what clinics have now', () => {
  it('a list never enabled is hidden, and its version waits for a review', async () => {
    const api = await openLists();
    expect(ClinicalLists.safeParse({ lists: [list()] }).success).toBe(true);
    expect(state()).toContain('لم تُفعَّل بعد');
    expect(state()).toContain('الأطباء يكتبون التشخيص نصًا حرًا');
    expect(row('2026.1').textContent).toContain('412 تشخيصًا');
    expect(row('2026.1').textContent).toContain('تنتظر المراجعة');
    expect(row('2026.1').textContent).toContain('ICD-10 2019 · الأسماء العربية من فريق شفاء');
    expect(row('2026.1').textContent).toContain('لم تُراجَع بعد');
    // Never enabled before its review, never hidden before it is enabled.
    expect(hasButton(document, 'فعّل النسخة 2026.1 للعيادات')).toBe(false);
    expect(hasButton(document, 'إخفاء القائمة')).toBe(false);
    expect(hasButton(document, 'ما تغيّر في النسخة 2026.1')).toBe(false);
    expect(api.calls).not.toContain(`GET /api${of('allergens')}`);
  });

  it('a live one names its version, its review and who enabled it', async () => {
    const shown = list({ live: '2026.1' });
    const versions = [REVIEWED, LIVE];
    expect(ClinicalListVersions.safeParse({ list: shown, versions }).success).toBe(true);
    await openLists(listsApi(shown, versions));
    expect(state()).toContain('مفعّلة: 2026.1');
    expect(tab('التشخيصات').textContent).toContain('مفعّلة: 2026.1');
    expect(row('2026.1').textContent).toContain(`المراجع: ${DIMA.name} · 01/12/2026`);
    expect(row('2026.1').textContent).toContain('راجعتُ الأسماء.');
    expect(row('2026.1').textContent).toContain(`فعّلها ${SAMER.name} في 02/12/2026: ${REASON}`);
    expect(hasButton(document, 'فعّل النسخة 2026.1 للعيادات')).toBe(false);
    expect(hasButton(document, 'فعّل النسخة 2026.2 للعيادات')).toBe(true);
    expect(hasButton(document, 'إخفاء القائمة')).toBe(true);
  });

  it('a hidden one can be enabled again', async () => {
    await openLists(listsApi(list({ live: '2026.1', hidden: true }), [LIVE]));
    expect(state()).toContain('مخفية');
    expect(row('2026.1').textContent).toContain('آخر نسخة فُعّلت');
    expect(hasButton(document, 'فعّل النسخة 2026.1 للعيادات')).toBe(true);
    expect(hasButton(document, 'إخفاء القائمة')).toBe(false);
  });

  it('the vital ranges work from the first version, reviewed or not', async () => {
    const api = listsApi();
    // As the server answers before any enabling (OD-247): live, with neither review nor enabling.
    const ranges = version({
      count: 6,
      source: 'common_references',
      codeSystem: null,
      state: 'live',
    });
    api.answers[`/api${of('vital_ranges')}`] = () =>
      json(200, { list: list({ key: 'vital_ranges', live: '2026.1' }), versions: [ranges] });
    await openLists(api);
    await click(tab('مجالات العلامات'));
    await flush(60);
    expect(state()).toContain('تعمل العيادات بالنسخة 2026.1 دون مراجعة مسجّلة');
    expect(hasButton(document, 'سجّل مراجعة النسخة 2026.1')).toBe(true);
    expect(row('2026.1').textContent).toContain('قيم مرجعية شائعة، للبالغين فقط');
  });

  it('says when it did not load, and tries again', async () => {
    const api = listsApi();
    api.answers[`/api${of('diagnoses')}`] = () => errorAnswer(500, 'internal_error');
    await openLists(api);
    expect(document.body.textContent).toContain('تعذّر تحميل القوائم');
    api.answers[`/api${of('diagnoses')}`] = () =>
      json(200, { list: list(), versions: [version()] });
    await press('إعادة المحاولة');
    expect(row('2026.1')).toBeDefined();
  });
});

describe('what a version holds', () => {
  it('is browsed by page', async () => {
    const api = await openLists();
    const otitis = item('H66.9', 'التهاب الأذن الوسطى', { nameEn: 'Otitis media', lateral: true });
    api.answers[`/api${FIRST}/items`] = (_body, url) =>
      url.searchParams.get('page') === '1'
        ? json(200, { items: [otitis], next: 2 })
        : json(200, { items: [item('J02.9', 'التهاب البلعوم')], next: null });
    expect(ClinicalListItems.safeParse({ items: [otitis], next: 2 }).success).toBe(true);
    await press('تصفّح النسخة 2026.1');
    const shown = () => one('[data-testid="browse"]').textContent;
    expect(shown()).toContain('قائمة التشخيصات العامة، النسخة 2026.1');
    expect(shown()).toContain('Otitis media');
    expect(shown()).toContain('بجانب (أيمن أو أيسر)');
    await press('المزيد');
    expect(shown()).toContain('التهاب البلعوم');
    expect(shown()).toContain('J02.9');
    expect(hasButton(document, 'المزيد')).toBe(false);
  });

  it('names a phrase’s section and a range’s vital', async () => {
    const api = listsApi();
    api.answers[`/api${of('phrases')}`] = () =>
      json(200, { list: list({ key: 'phrases' }), versions: [version({ codeSystem: null })] });
    api.answers[`/api${of('vital_ranges')}`] = () =>
      json(200, { list: list({ key: 'vital_ranges' }), versions: [version()] });
    api.answers[`/api${of('phrases')}/2026.1/items`] = () =>
      json(200, { items: [item('plan:rest', 'راحة وسوائل')], next: null });
    api.answers[`/api${of('vital_ranges')}/2026.1/items`] = () =>
      json(200, {
        items: [{ ...item('temperature:adult', ''), nameAr: null, low: '36.0', high: '37.4' }],
        next: null,
      });
    await openLists(api);
    await click(tab('عبارات شفاء'));
    await flush(60);
    await press('تصفّح النسخة 2026.1');
    expect(one('[data-testid="browse"]').textContent).toContain('الخطة');
    await press('إغلاق', one('[data-testid="browse"]'));
    await flush(400);
    await click(tab('مجالات العلامات'));
    await flush(60);
    await press('تصفّح النسخة 2026.1');
    const ranges = one('[data-testid="browse"]').textContent;
    expect(ranges).toContain('الحرارة، 18 سنة وأكثر');
    expect(ranges).toContain('36–37.4 °C');
  });

  it('is compared with the live one', async () => {
    const api = listsApi(list({ live: '2026.1' }), [REVIEWED, LIVE]);
    const added = Array.from({ length: 12 }, (_, n) =>
      item(`A0${String(n)}`, `تشخيص ${String(n)}`),
    );
    const diff = {
      from: '2026.1',
      to: '2026.2',
      added,
      renamed: [
        {
          code: 'J02.9',
          before: item('J02.9', 'التهاب حلق حاد'),
          after: item('J02.9', 'التهاب البلعوم الحاد'),
        },
        {
          code: 'H66.9',
          before: item('H66.9', 'التهاب الأذن الوسطى', { lateral: false }),
          after: item('H66.9', 'التهاب الأذن الوسطى', { lateral: true }),
        },
      ],
      regrouped: [],
      removed: [],
      counts: { added: 12, renamed: 2, regrouped: 0, removed: 0 },
    };
    expect(ClinicalListDiff.safeParse(diff).success).toBe(true);
    api.answers[`/api${NEXT}/diff`] = () => json(200, diff);
    await openLists(api);
    // The oldest has nothing before it.
    expect(hasButton(document, 'ما تغيّر في النسخة 2026.1')).toBe(false);
    await press('ما تغيّر في النسخة 2026.2');
    expect(api.requested).toContain(`/api${NEXT}/diff?from=2026.1`);
    const shown = one('[data-testid="diff"]').textContent;
    expect(shown).toContain('ما تغيّر بين 2026.1 و2026.2');
    expect(shown).toContain('التهاب البلعوم الحاد');
    expect(shown).toContain('كان التهاب حلق حاد');
    expect(shown).toContain('كان دون جانب');
    expect(shown).toContain('وعنصران آخران');
    expect(shown).not.toContain('أُزيل');
    await press('ما تغيّر في النسخة 2026.2');
    expect(document.querySelector('[data-testid="diff"]')).toBeNull();
  });
});

describe('the review', () => {
  const POST = `${FIRST}/review`;
  const typeDate = async (day: string, month: string, year: string) => {
    const parts = [...dialog().querySelectorAll<HTMLInputElement>('[role="group"] input')];
    for (const [i, value] of [day, month, year].entries())
      await typeInto(must(parts[i], `date part ${String(i)}`), value);
  };

  it('needs who and when, and is recorded once', async () => {
    const api = await openLists();
    await press('سجّل مراجعة النسخة 2026.1');
    await press('احفظ المراجعة', dialog());
    expect(dialog().textContent).toContain('اكتب اسم المراجِع.');
    expect(dialog().textContent).toContain('اختر تاريخ المراجعة.');
    expect(bodiesOf(api, POST)).toEqual([]);
    await typeInto(field(dialog(), 'المراجِع'), ` ${DIMA.name} `);
    await typeDate('01', '12', '2026');
    api.answers[`/api${POST}`] = () => json(200, version({ state: 'reviewed', review: REVIEW }));
    api.answers[`/api${of('diagnoses')}`] = () =>
      json(200, { list: list(), versions: [version({ state: 'reviewed', review: REVIEW })] });
    await press('احفظ المراجعة', dialog());
    const [body] = bodiesOf(api, POST);
    expect(ReviewClinicalListRequest.safeParse(body).success).toBe(true);
    expect(body).toEqual({ reviewerName: DIMA.name, reviewedOn: '2026-12-01' });
    expect(toasts()).toContain('سُجّلت مراجعة التشخيصات، النسخة 2026.1');
    expect(noDialog()).toBe(true);
    expect(hasButton(document, 'فعّل النسخة 2026.1 للعيادات')).toBe(true);
  });

  it('says that another admin recorded one', async () => {
    const api = await openLists();
    await press('سجّل مراجعة النسخة 2026.1');
    await typeInto(field(dialog(), 'المراجِع'), DIMA.name);
    await typeDate('01', '12', '2026');
    api.answers[`/api${POST}`] = () => errorAnswer(409, 'already_reviewed');
    await press('احفظ المراجعة', dialog());
    expect(toasts()).toContain('سُجّلت مراجعة هذه النسخة قبلك.');
    expect(noDialog()).toBe(true);
  });

  it('keeps what was typed when nothing answers', async () => {
    const api = await openLists();
    await press('سجّل مراجعة النسخة 2026.1');
    await typeInto(field(dialog(), 'المراجِع'), DIMA.name);
    await typeDate('01', '12', '2026');
    api.answers[`/api${POST}`] = () => errorAnswer(500, 'internal_error');
    await press('احفظ المراجعة', dialog());
    expect(dialog().textContent).toContain('لم يصل الرد من الخادم.');
    expect(field(dialog(), 'المراجِع').value).toBe(DIMA.name);
  });
});

describe('enabling and hiding', () => {
  it('enables a reviewed version with a reason', async () => {
    const reviewed = version({ state: 'reviewed', review: REVIEW });
    const api = await openLists(listsApi(list(), [reviewed]));
    await press('فعّل النسخة 2026.1 للعيادات');
    expect(dialog().textContent).toContain('تفعيل التشخيصات، النسخة 2026.1، في كل العيادات؟');
    expect(dialog().textContent).toContain(`راجعها ${DIMA.name} في 01/12/2026.`);
    await typeInto(reasonField(), ' قصير  ');
    await press('فعّلها', dialog());
    expect(dialog().textContent).toContain('السبب 10 أحرف على الأقل.');
    expect(bodiesOf(api, `${FIRST}/enable`)).toEqual([]);
    await typeInto(reasonField(), REASON);
    api.answers[`/api${FIRST}/enable`] = () => json(200, list({ live: '2026.1' }));
    api.answers[`/api${of('diagnoses')}`] = () =>
      json(200, { list: list({ live: '2026.1' }), versions: [LIVE] });
    await press('فعّلها', dialog());
    const [body] = bodiesOf(api, `${FIRST}/enable`);
    expect(ClinicalListReasonRequest.safeParse(body).success).toBe(true);
    expect(body).toEqual({ reason: REASON });
    expect(toasts()).toContain('فُعّلت التشخيصات، النسخة 2026.1');
    expect(state()).toContain('مفعّلة: 2026.1');
  });

  it('hides a list from every clinic with a reason', async () => {
    const api = await openLists(listsApi(list({ live: '2026.1' }), [LIVE]));
    await press('إخفاء القائمة');
    expect(dialog().textContent).toContain('يعود الأطباء إلى النص الحر والمفضلة.');
    // Its version has a review, so it can come back.
    expect(dialog().textContent).not.toContain('هذه النسخة بلا مراجعة مسجّلة');
    await typeInto(reasonField(), 'خطأ في أسماء عربية');
    api.answers[`/api${LISTS}/diagnoses/hide`] = () =>
      json(200, { ...list({ live: '2026.1', hidden: true }), alsoHidden: [] });
    await press('أخفِها', dialog());
    expect(bodiesOf(api, `${LISTS}/diagnoses/hide`)).toEqual([{ reason: 'خطأ في أسماء عربية' }]);
    expect(toasts()).toContain('أُخفيت التشخيصات في كل العيادات');
  });

  it('says that it was hidden already, and reads again', async () => {
    const api = await openLists(listsApi(list({ live: '2026.1' }), [LIVE]));
    await press('إخفاء القائمة');
    await typeInto(reasonField(), 'خطأ في أسماء عربية');
    api.answers[`/api${LISTS}/diagnoses/hide`] = () => errorAnswer(409, 'list_hidden');
    api.answers[`/api${of('diagnoses')}`] = () =>
      json(200, { list: list({ live: '2026.1', hidden: true }), versions: [LIVE] });
    await press('أخفِها', dialog());
    expect(toasts()).toContain('القائمة مخفية أصلًا.');
    expect(state()).toContain('القائمة مخفية في كل العيادات');
    expect(state()).toContain('فعّل نسخة مراجَعة لتعود.');
  });

  it('names the version live now, as another admin left it', async () => {
    const api = await openLists(listsApi(list(), [REVIEWED]));
    api.answers[`/api${of('diagnoses')}`] = () =>
      json(200, { list: list({ live: '2026.1' }), versions: [REVIEWED, LIVE] });
    await press('فعّل النسخة 2026.2 للعيادات');
    expect(dialog().textContent).toContain('المفعّلة الآن: 2026.1.');
  });

  describe('of the vital ranges', () => {
    const openRanges = async (shown: Partial<List>, versions: Version[]) => {
      const api = listsApi();
      api.answers[`/api${of('vital_ranges')}`] = () =>
        json(200, { list: list({ key: 'vital_ranges', live: '2026.1', ...shown }), versions });
      await openLists(api);
      await click(tab('مجالات العلامات'));
      await flush(60);
      return api;
    };

    it('says that hiding what nobody reviewed is not undone before a review', async () => {
      await openRanges({}, [version({ state: 'live' })]);
      await press('إخفاء القائمة');
      expect(dialog().textContent).toContain('هذه النسخة بلا مراجعة مسجّلة: لا تعود قبل');
    });

    it('says who takes a new version, and when', async () => {
      await openRanges({}, [REVIEWED, LIVE]);
      await press('فعّل النسخة 2026.2 للعيادات');
      expect(dialog().textContent).toContain('تُعرض على مالك كل عيادة ليعتمدها.');
      expect(dialog().textContent).not.toContain('تعود المجالات فورًا');
    });

    it('says that enabling a hidden one gives every clinic its ranges back at once', async () => {
      const api = await openRanges({ hidden: true }, [REVIEWED, LIVE]);
      await press('فعّل النسخة 2026.2 للعيادات');
      const said = dialog().textContent;
      expect(said).toContain('تعود المجالات فورًا إلى كل العيادات دون موافقة مالكيها');
      expect(said).toContain('والنسخة 2026.2 تنتظر موافقة مالك كل عيادة');
      await typeInto(reasonField(), REASON);
      api.answers[`/api${of('vital_ranges')}/2026.2/enable`] = () =>
        json(200, list({ key: 'vital_ranges', live: '2026.2' }));
      await press('فعّلها', dialog());
      expect(toasts()).toContain('عادت المجالات إلى كل العيادات.');
    });
  });
});
