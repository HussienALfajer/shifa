// Slice A-07-12, «منتقي التشخيص» and «المشكلات النشطة» (drawing `A07DiagnosisPicker`; spec A-07
// criteria 11–13, 37, 39, 40): what stands before typing, the list's search, the side of what has
// one, free text, the list not live, duplicates, a row's changes, favourites, a problem resolved.
import {
  AddDiagnosisRequest,
  DiagnosisSearchRequest,
  DiagnosisSearchResult,
  DiagnosisStart,
  ResolveProblemRequest,
} from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
  toasts,
} from './a05d-support.ts';
import {
  ADD,
  ADD_API,
  diagnosis,
  EAR,
  FAVOURITES_API,
  FREE,
  found,
  ofList,
  ofText,
  PHARYNX,
  PROBLEM,
  SEARCH_API,
  START_API,
  start,
  writable,
} from './a07-diagnosis-support.ts';
import { a07Api, callsTo, choose, VISIT_API, VISIT_PAGE } from './a07-visit-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

const SEARCH_WAIT = 350;
const SIDES = ['يمين', 'يسار', 'الجهتان', 'دون جهة'];

afterEach(closePage);

async function openVisit(shown = writable(), answer = start()): Promise<FakeApi> {
  const api = a07Api('doctor', shown);
  api.answers[START_API] = () => json(200, answer);
  api.answers[SEARCH_API] = () => json(200, { items: [found(EAR), found(PHARYNX)] });
  api.answers[ADD_API] = () => json(200, diagnosis(ofList(EAR)));
  await openPage(api, VISIT_PAGE);
  return api;
}
async function openPicker(shown = writable(), answer = start()): Promise<FakeApi> {
  const api = await openVisit(shown, answer);
  await click(buttonNamed(document, 'أضف تشخيصًا'));
  await flush(80);
  return api;
}
const options = () => [...dialog().querySelectorAll<HTMLElement>('[role="option"]')];
const optionWith = (word: string) =>
  must(
    options().find((o) => o.textContent.includes(word)),
    `option ${word}`,
  );
const pick = async (word: string) => {
  await click(optionWith(word));
  await flush(40);
};
const search = async (words: string) => {
  await type(must(dialog().querySelector('input'), 'search'), words);
  await flush(SEARCH_WAIT);
};
const press = async (name: string) => {
  await click(buttonNamed(dialog(), name));
  await flush(80);
};
const radio = (word: string) =>
  must(
    [...dialog().querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
      r.textContent.includes(word),
    ),
    `radio ${word}`,
  );
const sent = (api: FakeApi) => bodiesOf(api, ADD) as Record<string, unknown>[];

describe('the answers parse with the contracts', () => {
  it('the start, live and hidden, and a search', () => {
    expect(DiagnosisStart.safeParse(start()).success).toBe(true);
    expect(DiagnosisStart.safeParse(start('hidden')).success).toBe(true);
    expect(DiagnosisSearchResult.safeParse({ items: [found(EAR)] }).success).toBe(true);
  });
});

describe('the picker', () => {
  it('starts with the chart’s problems, one’s favourites and recent ones', async () => {
    const api = await openPicker();
    const shown = dialog().textContent;
    expect(shown).toContain('قائمة شفاء العامة · الإصدار 2026.1 · راجعها د. هالة مراد');
    const order = ['المشكلات النشطة لهذا الملف', 'مفضلتي', 'آخر ما استعملت'].map((t) =>
      shown.indexOf(t),
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order[0]).toBeGreaterThan(-1);
    expect(optionWith('التهاب المعدة').textContent).toContain('مشكلة نشطة منذ 12/05/2026');
    expect(buttonNamed(dialog(), 'أضف إلى الزيارة').disabled).toBe(true);
    // The chart's problems are read once, for the card and the picker both.
    expect(api.calls.filter((c) => c.startsWith(`GET ${START_API}`))).toHaveLength(1);
  });

  it('searches the list as one types, once, and asks the side of what has one', async () => {
    const api = await openPicker();
    const field = must(dialog().querySelector('input'), 'search');
    await type(field, 'اذن');
    await type(field, 'الاذن');
    // Nothing of another search can be picked while this one runs.
    expect(options()).toHaveLength(0);
    await flush(SEARCH_WAIT);
    const asked = bodiesOf(api, '/clinical/diagnoses/search');
    expect(asked).toHaveLength(1);
    expect(DiagnosisSearchRequest.safeParse(asked[0]).success).toBe(true);
    expect(dialog().textContent).toContain('من القائمة · 2');
    await pick('التهاب الأذن');
    for (const side of SIDES) expect(radio(side)).toBeDefined();
    await click(radio('مبدئي'));
    await click(radio('يمين'));
    await press('أضف إلى الزيارة');
    const [body] = sent(api);
    expect(AddDiagnosisRequest.safeParse(body).success).toBe(true);
    expect(body).toMatchObject({
      kind: 'list',
      code: 'H66.9',
      listVersion: '2026.1',
      laterality: 'right',
      certainty: 'provisional',
    });
    expect(noDialog()).toBe(true);
    expect(toasts()).toContain('أُضيف «التهاب الأذن الوسطى الحاد»');
    expect(toasts()).toContain('مبدئي · يمين. يُضاف إلى المشكلات النشطة عند التوقيع.');
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(2);
  });

  it('asks no side of what has none', async () => {
    const api = await openPicker();
    await pick('التهاب البلعوم الحاد');
    expect(dialog().textContent).toContain('لا جهة لهذا التشخيص');
    expect(dialog().textContent).not.toContain('الجهتان');
    await press('أضف إلى الزيارة');
    expect(sent(api)[0]).toMatchObject({ code: 'J02.9', laterality: null, certainty: 'confirmed' });
  });

  it('adds what was typed as free text, first among the recent ones after', async () => {
    const api = await openPicker();
    api.answers[SEARCH_API] = () => json(200, { items: [] });
    await search('ألم في الكتف');
    expect(dialog().textContent).toContain('لا تشخيص بهذا الاسم في القائمة');
    await pick('أضف «ألم في الكتف» نصًا حرًا');
    await press('أضف إلى الزيارة');
    expect(sent(api)[0]).toMatchObject({ kind: 'free_text', text: 'ألم في الكتف' });
    await click(buttonNamed(document, 'أضف تشخيصًا'));
    await flush(80);
    const texts = options().map((o) => o.textContent);
    expect(texts.findIndex((t) => t.includes('ألم في الكتف'))).toBeLessThan(
      texts.findIndex((t) => t.includes(FREE)),
    );
  });

  it('works without the list: one’s own ones and free text, no search', async () => {
    const api = await openPicker(writable(), start('hidden'));
    expect(dialog().textContent).toContain('قائمة شفاء العامة لم تُفعَّل بعد');
    await search('عضلي');
    expect(options().map((o) => o.textContent)).toHaveLength(2);
    expect(optionWith(FREE)).toBeDefined();
    expect(api.calls).not.toContain(`POST ${SEARCH_API}`);
  });

  it('stops searching when the list was hidden meanwhile', async () => {
    const api = await openPicker();
    api.answers[SEARCH_API] = () => errorAnswer(409, 'list_hidden');
    await search('التهاب');
    expect(dialog().textContent).toContain('قائمة شفاء العامة لم تُفعَّل بعد');
    const asked = callsTo(api, `POST ${SEARCH_API}`);
    await search('التهاب المعدة');
    expect(callsTo(api, `POST ${SEARCH_API}`)).toBe(asked);
  });

  it('brings a problem’s side and how sure it is; two sides are two rows', async () => {
    const problem = (id: string, laterality: 'left' | 'right') => ({
      ...PROBLEM,
      id,
      diagnosis: { ...ofList(EAR), laterality, certainty: 'provisional' as const },
    });
    const problems = [problem(AID(764), 'right'), problem(AID(765), 'left')];
    const api = await openPicker(writable(), start('live', { problems, recent: [] }));
    expect(options().filter((o) => o.textContent.includes('التهاب الأذن'))).toHaveLength(2);
    await pick('يسار · مبدئي');
    await press('أضف إلى الزيارة');
    expect(sent(api)[0]).toMatchObject({
      code: 'H66.9',
      laterality: 'left',
      certainty: 'provisional',
    });
  });

  it('gives one in the visit as taken, and says why', async () => {
    await openPicker(writable([diagnosis(ofList(PHARYNX))]));
    const taken = optionWith('التهاب البلعوم الحاد');
    expect(taken.textContent).toContain('في الزيارة. غيّر التأكيد أو الجهة من سطره.');
    expect(taken.getAttribute('aria-disabled')).toBe('true');
  });

  it('says a duplicate the server found, and reads the visit', async () => {
    const api = await openPicker();
    api.answers[ADD_API] = () => errorAnswer(409, 'duplicate_diagnosis');
    await pick('التهاب البلعوم الحاد');
    await press('أضف إلى الزيارة');
    expect(one('[data-testid="diagnosis-problem"]').textContent).toContain(
      '«التهاب البلعوم الحاد» في هذه الزيارة',
    );
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(2);
  });

  it('sends the same addition again after a lost answer', async () => {
    const api = await openPicker();
    api.answers[ADD_API] = () => errorAnswer(503, 'unavailable');
    await pick('التهاب البلعوم الحاد');
    await press('أضف إلى الزيارة');
    expect(one('[data-testid="diagnosis-problem"]').textContent).toContain('لم يصل الرد');
    await press('أضف إلى الزيارة');
    expect(new Set(sent(api).map((b) => b['commandId'])).size).toBe(1);
    // Another certainty is another addition.
    await click(radio('مبدئي'));
    await press('أضف إلى الزيارة');
    expect(new Set(sent(api).map((b) => b['commandId'])).size).toBe(2);
  });
});

describe('a diagnosis of the visit', () => {
  const NAME = 'التهاب الأذن الوسطى الحاد';
  const ROW = `/clinical/visits/${VISIT_API.split('/').at(-1) ?? ''}/diagnoses/${AID(763)}`;

  it('changes how sure from its menu, with the version it was read at', async () => {
    const api = await openVisit(writable([diagnosis(ofList(EAR), { version: 3 })]));
    api.answers[`/api${ROW}`] = () => json(200, diagnosis(ofList(EAR), { version: 4 }));
    await choose(`خيارات ${NAME}`, 'اجعله مبدئيًا');
    await flush(60);
    expect(bodiesOf(api, ROW)).toEqual([{ expectVersion: 3, certainty: 'provisional' }]);
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(2);
  });

  it('is taken out of the visit', async () => {
    const api = await openVisit(writable([diagnosis(ofList(EAR))]));
    api.answers[`/api${ROW}`] = () => new Response(null, { status: 204 });
    await choose(`خيارات ${NAME}`, 'حذف من الزيارة');
    await flush(60);
    expect(api.calls.some((c) => c.startsWith(`DELETE /api${ROW}`))).toBe(true);
    expect(toasts()).toContain('حُذف «التهاب الأذن الوسطى الحاد» من الزيارة');
  });

  it('says that it changed on another device, and reads the visit', async () => {
    const api = await openVisit(writable([diagnosis(ofList(EAR))]));
    api.answers[`/api${ROW}`] = () => errorAnswer(409, 'stale');
    await choose(`خيارات ${NAME}`, 'انتهى في هذه الزيارة');
    await flush(60);
    expect(toasts()).toContain('تغيّرت الزيارة من جهاز آخر');
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(2);
  });

  it('goes among one’s favourites and comes off', async () => {
    const api = await openVisit(writable([diagnosis(ofText(FREE))]));
    const kept = { ...ofText(FREE), id: AID(764) };
    api.answers[FAVOURITES_API] = () => json(200, kept);
    api.answers[`${FAVOURITES_API}/${kept.id}`] = () => new Response(null, { status: 204 });
    await choose(`خيارات ${FREE}`, 'إلى مفضلتي');
    expect(bodiesOf(api, '/me/diagnosis-favourites')).toEqual([{ text: FREE }]);
    await choose(`خيارات ${FREE}`, 'أزله من مفضلتي');
    expect(api.calls).toContain(`DELETE ${FAVOURITES_API}/${kept.id}`);
    // One's own list is no part of the visit: it is not read again.
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(1);
  });

  it('has no menu for who does not write the visit, and reads no problems for them', async () => {
    const shown = { ...writable([diagnosis(ofList(EAR))]), own: false, allowed: [] };
    const api = await openVisit(shown);
    expect(hasButton(document, `خيارات ${NAME}`)).toBe(false);
    expect(hasButton(document, 'أضف تشخيصًا')).toBe(false);
    expect(document.querySelector('[data-testid="visit-problems"]')).toBeNull();
    expect(api.calls.some((c) => c.includes(START_API))).toBe(false);
  });
});

describe('«المشكلات النشطة»', () => {
  const RESOLVE = `/clinical/problems/${PROBLEM.id}/resolve`;

  it('resolves one with a date and a note', async () => {
    const api = await openVisit();
    api.answers[`/api${RESOLVE}`] = () => json(200, PROBLEM);
    expect(one('[data-testid="visit-problems"]').textContent).toContain('منذ 12/05/2026');
    await click(buttonNamed(document, 'حُلّت: التهاب المعدة'));
    await flush(60);
    const note = must([...dialog().querySelectorAll('input')].at(-1), 'note');
    await type(note, 'تحسّن بعد العلاج');
    await press('حُلّت');
    const [body] = bodiesOf(api, RESOLVE);
    expect(ResolveProblemRequest.safeParse(body).success).toBe(true);
    expect(body).toMatchObject({ expectVersion: 1, note: 'تحسّن بعد العلاج' });
    expect(one('[data-testid="visit-problems"]').textContent).toContain('لا مشكلات نشطة');
    expect(toasts()).toContain('حُلّت «التهاب المعدة»');
  });

  it('keeps the dialog when it was resolved elsewhere', async () => {
    const api = await openVisit();
    api.answers[`/api${RESOLVE}`] = () => errorAnswer(409, 'stale');
    await click(buttonNamed(document, 'حُلّت: التهاب المعدة'));
    await flush(60);
    api.answers[START_API] = () => json(200, start('live', { problems: [] }));
    await press('حُلّت');
    expect(dialog().textContent).toContain('حُلّت من جهاز آخر');
    // Read once more: what is resolved does not stay on the card.
    expect(one('[data-testid="visit-problems"]').textContent).toContain('لا مشكلات نشطة');
  });

  it('says when it did not load, and tries again', async () => {
    const api = a07Api('doctor', writable());
    api.answers[START_API] = () => errorAnswer(503, 'unavailable');
    await openPage(api, VISIT_PAGE);
    const card = one('[data-testid="visit-problems"]');
    expect(card.textContent).toContain('تعذّر تحميل المشكلات');
    api.answers[START_API] = () => json(200, start());
    await click(buttonNamed(card, 'إعادة المحاولة'));
    await flush(80);
    expect(one('[data-testid="visit-problems"]').textContent).toContain('التهاب المعدة');
  });
});
