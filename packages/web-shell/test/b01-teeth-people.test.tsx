// Slice B-01-05, the rest of «الأسنان» in the visit (spec B-01a criteria 2, 6, 14, 16–23): the words on
// a tooth, a child, a phone, who only reads, an assistant, and signing. The first half is
// b01-teeth-visit.test.tsx.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { closePage, dialog, hasButton, noDialog, one, openPage } from './a05d-support.ts';
import {
  callsTo,
  noteField,
  signedVisit,
  VISIT_API,
  VISIT_ID,
  VISIT_PAGE,
  visit,
} from './a07-visit-support.ts';
import {
  FAVOURITES_API,
  FakeMouth,
  HELPER,
  line,
  MOUTH_API,
  mark,
  offers,
  pick,
  pressIn,
  pressTooth,
  recorded,
  recordRow,
  TEETH_API,
  take,
  teethApi,
  teethPage,
  toothButton,
} from './b01-teeth-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
});

const tabs = () => [...document.querySelectorAll<HTMLElement>('[role="tab"]')];
const tabNamed = (name: string) =>
  must(
    tabs().find((t) => t.textContent === name),
    `tab ${name}`,
  );
async function open(server = recorded(), extra: Parameters<typeof teethApi>[1] = {}) {
  const api = teethApi(server, extra);
  await openPage(api, VISIT_PAGE);
  await flush(120);
  return { api, server };
}
/** The recorded words of the tooth card's lists. */
const recordsShown = () =>
  [...document.querySelectorAll('[data-testid="tooth-record"]')].map(
    (r) => r.querySelector('b')?.textContent,
  );

describe('words on a tooth', () => {
  it('a note is written over the one before it, and what is begun stays on its tooth', async () => {
    const { server } = await open();
    await pressTooth(46);
    expect(teethPage().textContent).toContain('حساس للبارد');
    await pressIn(teethPage(), 'عدّل الملاحظة');
    const area = () => one('textarea', teethPage()) as unknown as HTMLInputElement;
    await type(area(), 'حساس للبارد والحلو');
    await pressTooth(26);
    await pressTooth(46);
    expect(area().value).toBe('حساس للبارد والحلو');
    await pressIn(teethPage(), 'احفظ الملاحظة');
    expect(line()).toBe('ملاحظة على السن 46.');
    await flush(50);
    expect(server.mouth.notes.filter((n) => n.ended === null).map((n) => n.values.text)).toEqual([
      'حساس للبارد والحلو',
    ]);
  });

  it('a diagnosis is picked from the reviewed list, and taken off by the same press', async () => {
    const server = recorded();
    server.list = {
      version: '1',
      items: [{ code: 'pulp:normal', kind: 'pulp', nameAr: 'لب سليم', nameEn: 'Normal pulp' }],
    };
    await open(server);
    await pressTooth(46);
    await pressIn(teethPage(), 'التشخيص');
    expect(teethPage().textContent).not.toContain('قائمة التشخيصات لم يراجعها طبيب بعد');
    await pressIn(teethPage(), 'لب سليم');
    await flush(50);
    expect(server.mouth.diagnoses.at(-1)).toMatchObject({
      ended: null,
      values: { code: 'pulp:normal' },
    });
    await pressIn(teethPage(), 'لب سليم');
    await flush(50);
    expect(server.mouth.diagnoses.at(-1)?.ended).not.toBeNull();
  });

  it('a diagnosis is typed while the list is not reviewed', async () => {
    const server = recorded();
    await open(server);
    await pressTooth(46);
    await pressIn(teethPage(), 'التشخيص');
    expect(teethPage().textContent).toContain('قائمة التشخيصات لم يراجعها طبيب بعد');
    await type(
      one('input:not([type="radio"])', teethPage()) as HTMLInputElement,
      'التهاب لب غير ردود',
    );
    await pressIn(teethPage(), 'أضف');
    await flush(50);
    expect(server.mouth.diagnoses.at(-1)?.values).toMatchObject({
      text: 'التهاب لب غير ردود',
      code: null,
    });
  });

  it('a typed diagnosis keeps its kind with its words when another tooth is looked at', async () => {
    const { server } = await open();
    await pressTooth(46);
    await pressIn(teethPage(), 'التشخيص');
    const words = () => one('input:not([type="radio"])', teethPage()) as HTMLInputElement;
    await type(words(), 'التهاب لثة موضعي');
    await pressIn(teethPage(), 'اللثة');
    await pressTooth(26);
    await pressTooth(46);
    expect(words().value).toBe('التهاب لثة موضعي');
    await pressIn(teethPage(), 'أضف');
    await flush(50);
    expect(server.mouth.diagnoses.at(-1)?.values).toMatchObject({
      kind: 'gum',
      text: 'التهاب لثة موضعي',
    });
    // Nothing is left begun: words cleared by hand take their kind with them.
    await type(words(), 'لثة');
    await pressIn(teethPage(), 'اللثة');
    await type(words(), '');
    await type(words(), 'لب');
    await pressIn(teethPage(), 'أضف');
    await flush(50);
    expect(server.mouth.diagnoses.at(-1)?.values).toMatchObject({ kind: 'pulp', text: 'لب' });
  });

  it('what a signed visit recorded wrong is ended with why, and stays to be read', async () => {
    const { server } = await open();
    await pressTooth(46);
    expect(hasButton(recordRow('نخر'), 'حذف نخر')).toBe(false);
    await pressIn(recordRow('نخر'), 'المزيد عن نخر');
    expect(dialog().textContent).toContain('سُجّل في زيارة موقّعة (19/06/2024)');
    const why = one('input[maxlength="200"]', dialog()) as HTMLInputElement;
    await type(why, 'السن المقصود 47');
    await pressIn(dialog(), 'سُجّل خطأً');
    expect(line()).toBe('سُجّل خطأً: السن 46، نخر.');
    expect(one('[data-testid="ended-record"]').textContent).toContain('السن المقصود 47');
    await flush(50);
    expect(server.standing()).not.toContain('46 caries O');
  });
});

describe('a child', () => {
  it('has the children’s favourites on a milk tooth, and the adult’s on a permanent one', async () => {
    await open(new FakeMouth(8));
    await pressTooth(55);
    expect(tabs().map((t) => t.textContent)).toContain('مفضلتي للأطفال');
    expect(offers('بتر اللب')).toBe(true);
    expect(offers('زرعة')).toBe(false);
    await pressTooth(16);
    expect(tabs().map((t) => t.textContent)).toContain('مفضلتي');
    expect(offers('زرعة')).toBe(true);
  });

  it('changes a milk tooth for the one that came through', async () => {
    const { server } = await open(new FakeMouth(8));
    await pressTooth(55);
    await pressIn(teethPage(), 'بزغ الدائم 15 مكانه');
    expect(one('[data-slot="tooth-card"]').textContent).toContain('15');
    await flush(50);
    expect(server.mouth.teeth.milkTeeth).not.toContain(55);
  });
});

describe('the favourites', () => {
  it('are kept for the member as they are changed', async () => {
    const { api } = await open();
    await pressTooth(26);
    await pressIn(teethPage(), 'غيّر المفضلة');
    await take('زرعة');
    await pressIn(teethPage(), 'تم الاختيار');
    expect(offers('زرعة')).toBe(false);
    await flush(50);
    const put = must(api.bodies[FAVOURITES_API]?.at(-1), 'the favourites') as { adult: string[] };
    expect(put.adult).not.toContain('implant');
    expect(put.adult).toContain('caries');
  });
});

describe('on a phone', () => {
  it('has one line for who it is, and a press on a tooth opens it over the mouth', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await open();
    expect(line()).toBe('اضغط السن لتسجّل عليه.');
    expect(hasButton(teethPage(), 'عدة أسنان')).toBe(false);
    await pressTooth(46);
    const sheet = one('[data-testid="tooth-sheet"]');
    expect(sheet.textContent).toContain('معالجة لبّية');
    expect(line()).toBe('اختر الجهات، ثم ما فيها.');
    await pressIn(sheet, 'أغلق السن');
    expect(document.querySelector('[data-testid="tooth-sheet"]')).toBeNull();
  });
});

describe('who only reads', () => {
  it.each([
    ['read', 'تقرأ مخطط الأسنان ولا تعدّله'],
    ['off', 'مخطط الأسنان غير مفعّل في عيادتك الآن'],
  ] as const)('%s: says why, shows all of it, and offers nothing to write', async (teeth, why) => {
    const server = recorded();
    server.writing = null;
    await open(server, { teeth });
    expect(tabNamed('الملاحظة').getAttribute('aria-selected')).toBe('true');
    await click(tabNamed('الأسنان'));
    await flush(80);
    expect(document.body.textContent).toContain(why);
    expect(line()).toBe('للقراءة فقط: اضغط سنًا لترى ما سُجّل عليه.');
    await pressTooth(46);
    expect(recordsShown()).toEqual(expect.arrayContaining(['نخر', 'معالجة لبّية', 'تاج']));
    expect(document.querySelector('[data-slot="item-picker"]')).toBeNull();
    expect(hasButton(teethPage(), 'تم اليوم')).toBe(false);
  });

  it('a signed visit is read, and nothing of it changes', async () => {
    const server = recorded();
    server.isDraft = false;
    const api = teethApi(server);
    api.answers[VISIT_API] = () => json(200, signedVisit({ teeth: 'read' }));
    await openPage(api, VISIT_PAGE);
    await click(tabNamed('الأسنان'));
    await flush(80);
    expect(mark()).toContain('وُقّعت');
    expect(document.body.textContent).not.toContain('تقرأ مخطط الأسنان ولا تعدّله');
  });

  it('without the right to it, the rest of the visit works', async () => {
    const api = teethApi(recorded());
    api.answers[MOUTH_API] = () => errorAnswer(403, 'forbidden');
    await openPage(api, VISIT_PAGE);
    await flush(80);
    expect(document.body.textContent).toContain('لا يحق لك رؤية مخطط الأسنان');
    await click(tabNamed('الملاحظة'));
    expect(noteField('الخطة')).toBeTruthy();
  });

  it('a mouth that did not come is asked for again', async () => {
    const server = recorded();
    const api = teethApi(server);
    const answer = must(api.answers[MOUTH_API], 'the answer');
    api.answers[MOUTH_API] = () => errorAnswer(500, 'internal');
    await openPage(api, VISIT_PAGE);
    await flush(80);
    expect(document.body.textContent).toContain('تعذّر فتح مخطط الأسنان');
    api.answers[MOUTH_API] = answer;
    await pressIn(document, 'إعادة المحاولة');
    await flush(80);
    expect(toothButton(46)).toBeTruthy();
  });
});

describe('an assistant the owner allowed', () => {
  it('records under their own name, without the words that are the dentist’s', async () => {
    const server = recorded();
    server.writing = 'assistant';
    const api: FakeApi = teethApi(server, { own: false, allowed: [] });
    api.answers[TEETH_API] = (body) =>
      json(200, server.write(body as Parameters<FakeMouth['write']>[0], HELPER, 'assistant'));
    await openPage(api, VISIT_PAGE);
    await flush(120);
    expect(tabNamed('الأسنان').getAttribute('aria-selected')).toBe('true');
    await pressTooth(26);
    expect(hasButton(teethPage(), 'أضف ملاحظة')).toBe(false);
    expect(hasButton(teethPage(), 'التشخيص')).toBe(false);
    // The favourites are a dentist's own: not asked for, and not changed here.
    expect(callsTo(api, `GET ${FAVOURITES_API}`)).toBe(0);
    expect(hasButton(teethPage(), 'غيّر المفضلة')).toBe(false);
    await take('معالجة لبّية');
    await flush(50);
    expect(server.events.at(-1)?.byName).toBe(HELPER);
    // It stands above; under the picker there is only the way to the history (B-01-07), nothing empty.
    const card = one('section[aria-label="المسجّل على السن 26"]');
    expect([...card.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['تاريخ السن']);
    expect(card.querySelector('p')).toBeNull();
    expect(one('[data-testid="visit-bar"]').textContent).toContain('ما تسجّله يحمل اسمك');
    expect(hasButton(document, 'توقيع')).toBe(false);
  });
});

describe('signing', () => {
  it('a visit with teeth alone is signed, and the question says what is on them', async () => {
    const { api } = await open(recorded(), {
      sections: visit().sections.map((s) => ({ ...s, text: '' })),
    });
    api.answers[`${VISIT_API}/sign`] = () => json(200, signedVisit({ teeth: 'read' }));
    await pressTooth(26);
    await take('معالجة لبّية');
    await pressIn(document, 'توقيع');
    await flush(80);
    expect(dialog().textContent).toContain('على الأسنان في هذه الزيارة: سجلات: 1');
    // What the note does not say yet may stay out of it (B-01-07).
    await pressIn(dialog(), 'وقّع من دون إضافتها');
    await flush(80);
    expect(callsTo(api, `POST ${VISIT_API}/sign`)).toBe(1);
  });

  it('tells of what was recorded elsewhere since the page read the mouth', async () => {
    const { api, server } = await open();
    server.add('fracture', 37, {}, { visitId: VISIT_ID, by: HELPER });
    await pressIn(document, 'توقيع');
    await flush(80);
    expect(callsTo(api, `GET ${MOUTH_API}`)).toBe(2);
    expect(dialog().textContent).toContain('على الأسنان في هذه الزيارة: سجلات: 1');
    expect(dialog().textContent).toContain(HELPER);
  });

  it('reads a mouth that never came, or that nobody opened, before it asks', async () => {
    const server = recorded().add('fracture', 37, {}, { visitId: VISIT_ID, by: HELPER });
    const api = teethApi(server);
    const answer = must(api.answers[MOUTH_API], 'the answer');
    api.answers[MOUTH_API] = () => errorAnswer(500, 'internal');
    await openPage(api, VISIT_PAGE);
    await flush(80);
    await pressIn(document, 'توقيع');
    await flush(80);
    expect(noDialog()).toBe(true);
    api.answers[MOUTH_API] = answer;
    await pressIn(document, 'توقيع');
    await flush(80);
    expect(dialog().textContent).toContain(HELPER);
    await closePage();
    // The pack lapsed after the assistant recorded: the visit opens on its note.
    server.writing = null;
    const { api: lapsed } = await open(server, { teeth: 'off' });
    expect(callsTo(lapsed, `GET ${MOUTH_API}`)).toBe(0);
    await pressIn(document, 'توقيع');
    await flush(80);
    expect(dialog().textContent).toContain(HELPER);
  });

  it('reads no mouth for the visit of another specialty', async () => {
    const { api } = await open(recorded(), { teeth: 'read' });
    await pressIn(document, 'توقيع');
    await flush(80);
    expect(callsTo(api, `GET ${MOUTH_API}`)).toBe(0);
    expect(dialog().textContent).toContain('توقيع زيارة');
  });

  it('does not go on when the mouth did not come again', async () => {
    const { api } = await open();
    api.answers[MOUTH_API] = () => errorAnswer(500, 'internal');
    await pressIn(document, 'توقيع');
    await flush(80);
    expect(noDialog()).toBe(true);
    expect(document.querySelector('[data-testid="sign-problem"]')).not.toBeNull();
  });

  it('warns of words begun on a tooth, and of surfaces with nothing recorded', async () => {
    await open();
    await pressTooth(46);
    await pressIn(teethPage(), 'عدّل الملاحظة');
    await type(one('textarea', teethPage()) as unknown as HTMLInputElement, 'نص لم يُحفظ بعد');
    await pick('الإطباقي');
    await pressIn(document, 'توقيع');
    await flush(80);
    expect(dialog().textContent).toContain('نص لم يُحفظ على السن 46');
    expect(dialog().textContent).toContain('اخترت جهات على سن ولم تسجّل عليها شيئًا بعد.');
  });
});
