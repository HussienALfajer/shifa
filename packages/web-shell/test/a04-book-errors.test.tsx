// Slice A-04-07 part 2: every refusal of the save and the reschedule by its `A04Book` row, the
// overbook switch (`appointments.overbook`: taken times dashed, the Callout, the question, the
// count, disabled at the cap), the same id on a retry and a new one after `appointment_id_taken`,
// and «نقل» (stale naming who, cancelled, past, a queue move, the Toast; OD-162).
import { afterEach, describe, expect, it } from 'vitest';
import { control } from './a03-support.ts';
import {
  bookApi,
  buttonIn,
  CREATE,
  closeBook,
  lastFreeTimeQuery,
  openBook,
  pickTime,
  radioNamed,
  textOf,
} from './a04-book-support.tsx';
import {
  DESK,
  detail,
  freeTime,
  instantAt,
  QUEUE_DOCTOR,
  queueCard,
  queueTime,
  slotCard,
} from './a04-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closeBook);

const sent = (bench: ReturnType<typeof bookApi>, path = CREATE) =>
  (bench.api.bodies[path] ?? []) as Record<string, unknown>[];
const freeReads = (bench: ReturnType<typeof bookApi>) =>
  bench.api.calls.filter((c) => c.includes('/scheduling/free-time')).length;

async function saveAt(bench: ReturnType<typeof bookApi>, time = '10:30', label = 'حفظ الموعد') {
  const root = await openBook(bench);
  await pickTime(root, time);
  await click(buttonIn(root, label));
  await flush(80);
  return root;
}

describe('refusals of the save', () => {
  it('slot_taken: the danger Callout, free times read again, the start struck through', async () => {
    const bench = bookApi();
    bench.api.answers[CREATE] = () => errorAnswer(409, 'slot_taken');
    const root = await saveAt(bench);
    expect(textOf(root)).toContain('هذا الوقت حُجز للتو');
    expect(freeReads(bench)).toBeGreaterThanOrEqual(2);
    const gone = radioNamed(root, '10:30');
    expect(gone.getAttribute('aria-disabled')).toBe('true');
    // Nothing chosen among the times (the source's segmented control is a radio group too).
    expect(
      root.querySelector('[role=radiogroup][aria-label="الأوقات المتاحة"] [aria-checked="true"]'),
    ).toBeNull();
  });

  it('outside_hours and a past start reload the times with their words', async () => {
    const bench = bookApi();
    bench.api.answers[CREATE] = () => errorAnswer(409, 'outside_hours');
    const root = await saveAt(bench);
    expect(textOf(root)).toContain('هذا الوقت خارج أوقات عمل');
    await closeBook();
    const late = bookApi();
    late.api.answers[CREATE] = () =>
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.start', code: 'custom', reason: 'past' }],
      });
    const again = await saveAt(late);
    expect(textOf(again)).toContain('مضى هذا الوقت');
  });

  it('shift_full marks the shift full', async () => {
    const bench = bookApi();
    bench.free.answer = () => json(200, queueTime());
    bench.api.answers[CREATE] = () => errorAnswer(409, 'shift_full');
    const root = await openBook(bench, {
      defaults: { doctorId: QUEUE_DOCTOR.memberId, date: '2026-12-03' },
    });
    await click(radioNamed(root, '17:00'));
    bench.free.answer = () => json(200, queueTime(30, 30));
    await click(buttonIn(root, 'حفظ الموعد'));
    await flush(80);
    expect(textOf(root)).toContain('امتلأ هذا الدور');
    expect(textOf(root)).toContain('ممتلئ');
  });

  it('a note over 200 letters is the field’s error; a hidden chart goes back to the search', async () => {
    const bench = bookApi();
    bench.api.answers[CREATE] = () =>
      errorAnswer(400, 'validation_failed', { details: [{ path: 'body.note', code: 'too_big' }] });
    const root = await saveAt(bench);
    expect(textOf(root)).toContain('الملاحظة أطول من 200 حرف.');
    await closeBook();
    const gone = bookApi();
    gone.api.answers[CREATE] = () => errorAnswer(404, 'not_found');
    const again = await saveAt(gone);
    expect(textOf(again)).toContain('لم يعد هذا الملف متاحًا');
    expect(control(again, 'ابحث عن المريض')).toBeTruthy();
  });

  it('no answer: «إعادة المحاولة» sends the same id; appointment_id_taken takes a new one', async () => {
    const bench = bookApi();
    bench.api.answers[CREATE] = () => Promise.reject(new TypeError('network'));
    const root = await saveAt(bench);
    expect(textOf(root)).toContain('لم يصل الرد');
    bench.api.answers[CREATE] = () => errorAnswer(409, 'appointment_id_taken');
    await click(buttonIn(root, 'إعادة المحاولة'));
    await flush(80);
    const [first, second] = sent(bench);
    expect(second?.['id']).toBe(first?.['id']);
    bench.api.answers[CREATE] = () => json(201, slotCard(1, '10:30'));
    await click(buttonIn(root, 'حفظ الموعد'));
    await flush(80);
    expect(sent(bench)[2]?.['id']).not.toBe(first?.['id']);
    expect(textOf(root)).toContain('حُجز الموعد');
  });
});

describe('«حجز إضافي» (appointments.overbook)', () => {
  const taken = () => {
    const answer = freeTime();
    const day = answer.days[0];
    if (day)
      day.slots.push({ start: instantAt('10:00'), shiftId: '09:00', freeRoomIds: [], taken: true });
    return answer;
  };

  it('shows the count, asks for taken times too, and asks before saving over a booking', async () => {
    const bench = bookApi('owner');
    const root = await openBook(bench);
    const sw = control<HTMLElement>(root, 'حجز إضافي · 1 من 3 في هذه الفترة');
    bench.free.answer = () => json(200, taken());
    await click(sw);
    await flush(60);
    expect(lastFreeTimeQuery(bench.api)).toContain('includeTaken=true');
    await pickTime(root, '10:00');
    expect(textOf(root)).toContain('10:00 محجوز');
    await click(buttonIn(root, 'حفظ حجز إضافي'));
    await flush(30);
    const ask = document.querySelector<HTMLElement>('[role="alertdialog"]');
    expect(ask?.textContent).toContain('حجز إضافي في 10:00؟');
    expect(sent(bench)).toHaveLength(0);
    await click(buttonIn(document, 'احجز إضافيًا'));
    await flush(80);
    expect(sent(bench)[0]).toMatchObject({ overbook: true, start: instantAt('10:00') });
  });

  it('is disabled at the cap; overbook_limit and forbidden turn it off with their words', async () => {
    const bench = bookApi('owner');
    const full = freeTime();
    const shift = full.days[0]?.shifts[0];
    if (shift) shift.overbookUsed = 3;
    bench.free.answer = () => json(200, full);
    const root = await openBook(bench);
    expect(
      control<HTMLElement>(root, 'حجز إضافي · 3 من 3 في هذه الفترة').hasAttribute('data-disabled'),
    ).toBe(true);
    await closeBook();
    const limit = bookApi('owner');
    limit.api.answers[CREATE] = () => errorAnswer(409, 'overbook_limit');
    const again = await saveAt(limit);
    expect(textOf(again)).toContain('بلغ الحجز الإضافي حدّه');
    await closeBook();
    const refused = bookApi('owner');
    refused.api.answers[CREATE] = () => errorAnswer(403, 'forbidden');
    const third = await saveAt(refused);
    expect(textOf(third)).toContain('لا يُسمح لك بهذا الحجز');
  });
});

describe('«نقل» (reschedule)', () => {
  const MOVE = `/api/appointments/${slotCard(1, '10:15').id}/reschedule`;

  it('moves the same appointment with the updatedAt it read, then the Toast', async () => {
    const bench = bookApi();
    const before = detail(slotCard(1, '10:15'), { status: 'confirmed' });
    bench.api.answers[MOVE] = () => json(200, { ...before, status: 'booked' });
    const root = await openBook(bench, { reschedule: before, patient: before.patient });
    expect(textOf(root)).toContain('نقل الموعد');
    expect(textOf(root)).toContain('الموعد الحالي');
    await pickTime(root, '10:30');
    await click(buttonIn(root, 'نقل الموعد'));
    await flush(80);
    expect(sent(bench, MOVE)[0]).toMatchObject({
      start: instantAt('10:30'),
      queue: null,
      expectedUpdatedAt: before.updatedAt,
      overbook: false,
    });
    expect(sent(bench, MOVE)[0]).not.toHaveProperty('patientId');
    expect(bench.rescheduled[0]?.status).toBe('booked');
    expect(document.body.textContent).toContain('نُقل الموعد');
  });

  it('keeps a length of its own: the times are asked for it, not for the type’s (B-02-05)', async () => {
    // The card tells it as the length of its type, for a number in a queue too.
    const bench = bookApi();
    const card = slotCard(1, '10:15');
    const before = detail({ ...card, type: { ...card.type, durationMinutes: 75 } });
    const root = await openBook(bench, { reschedule: before, patient: before.patient });
    expect(lastFreeTimeQuery(bench.api)).toContain('durationMinutes=75');
    expect(textOf(root)).toContain('75 د');
    await closeBook();
    // Its type was made longer after it was booked: it is moved with what its type takes now.
    const plain = bookApi();
    const end = new Date(Date.parse(card.start) + 10 * 60_000).toISOString();
    await openBook(plain, { reschedule: detail({ ...card, end }), patient: before.patient });
    expect(lastFreeTimeQuery(plain.api)).not.toContain('durationMinutes');
  });

  it('stale names who changed it; cancelled and past close the form', async () => {
    const bench = bookApi();
    const before = detail(slotCard(1, '10:15'));
    bench.api.answers[MOVE] = () =>
      errorAnswer(409, 'stale', { stale: { updatedAt: before.updatedAt, updatedByName: DESK } });
    const root = await openBook(bench, { reschedule: before, patient: before.patient });
    await pickTime(root, '10:30');
    await click(buttonIn(root, 'نقل الموعد'));
    await flush(80);
    expect(textOf(root)).toContain(`عدّل ${DESK} هذا الموعد للتو`);
    buttonIn(root, 'تحميل الأحدث');
    for (const code of ['appointment_cancelled', 'appointment_past']) {
      await closeBook();
      const gone = bookApi();
      gone.api.answers[MOVE] = () => errorAnswer(409, code);
      const form = await openBook(gone, { reschedule: before, patient: before.patient });
      await pickTime(form, '10:30');
      await click(buttonIn(form, 'نقل الموعد'));
      await flush(80);
      expect(gone.closed, code).toBe(1);
    }
  });

  it('a queue booking moves to the next number of its new occurrence', async () => {
    const bench = bookApi();
    const before = detail(queueCard(4));
    bench.free.answer = () => json(200, queueTime(13, 30));
    bench.api.answers[`/api/appointments/${before.id}/reschedule`] = () =>
      json(200, { ...before, queue: { ...before.queue, number: 14 } });
    const root = await openBook(bench, {
      reschedule: before,
      patient: before.patient,
      defaults: { doctorId: QUEUE_DOCTOR.memberId, date: '2026-12-03' },
    });
    await click(radioNamed(root, '17:00'));
    await click(buttonIn(root, 'نقل الموعد'));
    await flush(80);
    expect(sent(bench, `/api/appointments/${before.id}/reschedule`)[0]).toMatchObject({
      start: null,
      queue: { date: '2026-12-03', shiftId: '17:00' },
    });
    expect(bench.rescheduled[0]?.queue?.number).toBe(14);
  });
});
