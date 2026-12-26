// Slice A-04-07 part 2: «موعد جديد» as the owner approved `A04Book` on 2026-11-30 — the wide Drawer
// opened with a doctor, a date and a patient: the patient (search, quick registration, the next
// appointment Badge), the doctor (no hours disabled, a doctor fixed to themself), the type preset
// from the patient's last with that doctor, the free starts by part of day in the branch zone,
// «أقرب وقت متاح», a full day with its next free date, the queue's next number, the room preset,
// the overbook switch with its count, saving, saved (slot and queue) and offline. Errors and the
// reschedule: a04-book-errors.test.tsx.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { control, must, person, phone } from './a03-support.ts';
import {
  bookApi,
  buttonIn,
  CREATE,
  chooseOption,
  closeBook,
  lastFreeTimeQuery,
  openBook,
  pickTime,
  radioNamed,
  textOf,
} from './a04-book-support.tsx';
import {
  BRANCH,
  CONSULT,
  DATE,
  freeTime,
  instantAt,
  PATIENT,
  QUEUE_DOCTOR,
  queueCard,
  queueTime,
  SLOT_DOCTOR,
  TYPES,
} from './a04-support.ts';
import { patientCard } from './a04-views.ts';
import { click, flush, type as typeInto } from './render.tsx';
import { json } from './support.ts';

afterEach(closeBook);

const body = (bench: ReturnType<typeof bookApi>, i = 0) =>
  (bench.api.bodies[CREATE]?.[i] ?? {}) as Record<string, unknown>;

describe('«موعد جديد» with a time (slot)', () => {
  it('presets the type from the patient’s last with the doctor and asks free time by ids only', async () => {
    const bench = bookApi();
    bench.api.answers[`/api/patients/${PATIENT.id}/appointments`] = () => json(200, patientCard());
    const root = await openBook(bench);
    expect(textOf(root)).toContain('موعد جديد');
    expect(textOf(root)).toContain(PATIENT.displayName);
    expect(textOf(root)).toContain('اختير تلقائيًا');
    expect(textOf(root)).toMatch(/له موعد في 03\/12/);
    const query = lastFreeTimeQuery(bench.api);
    expect(query).toContain(`branchId=${BRANCH}`);
    expect(query).toContain(`doctorId=${SLOT_DOCTOR.memberId}`);
    expect(query).toContain(`typeId=${CONSULT.id}`);
    expect(query).toContain(`from=${DATE}&to=${DATE}`);
    expect(query).not.toContain('includeTaken');
    expect(query).not.toContain(PATIENT.id);
  });

  it('groups the free starts by part of day in the branch zone and presets the first free room', async () => {
    const root = await openBook(bookApi());
    for (const part of ['صباحاً', 'بعد الظهر', 'مساءً']) expect(textOf(root)).toContain(part);
    await pickTime(root, '10:30');
    expect(textOf(root)).toContain('غرفة 2 (اختيرت تلقائيًا)');
    expect(textOf(root)).toContain(`10:30 · ${SLOT_DOCTOR.name}`);
  });

  it('saves with a client id, the start in the branch zone and the server choosing the room', async () => {
    const bench = bookApi();
    const root = await openBook(bench);
    await pickTime(root, '10:30');
    await typeInto(control(root, 'ملاحظة'), 'تفضّل الاتصال بعد الظهر');
    await click(buttonIn(root, 'حفظ الموعد'));
    await flush(60);
    expect(body(bench)).toMatchObject({
      patientId: PATIENT.id,
      branchId: BRANCH,
      doctorId: SLOT_DOCTOR.memberId,
      typeId: CONSULT.id,
      start: instantAt('10:30'),
      queue: null,
      roomId: null,
      note: 'تفضّل الاتصال بعد الظهر',
      source: 'phone',
      overbook: false,
    });
    expect(String(body(bench)['id'])).toMatch(/^[0-9a-f-]{36}$/);
    expect(textOf(root)).toContain('حُجز الموعد');
    for (const b of ['موعد آخر للمريض نفسه', 'فتح الملف', 'تم']) buttonIn(root, b);
    expect(textOf(root)).toContain(PATIENT.displayName);
  });

  it('«أقرب وقت متاح» picks the first free start', async () => {
    const bench = bookApi();
    bench.free.answer = () => json(200, freeTime({ earliest: instantAt('11:00') }));
    const root = await openBook(bench);
    // «اليوم» or the weekday and date, whatever today is: the time is what matters.
    const earliest = [...root.querySelectorAll('button')].find((b) =>
      b.textContent.startsWith('أقرب وقت متاح:'),
    );
    expect(earliest?.textContent).toContain('11:00');
    await click(must(earliest, 'earliest'));
    expect(radioNamed(root, '11:00').getAttribute('aria-checked')).toBe('true');
  });

  it('a full day says so and offers the next free date', async () => {
    const bench = bookApi();
    const full = freeTime({ nextFreeDate: '2026-12-05', earliest: null });
    const first = full.days[0];
    if (first) first.slots = [];
    bench.free.answer = () => json(200, full);
    const root = await openBook(bench);
    expect(textOf(root)).toContain('لا وقت متاحًا يوم');
    expect(buttonIn(root, 'حفظ الموعد').disabled).toBe(true);
    await click(buttonIn(root, 'السبت 5 كانون الأول'));
    await flush(60);
    expect(lastFreeTimeQuery(bench.api)).toContain('from=2026-12-05&to=2026-12-05');
  });

  it('offers a doctor without hours disabled with «لا أوقات عمل»', async () => {
    const root = await openBook(bookApi());
    await click(control<HTMLElement>(root, 'الطبيب'));
    await flush(30);
    const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
      o.textContent.includes('لا أوقات عمل'),
    );
    expect(option?.getAttribute('aria-disabled')).toBe('true');
  });

  it('shows the time picker loading while free time is asked', async () => {
    const bench = bookApi();
    bench.free.answer = () => new Promise<Response>(() => undefined) as unknown as Response;
    const root = await openBook(bench);
    expect(root.querySelector('[aria-busy="true"]')).not.toBeNull();
  });
});

describe('«موعد جديد» by queue number', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  /** The screen's clock on `DATE`, `HH:mm` UTC (three hours behind the branch). */
  const clockAt = (time: string) =>
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse(`${DATE}T${time}:00.000Z`));

  // Walk of 2026-12-26: a number booked at 18:12 said «متوقَّع نحو 05:24».
  it('an expected time that has passed is not said: not offered, in the foot, nor when saved', async () => {
    clockAt('16:00');
    const bench = bookApi();
    bench.free.answer = () => json(200, queueTime());
    bench.api.answers[CREATE] = () => json(201, queueCard(1));
    const root = await openBook(bench, {
      defaults: { doctorId: QUEUE_DOCTOR.memberId, date: DATE },
    });
    expect(textOf(root)).toContain('الرقم التالي');
    await click(radioNamed(root, '17:00'));
    expect(textOf(root)).toContain('الرقم 13');
    expect(textOf(root)).not.toContain('18:36');
    await click(buttonIn(root, 'حفظ الموعد'));
    await flush(60);
    expect(textOf(root)).toContain('حُجز الرقم 13');
    expect(textOf(root)).not.toContain('18:36');
    expect(textOf(root)).not.toContain('متوقَّع نحو');
  });

  it('offers the next number with its expected time and saves the occurrence', async () => {
    clockAt('08:00');
    const bench = bookApi();
    bench.free.answer = () => json(200, queueTime());
    bench.api.answers[CREATE] = () => json(201, queueCard(1));
    const root = await openBook(bench, {
      defaults: { doctorId: QUEUE_DOCTOR.memberId, date: DATE },
    });
    expect(textOf(root)).toContain('الرقم التالي');
    expect(textOf(root)).toContain('18:36');
    expect(textOf(root)).toContain('لا يحتاج الدور غرفة');
    await click(radioNamed(root, '17:00'));
    await click(buttonIn(root, 'حفظ الموعد'));
    await flush(60);
    expect(body(bench)).toMatchObject({
      start: null,
      queue: { date: DATE, shiftId: '17:00' },
      roomId: null,
    });
    expect(textOf(root)).toContain('حُجز الرقم 13');
    expect(textOf(root)).toContain('متوقَّع نحو 18:36');
  });

  // Walk of 2026-12-26: the room field kept the first doctor's room, as typing folds it.
  it('from a doctor with rooms to a queue: the room field is empty, not «غرفه … (اختيرت تلقاييا)»', async () => {
    const bench = bookApi();
    // A visit both doctors offer: the type, and with it the room field, stays through the change.
    bench.api.answers['/api/scheduling/appointment-types'] = () =>
      json(200, { ...TYPES, items: TYPES.items.map((t) => ({ ...t, doctorIds: null })) });
    const root = await openBook(bench);
    await pickTime(root, '10:30');
    expect(control(root, 'الغرفة').textContent).toContain('(اختيرت تلقائيًا)');
    bench.free.answer = () => json(200, queueTime());
    await chooseOption(root, 'الطبيب', QUEUE_DOCTOR.name);
    expect(textOf(root)).toContain('لا يحتاج الدور غرفة');
    expect(control(root, 'الغرفة').textContent.trim()).toBe('');
  });

  it('a full shift is «ممتلئ» and cannot be chosen without overbook', async () => {
    const bench = bookApi();
    bench.free.answer = () => json(200, queueTime(30, 30));
    const root = await openBook(bench, {
      defaults: { doctorId: QUEUE_DOCTOR.memberId, date: DATE },
    });
    expect(textOf(root)).toContain('ممتلئ');
    expect(buttonIn(root, 'حفظ الموعد').disabled).toBe(true);
  });
});

describe('the patient step', () => {
  it('without a patient: the search, nothing to save yet', async () => {
    const bench = bookApi();
    const root = await openBook(bench, { patient: null });
    expect(control(root, 'ابحث عن المريض')).toBeTruthy();
    expect(textOf(root)).toContain('اختر المريض أولًا');
    expect(buttonIn(root, 'حفظ الموعد').disabled).toBe(true);
  });

  it('quick registration asks the short form (father’s name optional) and chooses the new chart', async () => {
    const bench = bookApi();
    bench.api.answers['/api/patients'] = () =>
      json(201, {
        id: PATIENT.id,
        displayName: PATIENT.displayName,
        fileNumber: PATIENT.fileNumber,
      });
    const root = await openBook(bench, { patient: null });
    await click(buttonIn(root, 'تسجيل سريع'));
    expect(textOf(root)).toContain('اختياري');
    const who = person('female');
    await typeInto(control(root, 'الاسم الأول'), who.given);
    await typeInto(control(root, 'الكنية'), who.family);
    await typeInto(control(root, 'هاتف التواصل'), phone());
    await click(radioNamed(root, 'أنثى'));
    await typeInto(control(root, 'العمر بالسنوات'), '28');
    await click(buttonIn(root, 'تسجيل واختيار'));
    await flush(60);
    const sent = (bench.api.bodies['/api/patients']?.[0] ?? {}) as Record<string, unknown>;
    expect(sent).toMatchObject({
      givenName: who.given,
      familyName: who.family,
      sex: 'female',
      age: { value: 28, unit: 'years' },
    });
    expect(sent['fatherName'] ?? null).toBeNull();
    expect(textOf(root)).toContain(PATIENT.displayName);
  });
});

describe('roles', () => {
  it('reception has no overbook switch', async () => {
    const root = await openBook(bookApi());
    expect(textOf(root)).not.toContain('حجز إضافي');
  });

  it('a doctor without schedules.manage books only themself', async () => {
    const bench = bookApi('doctor');
    bench.api.answers['/api/scheduling/doctors'] = () =>
      json(200, { doctors: [{ ...SLOT_DOCTOR, hasSchedule: true }] });
    const root = await openBook(bench);
    expect(textOf(root)).toContain('تحجز في تقويمك وحده');
    expect(control<HTMLElement>(root, 'الطبيب').hasAttribute('data-disabled')).toBe(true);
  });
});

describe('offline', () => {
  it('disables the save and queues nothing', async () => {
    const bench = bookApi();
    const root = await openBook(bench);
    await pickTime(root, '10:30');
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    window.dispatchEvent(new Event('offline'));
    await flush(30);
    expect(textOf(root)).toContain('لا اتصال بالإنترنت');
    expect(buttonIn(root, 'حفظ الموعد').disabled).toBe(true);
    expect(bench.api.bodies[CREATE]).toBeUndefined();
  });
});
