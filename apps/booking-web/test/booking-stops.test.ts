// Slice A-11a-05, part 1: what stops a booking or holds it up (spec A-11a criteria 23, 25, 26, 33, 52;
// drawing `A11Book`), and what is kept when the line is lost.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Browsed, look, reads, startBrowsing, words } from './browse.ts';
import { NAMES } from './fake-api.ts';
import { at, CHILD, HOLDER, inMinutes, NEAREST, uuid } from './fake-patient.ts';
import { asked, CHOSEN, DOCTOR, known, press, toPhone, toReview } from './steps.ts';

let site: Browsed;
beforeAll(async () => {
  site = await startBrowsing();
});
afterAll(() => site.close());

describe('what stops it', () => {
  it.each([
    [
      'too many tries',
      { status: 429, code: 'rate_limited', more: { until: inMinutes(20) } },
      'محاولات كثيرة من هذا الجهاز.',
    ],
    ['the proof is down', { status: 503, code: 'verification_down' }, 'إثبات الرقم غير متاح الآن.'],
    ['a number of no phone', { status: 400, code: 'validation_failed' }, 'لا يعمل هذا الرقم هنا.'],
  ])('says so beside the phone: %s', async (name, refused, said) => {
    const { page, world } = await site.visit(CHOSEN);
    await toPhone(page);
    world.refuse.set('POST /patient/sign-in', refused);
    await page.getByLabel('رقم الهاتف الذي عليه واتساب').fill('0930 000 123');
    await page.getByRole('checkbox', { name: 'أوافق على سياسة الخصوصية' }).click();
    await press(page, 'متابعة');
    await reads(page, said);
    await look(page, `book-stop-${name.replaceAll(' ', '-')}`);
  });

  it('says a time that just went, and goes on from another with everything typed', async () => {
    const { page, world } = await site.visit(CHOSEN, { world: known });
    world.refuse.set('POST /public/holds', {
      status: 409,
      code: 'slot_taken',
      more: { nearest: NEAREST },
    });
    await press(page, 'متابعة');
    await reads(page, 'اختر وقتًا آخر', 'حُجز هذا الوقت للتو.', '10:30');
    await look(page, 'book-taken');
    await press(page, '10:30');
    await reads(page, 'لمن الموعد؟', '10:30');
  });

  it('says a crowd, and leaves the choice as it is', async () => {
    const { page, world } = await site.visit(CHOSEN);
    world.refuse.set('POST /public/holds', { status: 409, code: 'busy' });
    await press(page, 'متابعة');
    await reads(page, 'الحجز مزدحم الآن.');
    await look(page, 'book-busy');
    await press(page, 'متابعة');
    await reads(page, 'لمن الموعد؟');
  });

  it('gives more minutes when asked, and says when they are over (criterion 33)', async () => {
    const { page, world } = await site.visit(CHOSEN, { world: (w) => (w.holdFor = 0.5) });
    await press(page, 'متابعة');
    await reads(page, 'بقي أقل من دقيقة على وقتك.');
    await look(page, 'book-soon');
    await press(page, 'أحتاج وقتًا أكثر');
    await expect.poll(() => words(page)).not.toContain('بقي أقل من دقيقة');
    // The clock runs out: the server says what is free now.
    if (world.hold) world.hold = { ...world.hold, state: 'ended', nearest: NEAREST };
    world.holdFor = 0.03;
    await page.reload();
    await reads(page, 'انتهى وقت الحجز', 'بياناتك محفوظة.', '10:30');
    await look(page, 'book-ended');
  });

  it.each([
    [
      'same_day',
      {
        own: {
          appointmentId: uuid(100),
          startsAt: at(1, '10:00'),
          number: null,
          doctorName: NAMES[1],
        },
      },
      'موعد في هذا اليوم',
    ],
    ['clinic', { own: null }, '3 مواعيد في هذه العيادة'],
    ['account', { own: null }, 'بلغت عدد الحجوزات المتاح'],
  ])('says which limit is reached (`%s`)', async (kind, own, said) => {
    const { page, world } = await site.visit(CHOSEN, { world: known });
    world.refuse.set('POST /patient/bookings/review', {
      status: 409,
      code: 'limit_reached',
      more: { bookingLimit: { kind, ...own } },
    });
    await press(page, 'متابعة');
    await press(page, new RegExp(CHILD.name.given));
    await press(page, 'متابعة');
    await reads(page, said);
    await look(page, `book-limit-${kind}`);
  });

  it('gives no reason to one the clinic books by phone alone (criterion 26)', async () => {
    const { page, world } = await site.visit(CHOSEN, { world: known });
    world.refuse.set('POST /patient/bookings/review', { status: 409, code: 'call_clinic' });
    await press(page, 'متابعة');
    await press(page, new RegExp(HOLDER.name.given));
    await press(page, 'متابعة');
    await reads(page, 'أكمل الحجز بالهاتف', 'تحجز لك العيادة هذا الموعد بالهاتف.');
    await look(page, 'book-call');
  });

  it('says there is no time, or that the doctor stopped online booking', async () => {
    const { page, world } = await site.visit(CHOSEN, { world: (w) => (w.noTimes = true) });
    await reads(page, 'لا وقت متاح لهذا النوع حتى');
    await look(page, 'book-no-times');
    world.noTimes = false;
    await page.reload();
    world.refuse.set('POST /public/holds', { status: 409, code: 'online_off' });
    await press(page, 'متابعة');
    await reads(page, 'الحجز عند هذا الطبيب بالهاتف الآن.');
  });
});

describe('a lost line', () => {
  it('says nobody knows, and the second press books the same booking once', async () => {
    const { page, world } = await site.visit(CHOSEN, { world: known });
    await toReview(page);
    world.lose.add('POST /patient/bookings');
    await press(page, 'أكّد الحجز');
    await reads(page, 'لم يصل الرد.', 'لن يُحجز مرتين.');
    await look(page, 'book-lost');
    await press(page, 'أعد المحاولة');
    await reads(page, 'تم الحجز');
    const ids = asked(world, 'POST /patient/bookings').map((a) => a.body?.['id']);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
    expect(world.appointments).toHaveLength(1);
  });

  it('finds the booking when the page was closed before its answer', async () => {
    const { page, world } = await site.visit(CHOSEN, { world: known });
    await toReview(page);
    world.lose.add('POST /patient/bookings');
    await press(page, 'أكّد الحجز');
    await reads(page, 'لم يصل الرد.');
    await page.reload();
    await reads(page, 'تم الحجز');
    expect(world.appointments).toHaveLength(1);
  });

  it.each([
    ['cancelled', 'reload'],
    ['declined', 'press'],
  ] as const)('announces no booking that is %s by now (%s)', async (state, way) => {
    const { page, world } = await site.visit(CHOSEN, { world: known });
    await toReview(page);
    world.lose.add('POST /patient/bookings');
    await press(page, 'أكّد الحجز');
    await reads(page, 'لم يصل الرد.');
    world.appointments = world.appointments.map((a) => ({ ...a, state }));
    if (way === 'reload') await page.reload();
    else await press(page, 'أعد المحاولة');
    await reads(page, 'انتهى وقت الحجز', 'بياناتك محفوظة.');
    expect(await words(page)).not.toContain('تم الحجز');
    // The next one is a booking of its own.
    await press(page, 'كل الأوقات');
    await press(page, '09:15');
    await press(page, 'متابعة');
    await reads(page, 'راجع ثم أكّد', '09:15');
    await press(page, 'أكّد الحجز');
    await reads(page, 'تم الحجز');
    expect(world.appointments.map((a) => a.state)).toEqual([state, 'confirmed']);
  });

  it('keeps what was typed while there is no internet', async () => {
    const { page, context } = await site.visit(CHOSEN, { world: known });
    await toReview(page);
    await context.setOffline(true);
    await reads(page, 'لا اتصال بالإنترنت: ما كتبته محفوظ على هذا الجهاز.');
    expect(await page.getByRole('button', { name: 'أكّد الحجز' }).isDisabled()).toBe(true);
    await look(page, 'book-offline');
    await context.setOffline(false);
    await press(page, 'أكّد الحجز');
    await reads(page, 'تم الحجز');
  });

  it('opens all the same when the network changed under its first read', async () => {
    const { page } = await site.visit(CHOSEN);
    let cut = 0;
    await page.route('**/api/patient/session', (route) =>
      ++cut === 1 ? route.abort('internetdisconnected') : route.continue(),
    );
    await page.reload();
    await reads(page, `احجز عند ${DOCTOR}`);
    expect(cut).toBe(2);
  });

  it('says the page could not be opened, and tries again', async () => {
    const { page, world } = await site.visit(CHOSEN, { world: (w) => (w.down = true) });
    await reads(page, 'تعذّر فتح الصفحة');
    await look(page, 'book-failed');
    world.down = false;
    await press(page, 'أعد المحاولة');
    await reads(page, `احجز عند ${DOCTOR}`);
  });
});

it('asks for the consent again when the privacy text changed (criterion 52)', async () => {
  const { page, world } = await site.visit(CHOSEN, {
    world: (w) => {
      w.privacyVersion = 2;
      known(w);
    },
  });
  await toReview(page);
  await reads(page, 'أوافق على سياسة الخصوصية الجديدة');
  expect(await page.getByRole('button', { name: 'أكّد الحجز' }).isDisabled()).toBe(true);
  await look(page, 'book-reconsent');
  await page.getByRole('checkbox').click();
  await press(page, 'أكّد الحجز');
  await reads(page, 'تم الحجز');
  expect(asked(world, 'POST /patient/bookings')[0]?.body?.['privacyVersion']).toBe(2);
});
