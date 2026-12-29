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
import { callsTo, noteField, VISIT_ID, VISIT_PAGE } from './a07-visit-support.ts';
import {
  choice,
  FakeMouth,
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
  take,
  teethApi,
  teethPage,
  toothButton,
} from './b01-teeth-support.ts';
import { click, flush, type } from './render.tsx';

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

  it('goes back to what is there when a step on another tooth is taken back', async () => {
    const { server } = await open();
    await pressTooth(26);
    await take('معالجة لبّية');
    await pressTooth(36);
    await choice('علاج مخطط له');
    await pressIn(teethPage(), 'تراجع');
    // Tooth 26 is chosen again: what is recorded now is not a plan.
    await take('معالجة لبّية');
    await flush(50);
    expect(server.standing()).toContain('26 root_canal');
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
    // A permanent tooth: the patient is not told that a milk tooth is due.
    expect(hasButton(dialog(), 'سن لبني حان سقوطه')).toBe(false);
    await pressIn(dialog(), 'كسر لا يمكن ترميمه');
    await pressIn(dialog(), 'خطّط للقلع');
    expect(recordRow('قلع').textContent).toContain('السبب: كسر لا يمكن ترميمه');
    await flush(50);
    expect(server.mouth.records.at(-1)?.values.reason).toBe('unrestorable_fracture');
    // A plan is taken off in «…», not beside «تم اليوم».
    expect(hasButton(recordRow('قلع'), 'حذف قلع')).toBe(false);
    await pressIn(recordRow('قلع'), 'المزيد عن قلع');
    await pressIn(dialog(), 'احذفه من الخطة');
    expect(line()).toContain('حُذف');
    await flush(50);
    expect(server.standing().some((s) => s.startsWith('26 extracted'))).toBe(false);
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

  it('a planned bridge is one line of the plan, with all its teeth', async () => {
    await open(recorded().add('missing', 25));
    await choice('علاج مخطط له');
    await take('جسر');
    await pressTooth(24);
    await pressTooth(26);
    await pressIn(one('[data-testid="bridge-maker"]'), 'سجّل الجسر');
    await flush(50);
    await key({ key: 'Escape', code: 'Escape' });
    const plan = [...teethPage().querySelectorAll('li')].filter((li) =>
      li.textContent.includes('جسر'),
    );
    expect(plan).toHaveLength(1);
    for (const n of ['24', '25', '26']) expect(plan[0]?.textContent).toContain(n);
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
