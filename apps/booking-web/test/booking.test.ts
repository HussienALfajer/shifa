// Slice A-11a-05, part 1: booking on a phone (spec A-11a criteria 16 to 26, 32 to 35, 52, 57, 64;
// drawing `A11Book`), on the built site against the stand-in API: each state, what is asked of the API,
// and what is kept when a line, a page or a browser is lost.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Browsed, look, reads, startBrowsing, words } from './browse.ts';
import { at, CHILD, dateOf, HOLDER, sessionOf, uuid } from './fake-patient.ts';
import {
  asked,
  CHOSEN,
  DOCTOR,
  fillMe,
  known,
  press,
  TYPE,
  toCode,
  toPhone,
  toReview,
} from './steps.ts';

let site: Browsed;
beforeAll(async () => {
  site = await startBrowsing();
});
afterAll(() => site.close());

describe('the four steps', () => {
  it('books for oneself from the doctor’s page, and keeps nothing of it on the device', async () => {
    const { page, world, context } = await site.visit('/dr-2', { world: (w) => (w.optIn = true) });
    await page.getByRole('link', { name: 'احجز موعدًا' }).click();
    await reads(page, `احجز عند ${DOCTOR}`, 'نوع الموعد');
    await look(page, 'book-type');
    await press(page, /^معاينة/);
    await reads(page, 'اليوم والوقت', '09:15');
    await press(page, '09:30');
    await look(page, 'book-time');
    await press(page, 'متابعة');
    await reads(page, 'لمن الموعد؟', 'محجوز لك');
    expect(asked(world, 'POST /public/holds')[0]?.body).toEqual({
      address: 'yasmin',
      doctorSlug: 'dr-2',
      branch: 'b-1',
      typeId: TYPE,
      startsAt: at(1, '09:30'),
    });
    await look(page, 'book-who');
    await fillMe(page);
    await look(page, 'book-me');
    await press(page, 'متابعة');
    await reads(page, 'رقم هاتفك');
    // Nothing is sent without the consent and a whole number.
    await page.getByLabel('رقم الهاتف الذي عليه واتساب').fill('0930');
    await page.getByLabel('رقم الهاتف الذي عليه واتساب').blur();
    await reads(page, 'رقم غير مكتمل.');
    await look(page, 'book-phone-error');
    await page.getByLabel('رقم الهاتف الذي عليه واتساب').fill('0930 000 123');
    expect(await page.getByRole('button', { name: 'متابعة' }).isDisabled()).toBe(true);
    await page.getByRole('checkbox', { name: 'أوافق على سياسة الخصوصية' }).click();
    await look(page, 'book-phone');
    await press(page, 'متابعة');
    await reads(page, 'أثبت رقم هاتفك', '482 915', 'ننتظر رسالتك');
    expect(asked(world, 'POST /patient/sign-in')[0]?.body).toEqual({
      phone: '0930 000 123',
      holdId: uuid(50),
      privacyVersion: 1,
    });
    const send = page.getByRole('link', { name: 'أرسل الرمز بواتساب' });
    expect(await send.getAttribute('href')).toBe(
      `https://wa.me/963930000199?text=${encodeURIComponent('رمز شفاء للحجز 482915')}`,
    );
    await look(page, 'book-code');
    world.signIn.next = 'open';
    await reads(page, 'راجع ثم أكّد', DOCTOR, '150,000 ل.س', 'احضر قبل الموعد بـ10 دقائق.');
    await look(page, 'book-review');
    await press(page, 'أكّد الحجز');
    await reads(page, 'تم الحجز', 'سُجّل موعدك في العيادة.', 'ليصلك التذكير');
    await look(page, 'book-done');
    const [sent] = asked(world, 'POST /patient/bookings');
    expect(sent?.body).toEqual({
      id: expect.any(String) as string,
      holdId: uuid(50),
      person: {
        name: HOLDER.name,
        sex: 'male',
        ageYears: 42,
        relation: 'self',
      },
      booker: null,
      privacyVersion: 1,
    });
    // The patient's cookies alone go to the API, and only the API's own come back.
    expect(sent?.cookie?.split('; ').sort()).toEqual([
      '__Host-shifa.patient=opened',
      '__Host-shifa.proof=device',
    ]);
    const cookies = await context.cookies();
    expect(cookies.map((c) => [c.name, c.httpOnly]).sort()).toEqual([
      ['__Host-shifa.patient', true],
      ['__Host-shifa.proof', true],
    ]);
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
    // Opened again, the address shows the appointment and books nothing.
    expect(new URL(page.url()).pathname).toBe('/my');
    await page.reload();
    await reads(page, 'مؤكد', 'انقل الموعد');
    expect(asked(world, 'POST /patient/bookings')).toHaveLength(1);
  });

  // Walk of 2026-12-26: the error came between the press and its release, and moved the box away.
  it('takes the first press on the consent after a phone that is not whole', async () => {
    const { page } = await site.visit(CHOSEN);
    await toPhone(page);
    await page.getByLabel('رقم الهاتف الذي عليه واتساب').fill('0930');
    const consent = page.getByRole('checkbox', { name: 'أوافق على سياسة الخصوصية' });
    const box = await consent.boundingBox();
    if (box === null) throw new Error('no consent box');
    await page.mouse.move(box.x + box.width / 2, box.y + 3);
    await page.mouse.down();
    await page.waitForTimeout(120);
    expect((await consent.boundingBox())?.y, 'the box under the finger').toBe(box.y);
    await page.mouse.up();
    await expect.poll(() => consent.isChecked()).toBe(true);
    await reads(page, 'رقم غير مكتمل.');
  });

  it('says what is missing beside each field, and takes the focus to the first', async () => {
    const { page } = await site.visit(CHOSEN);
    await press(page, 'متابعة');
    await reads(page, 'لمن الموعد؟');
    await page.getByRole('button', { name: /لشخص من عائلتي/ }).click();
    await press(page, 'متابعة');
    await reads(
      page,
      'اكتب الاسم الأول.',
      'اختر الجنس.',
      'اكتب العمر.',
      'اختر صلة القرابة.',
      'اكتب كنيتك.',
    );
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-invalid')))
      .toBe('true');
    await look(page, 'book-who-errors');
  });

  it('books for a child, and says who books (criterion 34)', async () => {
    const { page, world } = await site.visit(CHOSEN, {
      world: (w) => {
        w.persons = [];
        w.session = sessionOf(w);
      },
    });
    await press(page, 'متابعة');
    await reads(page, 'لمن الموعد؟');
    await page.getByRole('button', { name: /لشخص من عائلتي/ }).click();
    await page.getByLabel('الاسم الأول', { exact: true }).fill(CHILD.name.given);
    await page.getByLabel('اسم الأب').fill(CHILD.name.father ?? '');
    await page.getByLabel('الكنية', { exact: true }).fill(CHILD.name.family);
    await page.getByRole('radio', { name: 'أنثى' }).click();
    await page.getByLabel('العمر بالسنوات').fill('6');
    await page.getByRole('combobox', { name: /صلة القرابة/ }).click();
    await page.getByRole('option', { name: 'ابن أو ابنة' }).click();
    await page.getByLabel('اسمك الأول').fill(HOLDER.name.given);
    await page.getByLabel('كنيتك').fill(HOLDER.name.family);
    await look(page, 'book-family');
    await press(page, 'متابعة');
    // An account open on this device asks no phone.
    await reads(page, 'راجع ثم أكّد', 'مثبت على هذا الجهاز', CHILD.name.given);
    await press(page, 'أكّد الحجز');
    await reads(page, 'تم الحجز');
    const body = asked(world, 'POST /patient/bookings')[0]?.body;
    expect(body?.['person']).toEqual({
      name: CHILD.name,
      sex: 'female',
      ageYears: 6,
      relation: 'child',
    });
    expect(body?.['booker']).toBe(`${HOLDER.name.given} ${HOLDER.name.family}`);
  });

  it('takes a number, and says it as one (criterion 64)', async () => {
    const { page, world } = await site.visit(`/dr-2/book?branch=b-1&type=${TYPE}`, {
      world: (w) => {
        known(w);
        w.queue = true;
      },
    });
    await reads(page, `خذ رقمًا عند ${DOCTOR}`, 'دورك', '31', '11:50');
    await look(page, 'book-number');
    await toReview(page);
    await reads(page, 'دور 31', 'تلغي دورك بنفسك قبل أن تصل إلى العيادة.');
    await look(page, 'book-review-number');
    await press(page, 'أكّد الحجز');
    await reads(page, 'دورك 31', 'تابع الدور من «مواعيدي»');
    await look(page, 'book-done-number');
    expect(asked(world, 'POST /public/holds')[0]?.body?.['queue']).toEqual({
      date: dateOf(new Date(Date.now() + 86_400_000)),
      shiftId: '09:00',
    });
  });

  it('asks where the clinic approves, and says until when it answers (criterion 22)', async () => {
    const { page } = await site.visit(CHOSEN, {
      world: (w) => {
        known(w);
        w.needsApproval = true;
      },
    });
    await toReview(page);
    await reads(page, 'توافق العيادة على هذا الموعد أولًا. ترد قبل');
    await look(page, 'book-review-ask');
    await press(page, 'أرسل الطلب');
    await reads(page, 'وصل طلبك إلى العيادة', 'الوقت محفوظ لك حتى ترد');
    await look(page, 'book-pending');
    // Back at the page after a while: what the clinic said is read, not what stood before.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await reads(page, 'تنتظر موافقة العيادة.');
  });

  it('names the people of the account, the holder first asked for nothing again', async () => {
    const { page } = await site.visit(CHOSEN, { world: known });
    await press(page, 'متابعة');
    await reads(page, HOLDER.name.given, CHILD.name.given, 'ابنتك، 6 سنوات', 'فرد آخر من العائلة');
    await look(page, 'book-people');
  });
});

describe('proving the phone', () => {
  it.each([
    ['hidden_number', 'لم يصلنا رقمك من واتساب.', 'book-hidden'],
    ['wrong_sender', 'وصلت الرسالة من رقم آخر.', 'book-other'],
    ['expired', 'انتهت صلاحية الرمز.', 'book-expired'],
  ] as const)('says what came of the message (state `%s`)', async (state, said, name) => {
    const { page, world } = await site.visit(CHOSEN);
    await toCode(page);
    world.signIn.state = state;
    await reads(page, said, 'غيّر الرقم');
    await look(page, name);
    if (state === 'hidden_number') return;
    await press(page, 'رمز جديد');
    await reads(page, 'ننتظر رسالتك');
  });

  it('asks the birth year of an account that is new to this device, three times (criterion 19)', async () => {
    const { page, world } = await site.visit(CHOSEN, { world: (w) => (w.persons = [HOLDER]) });
    await toCode(page);
    world.signIn = { state: 'verified', next: 'birth_year' };
    await reads(page, 'سؤال واحد لنتأكد أنه أنت', 'اكتب سنة ميلاد صاحب الحساب');
    // No name of the account before the answer.
    expect(await words(page)).not.toContain(HOLDER.name.family);
    await look(page, 'book-birth');
    await page.getByLabel('سنة الميلاد').fill('١٩٩٠');
    await press(page, 'متابعة');
    await reads(page, 'لم تطابق السنة. بقيت محاولتان.');
    await page.getByLabel('سنة الميلاد').fill('1991');
    await press(page, 'متابعة');
    await reads(page, 'بقيت محاولة واحدة.');
    await page.getByLabel('سنة الميلاد').fill('1984');
    await press(page, 'متابعة');
    await reads(page, 'راجع ثم أكّد', HOLDER.name.given);
  });

  it('leaves an empty account or the clinic after three wrong years', async () => {
    const { page, world } = await site.visit(CHOSEN, { world: (w) => (w.persons = [HOLDER]) });
    await toCode(page);
    world.signIn = { state: 'verified', next: 'birth_year', attemptsLeft: 1 };
    await page.getByLabel('سنة الميلاد').fill('1990');
    await press(page, 'متابعة');
    await reads(page, 'لم تطابق السنة ثلاث مرات.');
    await look(page, 'book-birth-no');
    await press(page, 'هذا الرقم جديد لي');
    await reads(page, 'راجع ثم أكّد');
    expect(world.persons).toEqual([]);
  });

  it('goes on from the same place when the browser was closed for the code (criterion 32)', async () => {
    const { page, context, world } = await site.visit(CHOSEN);
    await toCode(page);
    await page.close();
    world.signIn.next = 'open';
    const back = await context.newPage();
    await back.goto(CHOSEN);
    await reads(back, 'راجع ثم أكّد', HOLDER.name.given);
    expect(asked(world, 'POST /public/holds')).toHaveLength(1);
  });

  it('shows another device nothing of it', async () => {
    const { page } = await site.visit(CHOSEN);
    await toCode(page);
    const other = await site.device(CHOSEN);
    await reads(other.page, `احجز عند ${DOCTOR}`);
    await press(other.page, 'متابعة');
    await press(other.page, 'لي');
    expect(await other.page.getByLabel('الاسم الأول').inputValue()).toBe('');
  });

  it('shows a code to scan on a computer', async () => {
    const { page } = await site.visit(CHOSEN, {
      agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0 Safari/537.36',
      width: 1280,
    });
    await toCode(page);
    await reads(page, 'امسح الرمز بهاتفك', 'واتساب على هذا الجهاز');
    await look(page, 'book-code-computer');
  });

  it('leaves a browser inside another app first, its time free again (criterion 35)', async () => {
    const { page, world } = await site.visit(CHOSEN, {
      agent: 'Mozilla/5.0 (Linux; Android 11) Chrome/120.0 Mobile [FBAN/EMA;FBAV/400.0]',
    });
    await press(page, 'متابعة');
    await fillMe(page);
    await press(page, 'متابعة');
    await reads(page, 'افتح الصفحة في المتصفح');
    const href = await page.getByRole('link', { name: 'افتح في المتصفح' }).getAttribute('href');
    expect(href).toMatch(/^intent:\/\/yasmin\.localhost:\d+\/dr-2\/book\?.*scheme=http;/);
    expect(href).not.toContain(encodeURIComponent(HOLDER.name.given));
    await expect.poll(() => asked(world, 'DELETE /public/holds/:id').length).toBe(1);
    await look(page, 'book-in-app');
  });
});
