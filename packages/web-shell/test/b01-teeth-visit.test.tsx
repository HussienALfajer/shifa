// Slice B-01-05, «الأسنان» in the visit (spec B-01a criteria 1, 2, 4, 6–18, 22, 23; the approved
// drawings in design/screens/dental-chart): each of these is what a person presses and what they
// read after it. The rules themselves are tested in packages/dental-chart and the drawing of the
// mouth in packages/mouth.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
} from './a05d-support.ts';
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
  choice,
  FAVOURITES_API,
  FakeMouth,
  HELPER,
  line,
  MOUTH_API,
  mark,
  nextId,
  offers,
  pick,
  pressIn,
  pressTooth,
  recorded,
  recordRow,
  sentTeeth,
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
const key = async (init: KeyboardEventInit) => {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
  await flush(30);
};
/** The recorded words of the tooth card's lists. */
const recordsShown = () =>
  [...document.querySelectorAll('[data-testid="tooth-record"]')].map(
    (r) => r.querySelector('b')?.textContent,
  );

describe('the tab', () => {
  it('opens first for the dentist, and the note stays beside it as it was', async () => {
    const { api } = await open();
    expect(tabNamed('الأسنان').getAttribute('aria-selected')).toBe('true');
    expect(line()).toBe('اضغط السن، ثم جهاته، ثم ما فيه.');
    await pressTooth(46);
    await click(tabNamed('الملاحظة'));
    await type(noteField('الخطة') as unknown as HTMLInputElement, 'حشو بعد أسبوع');
    await click(tabNamed('الأسنان'));
    // The chosen tooth and the words are both still there.
    expect(one('[data-slot="tooth-card"]').textContent).toContain('46');
    await click(tabNamed('الملاحظة'));
    expect(noteField('الخطة').value).toBe('حشو بعد أسبوع');
    // One opening is one audited read.
    expect(callsTo(api, `GET ${MOUTH_API}`)).toBe(1);
    expect(api.requested).toContain(`${MOUTH_API}?visitId=${VISIT_ID}`);
  });

  it('is not there in a clinic without a dental chart', async () => {
    const { api } = await open(new FakeMouth(), { teeth: null });
    expect(tabs().some((t) => t.textContent === 'الأسنان')).toBe(false);
    expect(callsTo(api, `GET ${MOUTH_API}`)).toBe(0);
  });
});

describe('a tooth, its surfaces, and what is there', () => {
  it('records at once, says it, and takes it back', async () => {
    const { api, server } = await open();
    await pressTooth(26);
    await pick('الإطباقي', 'الإنسي');
    await take('نخر');
    expect(line()).toBe('سُجّل: السن 26، نخر، الإطباقي، الإنسي.');
    expect(recordsShown()).toEqual(['نخر']);
    expect(toothButton(26).getAttribute('aria-label')).toContain('نخر على');
    expect(sentTeeth(api)[0]).toMatchObject({ kind: 'add', item: 'caries', surfaces: ['O', 'M'] });
    expect(mark()).toContain('محفوظ');
    await pressIn(teethPage(), 'تراجع');
    expect(line()).toBe('أُلغي ما يلي: السن 26، نخر، الإطباقي، الإنسي.');
    expect(recordsShown()).toEqual([]);
    await flush(50);
    expect(server.standing()).toEqual(recorded().standing());
  });

  it('takes the item first and asks for the tooth, then for its surfaces', async () => {
    const { server } = await open();
    await take('نخر');
    expect(line()).toBe('نخر: اضغط السن الآن.');
    await pressTooth(26);
    expect(line()).toBe('نخر: اختر جهة أو أكثر من السن 26.');
    await pick('الإطباقي');
    await pressIn(teethPage(), 'سجّل نخر');
    await flush(50);
    expect(server.standing()).toContain('26 caries O');
  });

  it('asks one more word after the record, and never before it', async () => {
    const { server } = await open();
    await pressTooth(26);
    await pick('الإطباقي');
    await take('حشوة');
    await pressIn(recordRow('حشوة'), 'من قبل خارج العيادة');
    expect(recordRow('حشوة').textContent).toContain('موجود، عُمل خارج عيادتنا');
    await pressIn(recordRow('حشوة'), 'أملغم');
    expect(recordRow('حشوة').textContent).toContain('المادة: أملغم');
    await flush(50);
    expect(server.mouth.records.at(-1)?.values).toMatchObject({
      status: 'elsewhere',
      detail: 'amalgam',
    });
  });

  it('starts every tooth from what is in the mouth, and says what was left behind', async () => {
    await open();
    await pressTooth(26);
    await choice('علاج مخطط له');
    expect(offers('نخر')).toBe(false);
    await pick('الإطباقي');
    await pressTooth(27);
    expect(line()).toBe('لم يُسجَّل شيء على جهات السن 26 التي كانت مختارة.');
    expect(offers('نخر')).toBe(true);
  });

  it('refuses what cannot be, with why', async () => {
    const { api } = await open();
    await pressTooth(18);
    await take('تاج');
    expect(line()).toContain('لم يُسجَّل شيء.');
    expect(line()).toContain('السن 18 غير موجود');
    expect(sentTeeth(api)).toEqual([]);
  });

  it('answers to the keys: a number, a favourite, undo, and Escape', async () => {
    await open();
    await key({ key: '2', code: 'Digit2' });
    expect(line()).toContain('2_');
    await key({ key: '٦', code: 'Digit6' });
    expect(one('[data-slot="tooth-card"]').textContent).toContain('26');
    await key({ key: '#', code: 'Digit3', shiftKey: true });
    expect(line()).toBe('سُجّل: السن 26، معالجة لبّية.');
    await key({ key: 'z', code: 'KeyZ', ctrlKey: true });
    expect(line()).toBe('أُلغي ما يلي: السن 26، معالجة لبّية.');
    await key({ key: '5', code: 'Digit5' });
    await key({ key: '1', code: 'Digit1' });
    expect(line()).toBe('لا سن برقم 51 في هذا الفم.');
    await take('نخر');
    await key({ key: 'Escape', code: 'Escape' });
    expect(line()).toBe('اضغط السن، ثم جهاته، ثم ما فيه.');
  });
});

describe('what a record ends', () => {
  it('is asked about first, and nothing is recorded before the yes', async () => {
    const { api, server } = await open();
    await pressTooth(46);
    await take('مقلوع');
    expect(dialog().textContent).toContain('مقلوع: السن 46');
    expect(dialog().textContent).toContain('ينتهي بذلك:');
    expect(dialog().textContent).toContain('معالجة لبّية');
    await pressIn(dialog(), 'إلغاء');
    expect(sentTeeth(api)).toEqual([]);
    await take('مقلوع');
    await pressIn(dialog(), 'سجّل السن مقلوعًا');
    expect(line()).toContain('سُجّل: السن 46، مقلوع.');
    expect(line()).toContain('وانتهى بذلك:');
    await flush(50);
    expect(server.standing().filter((s) => s.startsWith('46'))).toEqual(['46 extracted']);
  });

  it('caries under its filling ends without a question', async () => {
    await open();
    await pressTooth(46);
    await pick('الإطباقي');
    await take('حشوة');
    expect(noDialog()).toBe(true);
    expect(line()).toBe('سُجّل: السن 46، حشوة، الإطباقي. وانتهى بذلك: نخر.');
  });

  it('an extraction is planned with its reason, and warns of an anticoagulant', async () => {
    const alert = {
      kind: 'anticoagulant' as const,
      severity: 'critical' as const,
      label: 'وارفارين',
      detail: null,
      source: 'clinic' as const,
      historyItemId: nextId(),
    };
    const { server } = await open(recorded(), { alerts: [alert] });
    await pressTooth(26);
    await choice('علاج مخطط له');
    await take('قلع');
    expect(dialog().textContent).toContain('قلع: السن 26');
    expect(dialog().textContent).toContain('المريض يأخذ وارفارين');
    expect(dialog().textContent).toContain('مضاد تخثر: قد يطول النزف بعد القلع.');
    expect(buttonNamed(dialog(), 'خطّط للقلع').disabled).toBe(true);
    await pressIn(dialog(), 'كسر لا يمكن ترميمه');
    await pressIn(dialog(), 'خطّط للقلع');
    expect(recordRow('قلع').textContent).toContain('السبب: كسر لا يمكن ترميمه');
    await flush(50);
    expect(server.mouth.records.at(-1)?.values.reason).toBe('unrestorable_fracture');
  });
});

describe('the plan', () => {
  it('«تم اليوم» turns it into what was done here, in one press', async () => {
    const { server } = await open();
    await pressTooth(46);
    await pressIn(recordRow('معالجة لبّية'), 'تم اليوم');
    expect(line()).toBe('تم اليوم: السن 46، معالجة لبّية. أضف الخدمة إلى الفاتورة من «الملاحظة».');
    await flush(50);
    const done = must(
      server.mouth.records.find((r) => r.values.item === 'root_canal'),
      'the canal',
    );
    expect(done.values).toMatchObject({ status: 'done_here', doneOn: '2026-12-03' });
  });

  it('is sent to another dentist, and then done there', async () => {
    const { server } = await open();
    await pressTooth(46);
    await click(buttonNamed(recordRow('معالجة لبّية'), 'المزيد عن معالجة لبّية'));
    await flush(40);
    await pressIn(dialog(), 'محوّل إلى طبيب آخر');
    expect(recordRow('معالجة لبّية').textContent).toContain('محوّل إلى طبيب آخر');
    await pressIn(recordRow('معالجة لبّية'), 'تم عنده');
    await flush(50);
    expect(server.standing()).toContain('46 root_canal elsewhere');
  });

  it('stands on the card of the whole mouth, where a press opens its tooth', async () => {
    await open();
    const whole = one('[data-testid="whole-mouth"]');
    expect(whole.textContent).toContain('الخطة: 2');
    await click(must(whole.querySelector('li button'), 'a plan'));
    expect(one('[data-slot="tooth-card"]').textContent).toContain('46');
  });
});

describe('several teeth', () => {
  it('get one record each in one step, and one press takes them all back', async () => {
    const { api, server } = await open();
    await pressIn(teethPage(), 'عدة أسنان');
    for (const n of [31, 41, 42]) await pressTooth(n);
    expect(teethPage().textContent).toContain('الأسنان: 31، 41، 42');
    await take('نخر');
    expect(line()).toBe('للنخر والحشوة اختر سنًا واحدًا ثم جهاته.');
    await click(tabNamed('أطفال ووقاية'));
    await take('فلورايد');
    expect(line()).toBe('سُجّل: الأسنان 31، 41، 42، فلورايد.');
    expect(sentTeeth(api)).toHaveLength(1);
    await pressIn(teethPage(), 'تراجع');
    await flush(50);
    expect(server.standing()).toEqual(recorded().standing());
  });
});

describe('a bridge and what is of an arch', () => {
  it('two presses choose the bridge, and its holders are proposed', async () => {
    const server = recorded().add('missing', 25);
    await open(server);
    await take('جسر');
    expect(line()).toContain('جسر: اضغط أول سن فيه، ثم آخر سن.');
    await pressTooth(24);
    expect(line()).toBe('اضغط الآن آخر سن في الجسر.');
    await pressTooth(26);
    const maker = one('[data-testid="bridge-maker"]');
    expect(maker.textContent).toContain('جسر موجود');
    await pressIn(maker, 'سجّل الجسر');
    expect(line()).toContain('سُجّل الجسر');
    await flush(50);
    expect(server.standing()).toEqual(
      expect.arrayContaining(['24 bridge', '25 bridge', '26 bridge']),
    );
  });

  it('a denture and scaling are recorded where they are', async () => {
    const { server } = await open();
    await pressIn(teethPage(), 'جهاز جزئي متحرك');
    await pressIn(teethPage(), 'الفك العلوي');
    expect(line()).toBe('سُجّل: جهاز جزئي متحرك، الفك العلوي (موجود).');
    await pressIn(teethPage(), 'إزالة القلح والتلميع');
    await pressIn(teethPage(), 'الفم كله');
    await flush(50);
    expect(server.standing()).toEqual(
      expect.arrayContaining(['upper denture', 'mouth scaling done_here']),
    );
  });
});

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

  it('a diagnosis is typed while the list is not reviewed, and picked once it is', async () => {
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
    await take('معالجة لبّية');
    await flush(50);
    expect(server.events.at(-1)?.byName).toBe(HELPER);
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
    await pressIn(dialog(), 'وقّع الزيارة');
    await flush(80);
    expect(callsTo(api, `POST ${VISIT_API}/sign`)).toBe(1);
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
