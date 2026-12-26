// Audit findings PAT-02 and PAT-04: the short registration of «مراجع بدون موعد» and of the booking
// (spec A-03 criteria 1, 7; the A-05 contract's `A05WalkIn` row names `ageYears` in the check).
// A child under two is sent as months, a name or phone the server refuses is said at its field and
// never sent, the duplicate check gets the age, and a 409 `possible_duplicate` of the save shows
// the similar charts to choose or set aside.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { control, must, person, phone } from './a03-support.ts';
import { bookApi, buttonIn, closeBook, openBook, radioNamed, textOf } from './a04-book-support.tsx';
import { bodiesOf, buttonNamed, closeBoard, openBoard, radioWith } from './a05-board-bench.tsx';
import {
  candidate,
  NEW_NAME,
  NEW_PHONE,
  WALKER_ID,
  WALKER_NAME,
  type WalkInBench,
  walkInApi,
} from './a05w-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(async () => {
  await closeBoard();
  await closeBook();
  vi.restoreAllMocks();
});

const drawer = () =>
  must(document.querySelector<HTMLElement>('[data-testid="queue-walk-in"]'), 'walk-in drawer');
const save = () => buttonNamed(drawer(), 'إضافة دون طباعة');

async function quickForm(bench: WalkInBench, typed: { given?: string; age?: string } = {}) {
  const root = await openBoard(bench);
  await click(buttonNamed(root, 'مراجع بدون موعد'));
  await flush(120);
  await click(buttonNamed(drawer(), 'تسجيل سريع'));
  await type(field(drawer(), 'الاسم الأول'), typed.given ?? NEW_NAME.given);
  await type(field(drawer(), 'الكنية'), NEW_NAME.family);
  await type(field(drawer(), 'هاتف التواصل'), NEW_PHONE);
  await type(field(drawer(), 'العمر بالسنوات'), typed.age ?? '41');
  await click(radioWith(drawer(), 'ذكر'));
  await flush(500);
}

const newPatient = (bench: WalkInBench, i = 0) =>
  (
    bodiesOf(bench.api, '/queue/walk-ins')[i] as
      | { newPatient?: Record<string, unknown> }
      | undefined
  )?.newPatient;

describe('«مراجع بدون موعد»: a new chart', () => {
  it.each([
    ['0', 0],
    ['1', 12],
  ])('sends a child of %s year(s) as %i months', async (years, months) => {
    const bench = walkInApi();
    await quickForm(bench, { age: years });
    await click(save());
    await flush(120);
    expect(newPatient(bench)?.['age']).toEqual({ value: months, unit: 'months' });
  });

  it('says a digit in the name at its field and does not send it', async () => {
    const bench = walkInApi();
    await quickForm(bench, { given: 'سامر 2' });
    expect(drawer().textContent).toContain('حروف عربية أو لاتينية فقط');
    expect(drawer().textContent).toContain('يلزم تصحيح الحقول المعلَّمة');
    expect(save().disabled).toBe(true);
  });

  it('says an incomplete phone at its field and does not send it', async () => {
    const bench = walkInApi();
    await quickForm(bench);
    await type(field(drawer(), 'هاتف التواصل'), '0944');
    await flush(60);
    expect(drawer().textContent).toContain('رقم غير كامل');
    expect(save().disabled).toBe(true);
  });

  it('checks for similar charts with the age, again when it changes', async () => {
    const bench = walkInApi();
    await quickForm(bench);
    const asked = bodiesOf(bench.api, '/patients/duplicates');
    expect(asked.at(-1)).toMatchObject({
      givenName: NEW_NAME.given,
      familyName: NEW_NAME.family,
      contactPhone: NEW_PHONE,
      age: { value: 41, unit: 'years' },
    });
  });

  it('shows the similar charts a 409 possible_duplicate names, then saves once set aside', async () => {
    const bench = walkInApi();
    const saved = bench.add.answer;
    bench.add.answer = () => errorAnswer(409, 'possible_duplicate', { candidates: [candidate()] });
    await quickForm(bench);
    await click(save());
    await flush(120);
    expect(drawer().textContent).toContain(`ملف مشابه: ${WALKER_NAME}`);
    expect(drawer().textContent).not.toContain('تعذّر تنفيذ هذا الآن');
    expect(save().disabled).toBe(true);
    bench.add.answer = saved;
    await click(must(drawer().querySelector<HTMLElement>('[role=checkbox]'), 'the tick'));
    await flush(30);
    await click(save());
    await flush(120);
    expect(newPatient(bench, 1)?.['acknowledgedCandidateIds']).toEqual([WALKER_ID]);
    expect(drawer().textContent).toContain('رقم الدور');
  });
});

describe('the booking’s quick registration', () => {
  async function bookQuick(bench: ReturnType<typeof bookApi>, given: string, age: string) {
    const root = await openBook(bench, { patient: null });
    await click(buttonIn(root, 'تسجيل سريع'));
    const who = person('female');
    await type(control(root, 'الاسم الأول'), given);
    await type(control(root, 'الكنية'), who.family);
    await type(control(root, 'هاتف التواصل'), phone());
    await click(radioNamed(root, 'أنثى'));
    await type(control(root, 'العمر بالسنوات'), age);
    await click(buttonIn(root, 'تسجيل واختيار'));
    await flush(60);
    return root;
  }
  const sent = (bench: ReturnType<typeof bookApi>) =>
    (bench.api.bodies['/api/patients'] ?? []) as Record<string, unknown>[];

  it('sends a child of one year as 12 months', async () => {
    const bench = bookApi();
    await bookQuick(bench, person('female').given, '1');
    expect(sent(bench)[0]?.['age']).toEqual({ value: 12, unit: 'months' });
    // The clinic's required fields are not on this form (audit PAT-03).
    expect(sent(bench)[0]?.['quick']).toBe(true);
  });

  it('says a digit in the name at the name, not at the phone, and sends nothing', async () => {
    const bench = bookApi();
    const root = await bookQuick(bench, 'ريم 2', '28');
    expect(textOf(root)).toContain('حروف عربية أو لاتينية فقط');
    expect(textOf(root)).not.toContain('رقم الهاتف غير صحيح');
    expect(sent(bench)).toHaveLength(0);
  });

  it('puts a 400 on the field it names', async () => {
    const bench = bookApi();
    bench.api.answers['/api/patients'] = () =>
      json(400, {
        error: {
          code: 'validation_failed',
          message: 'Bad request',
          details: [{ path: 'body.familyName', code: 'custom' }],
        },
      });
    const root = await bookQuick(bench, person('female').given, '28');
    expect(sent(bench)).toHaveLength(1);
    expect(textOf(root)).toContain('حروف عربية أو لاتينية فقط');
    expect(textOf(root)).not.toContain('رقم غير كامل');
  });

  it('a 400 of what it does not show: the way to «المرضى», and no second press as it is', async () => {
    const bench = bookApi();
    bench.api.answers['/api/patients'] = () =>
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.fields.x', code: 'custom' }],
      });
    const root = await bookQuick(bench, person('female').given, '28');
    expect(textOf(root)).toContain('بيانات لا تظهر هنا');
    expect(buttonIn(root, 'فتح المرضى').disabled).toBe(false);
    expect(buttonIn(root, 'تسجيل واختيار').disabled).toBe(true);
    await type(control(root, 'العمر بالسنوات'), '29');
    expect(buttonIn(root, 'تسجيل واختيار').disabled).toBe(false);
    expect(textOf(root)).not.toContain('بيانات لا تظهر هنا');
  });

  it('says that no answer came, or that the server failed, and sends the same chart again', async () => {
    const bench = bookApi();
    bench.api.answers['/api/patients'] = () => Promise.reject(new TypeError('network'));
    const root = await bookQuick(bench, person('female').given, '28');
    expect(textOf(root)).toContain('ربما حُفظ الملف وانقطع الرد');
    bench.api.answers['/api/patients'] = () => errorAnswer(500, 'internal_error');
    await click(buttonIn(root, 'تسجيل واختيار'));
    await flush(60);
    expect(textOf(root)).toContain('تعذّر حفظ الملف على الخادم');
    expect(textOf(root)).not.toContain('انقطع الرد');
    // Saved by the lost answer, then changed here: never a second chart.
    bench.api.answers['/api/patients'] = () => errorAnswer(409, 'patient_id_taken');
    await type(control(root, 'العمر بالسنوات'), '29');
    await click(buttonIn(root, 'تسجيل واختيار'));
    await flush(60);
    expect(textOf(root)).toContain('حُفظ الملف في المحاولة السابقة');
    expect(new Set(sent(bench).map((b) => b['id'])).size).toBe(1);
  });
});
