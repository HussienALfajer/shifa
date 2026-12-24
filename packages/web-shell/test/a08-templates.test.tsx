// Slice A-08-07: «قوالبي وباقاتي» (`A08Templates`; spec A-08 criteria 17, 45): the five lists, a new
// template and bundle, one's own changed over its version, copies, the refusals and deletion.
import { afterEach, describe, expect, it } from 'vitest';
import { drugWords } from '../src/clinical/prescription/model.ts';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import { goOffline } from './a04s-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  one,
  openPage,
  toasts,
} from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { a07Session, callsTo } from './a07-visit-support.ts';
import { option, search } from './a08-prescription-page.ts';
import {
  IBUPROFEN,
  PARACETAMOL,
  SEARCH_API,
  SORE_THROAT,
  TEMPLATES_API,
} from './a08-prescription-support.ts';
import {
  BUNDLE_ID,
  BUNDLES_API,
  bundle,
  bundlesApi,
  PLATFORM,
  PLATFORM_API,
  SHARED,
  TEMPLATES_PAGE,
} from './a08-templates-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

let online: (() => Promise<void>) | undefined;
afterEach(async () => {
  await online?.();
  online = undefined;
  await closePage();
});

const page = () => one('[data-testid="templates"]');
const rows = () =>
  [...document.querySelectorAll('[data-testid="template-row"]')].map((r) => r.textContent);
const editing = () => document.querySelector('[data-testid="template-editor"]') !== null;
const open = async (api: FakeApi = bundlesApi()) => {
  await openPage(api, TEMPLATES_PAGE);
  await until(() => rows().length > 0, 'the templates');
  return api;
};
const tab = async (name: string) => {
  await click(
    must(
      [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((t) =>
        t.textContent.startsWith(name),
      ),
      `tab ${name}`,
    ),
  );
  await flush(40);
};
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(80);
};
const chip = async (name: string) => {
  await click(
    must(
      [...page().querySelectorAll('button')].find((b) => b.textContent === name),
      `chip ${name}`,
    ),
  );
};
const answerWrites = (api: FakeApi, path: string, answer: () => Response | Promise<Response>) => {
  const read = must(api.answers[path]);
  api.answers[path] = (body, url) => (body === undefined ? read(body, url) : answer());
};

describe('the lists', () => {
  it('shows one’s templates, bundles and favourites, the colleagues’ and Shifa’s', async () => {
    await open();
    expect(document.querySelector('h1')?.textContent).toBe('قوالبي وباقاتي');
    expect(rows()[0]).toContain(SORE_THROAT.name);
    expect(rows()[0]).toContain('استُعمل 3 مرات');
    await tab('باقات الخطة');
    expect(rows()[0]).toContain('تشخيص · دواءان · نصائح · متابعة بعد أسبوع');
    expect(rows()[0]).toContain('لي وحدي');
    await tab('مشتركة من الزملاء');
    expect(rows()[0]).toContain(SHARED.owner.name);
    expect(hasButton(page(), `عدّل «${SHARED.name}»`)).toBe(false);
    await tab('قوالب شفاء');
    expect(rows()[0]).toContain('2026.1');
    await tab('المفضلة');
    expect(rows()).toHaveLength(2);
    expect(rows()[1]).toContain('لا جرعة معتادة');
  });

  it('says that Shifa’s wait for their review, and that a template holds a withdrawn drug', async () => {
    const api = bundlesApi();
    api.answers[PLATFORM_API] = () =>
      json(200, { items: [], listState: { state: 'hidden', version: null } });
    const gone = {
      ...SORE_THROAT,
      lines: SORE_THROAT.lines.map((l) => ({
        ...l,
        drug: l.drug && { ...l.drug, state: 'withdrawn' },
      })),
    };
    api.answers[TEMPLATES_API] = () => json(200, { items: [gone], limit: 100 });
    await open(api);
    expect(page().textContent).toContain('قالب واحد يحتاج مراجعتك');
    expect(hasButton(page(), `راجع «${SORE_THROAT.name}»`)).toBe(true);
    await tab('قوالب شفاء');
    expect(page().textContent).toContain('قوالب شفاء غير متاحة بعد');
  });

  it('keeps no more than the limit', async () => {
    const api = bundlesApi();
    api.answers[TEMPLATES_API] = () => json(200, { items: [SORE_THROAT], limit: 1 });
    await open(api);
    expect(page().textContent).toContain('لديك قالب واحد، وهو الحد');
    expect(buttonNamed(page(), 'قالب جديد').disabled).toBe(true);
  });

  it('is a doctor’s: an assistant is told so and nothing is read', async () => {
    const api = bundlesApi();
    api.session = a07Session('assistant');
    await openPage(api, TEMPLATES_PAGE);
    expect(document.body.textContent).toContain('للأطباء فقط');
    expect(callsTo(api, `GET ${TEMPLATES_API}`)).toBe(0);
  });

  it('offers no change offline', async () => {
    await open();
    online = await goOffline();
    await flush(40);
    expect(page().textContent).toContain('هذه الصفحة تحتاج اتصالًا');
    expect(buttonNamed(page(), 'قالب جديد').disabled).toBe(true);
  });

  it('takes a favourite away', async () => {
    const api = await open();
    api.answers[`/api/me/favourite-drugs/platform/${IBUPROFEN.id}`] = () =>
      Promise.resolve(new Response(null, { status: 204 }));
    await tab('المفضلة');
    await press(`أزل ${drugWords(IBUPROFEN)} من المفضلة`);
    expect(rows()).toHaveLength(1);
    expect(callsTo(api, `DELETE /api/me/favourite-drugs/platform/${IBUPROFEN.id}`)).toBe(1);
  });
});

describe('writing one', () => {
  it('a new template: its drug from the search, its name asked for, one command', async () => {
    const api = bundlesApi();
    api.answers[SEARCH_API] = () =>
      json(200, {
        items: [
          {
            drug: PARACETAMOL,
            favourite: true,
            safety: { state: 'unchecked', cause: 'no_group' },
          },
        ],
        listState: { state: 'live', version: '2026.1' },
      });
    await open(api);
    await press('قالب جديد');
    await press('احفظ');
    expect(page().textContent).toContain('أضف دواءً واحدًا على الأقل.');
    await search('para');
    // No patient: nothing of a prescription is sent with the words.
    expect(bodiesOf(api, '/clinical/drugs/search')).toEqual([{ query: 'para' }]);
    await click(option('Paracetamol'));
    await flush(60);
    await press('احفظ');
    expect(page().textContent).toContain('اكتب اسمًا قبل الحفظ.');
    await type(field(page(), 'الاسم'), 'حرارة');
    answerWrites(api, TEMPLATES_API, () => Promise.reject(new Error('cut')));
    await press('احفظ');
    expect(page().textContent).toContain('لم يُحفظ. أعد المحاولة.');
    answerWrites(api, TEMPLATES_API, () => json(200, SORE_THROAT));
    await press('احفظ');
    expect(toasts()).toContain('حُفظ «حرارة»');
    expect(editing()).toBe(false);
    const sent = bodiesOf(api, '/me/prescription-templates') as {
      commandId: string;
      name: string;
      lines: { drug: { id: string } }[];
    }[];
    expect(sent).toHaveLength(2);
    expect(sent[0]?.commandId).toBe(sent[1]?.commandId);
    expect(sent[1]?.lines.map((l) => l.drug.id)).toEqual([PARACETAMOL.id]);
  });

  it('a bundle of advice and a follow-up, shared; the name is taken', async () => {
    const api = await open();
    await tab('باقات الخطة');
    await press('باقة جديدة');
    await type(field(page(), 'الاسم'), 'متابعة ضغط');
    await type(field(page(), 'نصائح تُضاف إلى الخطة'), 'قلّل الملح.');
    await chip('شهر');
    await click(
      must([...page().querySelectorAll<HTMLElement>('[role="checkbox"]')].at(-1), 'share'),
    );
    answerWrites(api, BUNDLES_API, () => errorAnswer(409, 'name_taken'));
    await press('احفظ');
    expect(page().textContent).toContain('لديك باقة بهذا الاسم');
    expect(editing()).toBe(true);
    await type(field(page(), 'الاسم'), 'متابعة ضغط ٢');
    answerWrites(api, BUNDLES_API, () => json(200, bundle()));
    await press('احفظ');
    expect(bodiesOf(api, '/clinical/bundles').at(-1)).toMatchObject({
      name: 'متابعة ضغط ٢',
      shared: true,
      parts: { diagnoses: [], lines: [], advice: 'قلّل الملح.', followUp: '1m' },
    });
    expect(editing()).toBe(false);
  });

  it('one’s own goes over the version read; changed elsewhere, it is asked again', async () => {
    const api = await open();
    await tab('باقات الخطة');
    await press(`عدّل «${bundle().name}»`);
    await chip('أسبوعين');
    const path = `${BUNDLES_API}/${BUNDLE_ID}`;
    api.answers[path] = () => errorAnswer(409, 'stale');
    const list = must(api.answers[BUNDLES_API]);
    api.answers[BUNDLES_API] = (body, url) =>
      url.searchParams.get('scope') === 'mine'
        ? json(200, { items: [bundle({ version: 5 })], limit: 100 })
        : list(body, url);
    await press('احفظ');
    expect(one('[data-testid="template-stale"]').textContent).toContain('ما كتبته باقٍ هنا');
    api.answers[path] = () => json(200, bundle({ version: 6 }));
    await press('احفظ نسختي');
    const sent = bodiesOf(api, `/clinical/bundles/${BUNDLE_ID}`) as { expectVersion: number }[];
    expect(sent.map((s) => s.expectVersion)).toEqual([2, 5]);
    expect(editing()).toBe(false);
  });

  it('a copy of a colleague’s, and of Shifa’s, is a new one of one’s own', async () => {
    const api = await open();
    await tab('مشتركة من الزملاء');
    await press(`انسخ «${SHARED.name}» إلى باقاتي`);
    expect(field(page(), 'الاسم').value).toBe(`نسخة من ${SHARED.name}`);
    await press('احفظ');
    expect(bodiesOf(api, '/clinical/bundles').at(-1)).toMatchObject({ shared: false });
    // It is among one's own now.
    expect(hasButton(page(), 'باقة جديدة')).toBe(true);
    await tab('قوالب شفاء');
    answerWrites(api, TEMPLATES_API, () => json(200, { ...SORE_THROAT, id: AID(849) }));
    await press(`انسخ «${PLATFORM.nameAr}» إلى قوالبي`);
    await press('احفظ');
    expect(bodiesOf(api, '/me/prescription-templates').at(-1)).toMatchObject({
      name: `نسخة من ${PLATFORM.nameAr}`,
    });
  });

  it('asks before the page is left with what was not saved', async () => {
    await open();
    await press('قالب جديد');
    await type(field(page(), 'الاسم'), 'حرارة');
    await click(must(document.querySelector('nav a[href="/account"], a[href="/account"]')));
    await flush(80);
    expect(document.body.textContent).toContain('مغادرة الصفحة دون حفظ؟');
    expect(editing()).toBe(true);
  });
});

describe('deleting one', () => {
  it('asks, names what stays, and sends the version', async () => {
    const api = await open(bundlesApi());
    await press(`احذف «${SORE_THROAT.name}»`);
    expect(dialog().textContent).toContain('الوصفات التي كُتبت منه لا تتغيّر');
    const path = `${TEMPLATES_API}/${SORE_THROAT.id}`;
    api.answers[path] = () => errorAnswer(503, 'unavailable');
    await press('احذف', dialog());
    expect(dialog().textContent).toContain('لم يُحذف شيء');
    api.answers[path] = () => Promise.resolve(new Response(null, { status: 204 }));
    await press('احذف', dialog());
    expect(toasts()).toContain(`حُذف «${SORE_THROAT.name}»`);
    expect(api.requested).toContain(`${path}?expectVersion=1`);
  });
});
