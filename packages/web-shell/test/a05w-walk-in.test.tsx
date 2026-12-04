// Slice A-05-14: «مراجع بدون موعد» as the owner approved `A05WalkIn` on 2026-12-01 (spec A-05
// criteria 5, 6, 13, 38; SCH-16; improvement 13): the drawer over «الدور اليوم», opened from the
// board and from a card's menu; the patient found by the last phone digits or registered quickly
// (a similar chart offered first); the doctors in a shift now with their place, the others
// disabled with the reason; over capacity warned without blocking; saved with its number and
// ticket; the shift that ended before saving (409 `no_shift_now`). Every state of the drawing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import {
  bodiesOf,
  buttonNamed,
  choose,
  closeBoard,
  hasButton,
  openBoard,
  radioWith,
} from './a05-board-bench.tsx';
import {
  BRANCH,
  candidate,
  DIMA,
  FOLLOW_UP,
  LINA,
  NEW_NAME,
  NEW_PHONE,
  OPTIONS,
  OTHER_WALKER_NAME,
  options,
  overOptions,
  PLACE_AFTER,
  SAMER,
  SIMILAR_PHONE,
  WALK_INS,
  WALKER_FILE,
  WALKER_ID,
  WALKER_NAME,
  walkInApi,
  walkInDoctor,
} from './a05w-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer } from './support.ts';

let printed = 0;

beforeEach(() => {
  printed = 0;
  vi.stubGlobal(
    'print',
    vi.fn(() => {
      printed += 1;
    }),
  );
});

afterEach(async () => {
  await closeBoard();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const drawer = () =>
  must(document.querySelector<HTMLElement>('[data-testid="queue-walk-in"]'), 'walk-in drawer');
const drawerText = () => drawer().textContent;

async function openWalkIn(bench = walkInApi()): Promise<HTMLElement> {
  const root = await openBoard(bench);
  await click(buttonNamed(root, 'مراجع بدون موعد'));
  await flush(120);
  return drawer();
}

async function searchAndChoose(root: HTMLElement): Promise<void> {
  await type(field(root, 'ابحث عن المريض'), '8512');
  await flush(400);
  const results = must(root.querySelector('[aria-label="نتائج البحث"]'), 'results');
  await click(buttonNamed(results, 'اختيار'));
  await flush(60);
}

const footButton = (name: string) => buttonNamed(drawer(), name);

describe('opening', () => {
  it('opens from the board, reads the doctors in a shift now and asks for the patient first', async () => {
    const bench = walkInApi();
    const root = await openWalkIn(bench);
    expect(root.textContent).toContain('مراجع بدون موعد');
    expect(bench.api.requested).toContain(`${OPTIONS}?branchId=${BRANCH}`);
    // Each doctor of the day with its place; the ones without a shift now disabled with why.
    const samer = radioWith(root, SAMER.name);
    expect(samer.closest('label')?.textContent).toContain('قبله 4');
    expect(samer.closest('label')?.textContent).toContain('~11:45');
    expect(samer.closest('label')?.textContent).toContain('متأخر 15 د');
    const dima = radioWith(root, DIMA.name);
    expect(dima.closest('label')?.textContent).toContain('تبدأ الفترة 11:00');
    expect(
      dima.hasAttribute('data-disabled') || dima.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
    const lina = radioWith(root, LINA.name);
    expect(lina.closest('label')?.textContent).toContain('انتهت الفترة');
    // The only doctor in a shift now is chosen; the patient comes first.
    expect(samer.getAttribute('aria-checked')).toBe('true');
    expect(drawerText()).toContain('اختر المريض أولًا');
    expect(footButton('إضافة وطباعة التذكرة').disabled).toBe(true);
    expect(footButton('إضافة دون طباعة').disabled).toBe(true);
  });

  it('opens from a card’s menu with that doctor chosen, and says where the walk-in goes (I13)', async () => {
    const bench = walkInApi();
    bench.options.answer = () =>
      new Response(
        JSON.stringify(
          options({
            doctors: [
              walkInDoctor(),
              walkInDoctor({ memberId: DIMA.memberId, name: DIMA.name, ahead: 1 }),
            ],
          }),
        ),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    const root = await openBoard(bench);
    await choose(root, `إجراءات دور ${DIMA.name}`, 'مراجع بدون موعد');
    await flush(120);
    expect(radioWith(drawer(), DIMA.name).getAttribute('aria-checked')).toBe('true');
    await click(radioWith(drawer(), SAMER.name));
    await flush(30);
    const text = drawerText();
    expect(text).toContain(`يدخل بعد ${PLACE_AFTER.join(' و')}`);
    expect(text).toContain('مراجع بعد كل 2 محجوزين');
    expect(text).toContain('الرقم 17');
  });
});

describe('the patient', () => {
  it('finds a chart by the last phone digits, with its no-shows, and adds it with the ticket', async () => {
    const bench = walkInApi();
    const root = await openWalkIn(bench);
    await searchAndChoose(root);
    expect(bodiesOf(bench.api, '/patients/search').at(-1)).toMatchObject({ term: '8512' });
    const text = drawerText();
    expect(text).toContain(WALKER_NAME);
    expect(text).toContain(`ملف ${String(WALKER_FILE)}`);
    expect(text).toContain('لم يحضر مرتين');
    expect(text).not.toContain(OTHER_WALKER_NAME);
    // The visit type of the doctor (A-04's types this doctor offers).
    expect(text).toContain(FOLLOW_UP.name);

    await click(footButton('إضافة وطباعة التذكرة'));
    await flush(120);
    const sent = bodiesOf(bench.api, '/queue/walk-ins');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      branchId: BRANCH,
      doctorMemberId: SAMER.memberId,
      typeId: FOLLOW_UP.id,
      patientId: WALKER_ID,
    });
    expect(sent[0]).toHaveProperty('commandId');
    expect(sent[0]).toHaveProperty('deviceTime');
    expect(sent[0]).not.toHaveProperty('newPatient');
    // Saved: the number large, the ticket printed, the chart and the source.
    const saved = drawerText();
    expect(saved).toContain(`أُضيف ${WALKER_NAME} إلى دور ${SAMER.name}`);
    expect(saved).toContain('رقم الدور');
    expect(saved).toContain('17');
    expect(saved).toContain('بدون موعد');
    expect(saved).toContain('طُبعت التذكرة');
    expect(printed).toBe(1);
    expect(drawer().querySelector('[data-slot="ticket"]')).not.toBeNull();
  });

  it('adds without printing, reprints the copy, and starts another walk-in', async () => {
    const bench = walkInApi();
    const root = await openWalkIn(bench);
    await searchAndChoose(root);
    await click(footButton('إضافة دون طباعة'));
    await flush(120);
    expect(printed).toBe(0);
    expect(drawerText()).toContain('لم تُطبع التذكرة');
    await click(footButton('إعادة طباعة'));
    await flush(80);
    expect(printed).toBe(1);
    await click(footButton('مراجع آخر'));
    await flush(60);
    expect(drawerText()).toContain('اختر المريض أولًا');
    expect(hasButton(drawer(), 'تسجيل سريع')).toBe(true);
  });

  it('registers a new chart in the walk-in itself (one transaction)', async () => {
    const bench = walkInApi();
    const root = await openWalkIn(bench);
    await click(buttonNamed(root, 'تسجيل سريع'));
    await type(field(root, 'الاسم الأول'), NEW_NAME.given);
    await type(field(root, 'الكنية'), NEW_NAME.family);
    await type(field(root, 'هاتف التواصل'), NEW_PHONE);
    await type(field(root, 'العمر بالسنوات'), '41');
    await click(radioWith(root, 'ذكر'));
    await flush(500);
    expect(bodiesOf(bench.api, '/patients/duplicates').length).toBeGreaterThan(0);
    await click(footButton('إضافة وطباعة التذكرة'));
    await flush(120);
    const sent = bodiesOf(bench.api, '/queue/walk-ins')[0] as { newPatient?: { id?: string } };
    expect(sent).not.toHaveProperty('patientId');
    expect(sent.newPatient).toMatchObject({
      givenName: NEW_NAME.given,
      familyName: NEW_NAME.family,
      contactPhone: NEW_PHONE,
      sex: 'male',
      age: { value: 41, unit: 'years' },
    });
    expect(sent.newPatient?.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('offers a similar chart before registering a new one', async () => {
    const bench = walkInApi();
    bench.duplicates.answer = () =>
      new Response(JSON.stringify({ candidates: [candidate()] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    const root = await openWalkIn(bench);
    await click(buttonNamed(root, 'تسجيل سريع'));
    await type(field(root, 'الاسم الأول'), NEW_NAME.given);
    await type(field(root, 'الكنية'), NEW_NAME.family);
    await type(field(root, 'هاتف التواصل'), SIMILAR_PHONE);
    await flush(500);
    expect(drawerText()).toContain(`ملف مشابه: ${WALKER_NAME}`);
    // Saving a new chart waits until the similar one is chosen or set aside.
    await type(field(root, 'العمر بالسنوات'), '41');
    await click(radioWith(root, 'ذكر'));
    await flush(30);
    expect(footButton('إضافة وطباعة التذكرة').disabled).toBe(true);
    await click(buttonNamed(root, 'اختيار هذا الملف'));
    await flush(60);
    expect(drawerText()).toContain(`ملف ${String(WALKER_FILE)}`);
    await click(footButton('إضافة دون طباعة'));
    await flush(120);
    expect(bodiesOf(bench.api, '/queue/walk-ins')[0]).toMatchObject({ patientId: WALKER_ID });
  });

  it('offers no quick registration without the right to register charts', async () => {
    const root = await openWalkIn(walkInApi([]));
    expect(hasButton(root, 'تسجيل سريع')).toBe(false);
  });
});

describe('states', () => {
  it('warns over capacity without blocking (a queue shift)', async () => {
    const bench = walkInApi();
    bench.options.answer = () =>
      new Response(JSON.stringify(overOptions()), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    const root = await openWalkIn(bench);
    expect(radioWith(root, DIMA.name).closest('label')?.textContent).toContain('الرقم 21');
    expect(drawerText()).toContain('فوق السعة');
    expect(drawerText()).toContain('يُضاف فوق السعة برقم 21');
    await searchAndChoose(root);
    expect(footButton('إضافة وطباعة التذكرة').disabled).toBe(false);
  });

  it('says when no doctor is in a shift now, with the next shift and the way out', async () => {
    const bench = walkInApi();
    bench.options.answer = () =>
      new Response(
        JSON.stringify(
          options({
            doctors: options().doctors.filter((d) => !d.available),
          }),
        ),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    await openWalkIn(bench);
    const text = drawerText();
    expect(text).toContain('لا طبيب في فترة عمل الآن');
    expect(text).toContain(`الفترة التالية 11:00 مع ${DIMA.name}`);
    expect(text).toContain('الإجازات والاستثناءات');
  });

  it('answers a shift that ended before saving (409 no_shift_now) and reads the doctors again', async () => {
    const bench = walkInApi();
    bench.add.answer = () => errorAnswer(409, 'no_shift_now');
    const root = await openWalkIn(bench);
    await searchAndChoose(root);
    const before = bench.api.requested.filter((r) => r.startsWith(OPTIONS)).length;
    await click(footButton('إضافة وطباعة التذكرة'));
    await flush(150);
    expect(drawerText()).toContain(`انتهت فترة ${SAMER.name} قبل الحفظ`);
    expect(drawerText()).toContain('اختر طبيبًا آخر');
    expect(bench.api.requested.filter((r) => r.startsWith(OPTIONS)).length).toBeGreaterThan(before);
    expect(printed).toBe(0);
  });

  it('sends a retry after a lost answer with the same command id', async () => {
    const bench = walkInApi();
    let lost = true;
    const saved = bench.add.answer;
    bench.add.answer = (body) => {
      if (lost) {
        lost = false;
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      return saved(body);
    };
    const root = await openWalkIn(bench);
    await searchAndChoose(root);
    await click(footButton('إضافة دون طباعة'));
    await flush(120);
    expect(drawerText()).toContain('لم يصل الطلب');
    await click(footButton('إضافة دون طباعة'));
    await flush(120);
    const sent = bodiesOf(bench.api, '/queue/walk-ins') as { commandId: string }[];
    expect(sent).toHaveLength(2);
    expect(sent[1]?.commandId).toBe(sent[0]?.commandId);
    expect(drawerText()).toContain('رقم الدور');
  });

  it('closes with «إلغاء» and the board reads its day again after a walk-in', async () => {
    const bench = walkInApi();
    const root = await openWalkIn(bench);
    await searchAndChoose(root);
    const reads = bench.api.requested.filter((r) => r.startsWith('/api/queue/today')).length;
    await click(footButton('إضافة دون طباعة'));
    await flush(150);
    expect(
      bench.api.requested.filter((r) => r.startsWith('/api/queue/today')).length,
    ).toBeGreaterThan(reads);
    await click(footButton('تم'));
    await flush(60);
    expect(document.querySelector('[data-testid="queue-walk-in"]')).toBeNull();
    expect(bodiesOf(bench.api, WALK_INS.replace('/api', ''))).toHaveLength(1);
  });
});
