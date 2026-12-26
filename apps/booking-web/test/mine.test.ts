// Slice A-11a-05, part 2: «مواعيدي» on a phone (spec A-11a criteria 24, 27, 28, 36 to 39, 53, 59, 64;
// drawing `A11My`), on the built site against the stand-in API.
import type { MyAppointment, MyTurn } from '@shifa/contracts';
import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Browsed, look, reads, startBrowsing, words } from './browse.ts';
import { PLACE } from './fake-api.ts';
import {
  appointment,
  at,
  CHILD,
  dateOf,
  HOLDER,
  inMinutes,
  NEAREST,
  sessionOf,
  uuid,
  type World,
} from './fake-patient.ts';
import { turnOf } from './fake-turn.ts';

let site: Browsed;
beforeAll(async () => {
  site = await startBrowsing();
});
afterAll(() => site.close());

const press = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).click();
const asked = (world: World, line: string) => world.asked.filter((a) => a.line === line);
const of = (more: Partial<MyAppointment> = {}) => appointment(PLACE, more);
const mine =
  (...appointments: MyAppointment[]) =>
  (world: World) => {
    world.persons = [HOLDER, CHILD];
    world.session = sessionOf(world);
    world.appointments = appointments;
  };
const ONE = `/my#${uuid(100)}`;
const today = (number: number | null): Partial<MyAppointment> => ({
  startsAt: at(0, '23:50'),
  queue:
    number === null
      ? null
      : { date: dateOf(new Date()), shiftId: '09:00', number, expectedAt: at(0, '23:50') },
  changeUntil: null,
  allowed: ['cancel'],
});

describe('the way in and out', () => {
  it('proves the phone once, and the browser may be closed meanwhile', async () => {
    const { page, context, world } = await site.visit('/my');
    await reads(page, 'أثبت رقم هاتفك برسالة واتساب واحدة', '30 يومًا');
    await look(page, 'mine-signed-out');
    await page.getByLabel('رقم الهاتف الذي حجزت به').fill('0930 000 123');
    await press(page, 'متابعة');
    await reads(page, '482 915', 'تظهر مواعيدك حين تصل');
    expect(asked(world, 'POST /patient/sign-in')[0]?.body).toEqual({
      phone: '0930 000 123',
      privacyVersion: 1,
    });
    await look(page, 'mine-code');
    await page.close();
    world.persons = [HOLDER];
    world.appointments = [of()];
    world.signIn.next = 'open';
    const back = await context.newPage();
    await back.goto('/my');
    await reads(back, 'القادمة', HOLDER.name.given);
    expect(await back.evaluate(() => Object.keys(localStorage))).toEqual([]);
  });

  it('asks to take back an account that is being deleted (A-11b criterion 6)', async () => {
    const { page, world } = await site.visit('/my');
    await page.getByLabel('رقم الهاتف الذي حجزت به').fill('0930 000 123');
    await press(page, 'متابعة');
    await reads(page, '482 915');
    world.persons = [HOLDER];
    world.appointments = [of()];
    world.signIn = { state: 'verified', next: 'restore', deletesOn: at(9, '10:00') };
    await reads(page, 'حسابك في شفاء قيد الحذف');
    await look(page, 'mine-restore');
    world.lose.add('POST /patient/account/restore');
    await press(page, 'استعد حسابي');
    await reads(page, 'لم يصل');
    await press(page, 'استعد حسابي');
    await reads(page, 'القادمة', HOLDER.name.given);
    const sent = asked(world, 'POST /patient/account/restore').map((a) => a.body?.['commandId']);
    expect([sent.length, new Set(sent).size]).toEqual([2, 1]);
  });

  it('lists what is to come and what is over, of this clinic alone', async () => {
    const { page, world } = await site.visit('/my', {
      world: mine(
        of(),
        of({
          id: uuid(101),
          state: 'waiting_approval',
          startsAt: at(3, '09:15'),
          person: { id: CHILD.id, name: CHILD.name, relation: 'child' },
        }),
        of({ id: uuid(102), state: 'past', startsAt: at(-30, '10:00'), allowed: ['rebook'] }),
        of({ id: uuid(103), state: 'cancelled', startsAt: at(5, '10:00'), allowed: ['rebook'] }),
      ),
    });
    await reads(
      page,
      'القادمة',
      'مؤكد',
      'بانتظار العيادة',
      'السابقة والملغاة',
      'ملغى',
      'احجز مرة ثانية',
    );
    await look(page, 'mine-list');
    expect(site.api.seen.findLast((s) => s.line.includes('/patient/appointments'))?.line).toBe(
      'GET /patient/appointments?address=yasmin',
    );
    // The next booking begins with the same person; the address does not name them.
    await page
      .getByRole('link', { name: /احجز مرة ثانية/ })
      .first()
      .click();
    await reads(page, 'نوع الموعد');
    expect(page.url()).not.toContain(HOLDER.id);
    await press(page, '09:15');
    await press(page, 'متابعة');
    await expect
      .poll(() =>
        page
          .getByRole('button', { name: new RegExp(HOLDER.name.given) })
          .getAttribute('aria-pressed'),
      )
      .toBe('true');
    expect(world.appointments).toHaveLength(4);
  });

  it('names a number without an hour that has passed', async () => {
    const late = today(31);
    const { page } = await site.visit('/my', {
      world: mine(
        of({ ...late, queue: late.queue ? { ...late.queue, expectedAt: inMinutes(-90) } : null }),
      ),
    });
    await reads(page, 'اليوم');
    expect(await words(page)).toMatch(/دور .?31.? اليوم/);
    expect(await words(page)).not.toContain('نحو');
  });

  it('another account in another window: nothing of the first stays when this one is used', async () => {
    const { page, world } = await site.visit('/my', { world: mine(of()) });
    await reads(page, 'القادمة', HOLDER.name.given);
    world.persons = [CHILD];
    world.session = { ...sessionOf(world), phoneMasked: '+963 ••• ••• 456' };
    world.appointments = [];
    // Two windows side by side: neither is ever hidden, so only the focus tells.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await reads(page, 'لا مواعيد قادمة');
    expect(await words(page)).not.toContain(HOLDER.name.given);
  });

  it('the same account, looked at again: the older ones already read stay', async () => {
    const past = (n: number, given: string) =>
      of({
        id: uuid(n),
        state: 'past',
        startsAt: at(-n, '10:00'),
        allowed: ['rebook'],
        person: { ...of().person, name: { ...of().person.name, given } },
      });
    const { page, world } = await site.visit('/my', {
      world: (w) => {
        mine(past(110, 'رنا'))(w);
        w.morePast = 'older';
      },
    });
    await reads(page, 'رنا');
    world.appointments = [past(111, 'لينا')];
    world.morePast = null;
    await press(page, 'مواعيد أقدم');
    await reads(page, 'رنا', 'لينا');
    // The first page as the server answers it again, with one more to come after it.
    world.appointments = [past(110, 'رنا')];
    world.morePast = 'older';
    const before = site.api.seen.length;
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect.poll(() => site.api.seen.length).toBeGreaterThan(before + 1);
    await page.waitForTimeout(200);
    expect(await words(page)).toContain('لينا');
    expect(await page.getByRole('button', { name: 'مواعيد أقدم' }).count()).toBe(0);
  });

  it('says there are none, and leaves the device on the way out', async () => {
    const { page, world } = await site.visit('/my', { world: mine() });
    await reads(page, 'لا مواعيد قادمة', 'هاتفك');
    await look(page, 'mine-empty');
    await press(page, 'خروج');
    await page.getByRole('dialog').waitFor();
    await look(page, 'mine-sign-out');
    await page.getByRole('dialog').getByRole('button', { name: 'خروج' }).click();
    await reads(page, 'أثبت رقم هاتفك برسالة واتساب واحدة');
    expect(world.session).toBeNull();
  });
});

describe('one appointment', () => {
  it.each([
    ['confirmed', {}, ['مؤكد', 'تغيّره أو تلغيه بنفسك حتى', 'انقل الموعد', 'ألغِ الموعد']],
    [
      'late',
      { allowed: ['call', 'confirm', 'directions'] },
      ['التغيير الآن بالهاتف.', 'اتصل بالعيادة'],
    ],
    ['away', { unavailable: true, allowed: ['call'] }, ['العيادة غير متاحة', 'اتصل بالعيادة']],
    [
      'pending',
      { state: 'waiting_approval', decideBy: at(1, '07:30'), allowed: ['cancel'] },
      ['تنتظر موافقة العيادة.', 'ألغِ الطلب'],
    ],
    [
      'declined',
      { state: 'declined', reason: 'day_full', allowed: ['rebook'] },
      ['لم تقبل العيادة هذا الموعد.', 'اكتمل عدد المرضى', '10:30', 'كل الأوقات'],
    ],
    ['unanswered', { state: 'unanswered', allowed: ['rebook'] }, ['لم تؤكده العيادة.', '10:30']],
    [
      'by-clinic',
      { state: 'moved_by_clinic', movedByClinic: { from: at(1, '08:15'), at: at(0, '07:00') } },
      ['نقلت العيادة موعدك.', 'موعدك السابق:', '08:15', 'إن لم يناسبك الوقت الجديد'],
    ],
    [
      'move-wait',
      {
        move: {
          state: 'waiting',
          startsAt: at(3, '10:00'),
          decideBy: at(1, '07:30'),
          reason: null,
        },
        allowed: ['cancel'],
      },
      ['طلب النقل ينتظر موافقة العيادة.', 'وموعدك الحالي لك حتى ترد.'],
    ],
    [
      'move-no',
      {
        move: {
          state: 'declined',
          startsAt: at(3, '10:00'),
          decideBy: at(1, '07:30'),
          reason: 'doctor_unavailable',
        },
      },
      ['لم تقبل العيادة النقل.', 'الطبيب غير متاح', 'موعدك الحالي باقٍ كما هو.'],
    ],
    [
      'cancelled-by-clinic',
      { state: 'cancelled', endedBy: 'clinic', allowed: ['rebook'] },
      ['أُلغي الموعد.', 'ألغته العيادة.'],
    ],
  ] satisfies [string, Partial<MyAppointment>, string[]][])(
    'reads as it stands (state `%s`)',
    async (name, more: Partial<MyAppointment>, said) => {
      const { page } = await site.visit(ONE, {
        world: (w) => {
          mine(of(more))(w);
          if (more.allowed?.includes('rebook')) w.nearest = NEAREST;
        },
      });
      await reads(page, ...said);
      await look(page, `mine-${name}`);
    },
  );

  it('is cancelled once, however often the line is lost', async () => {
    const { page, world } = await site.visit(ONE, { world: mine(of()) });
    await press(page, 'ألغِ الموعد');
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    await look(page, 'mine-cancel');
    world.lose.add('POST /patient/appointments/:id/cancel');
    await dialog.getByRole('button', { name: 'ألغِ الموعد' }).click();
    await expect.poll(() => dialog.innerText()).toContain('لم يصل الرد.');
    await dialog.getByRole('button', { name: 'ألغِ الموعد' }).click();
    await reads(page, 'أُلغي الموعد.', 'وصل الإلغاء إلى العيادة.');
    await look(page, 'mine-cancelled');
    const ids = asked(world, 'POST /patient/appointments/:id/cancel').map(
      (a) => a.body?.['commandId'],
    );
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
  });

  it('says when it is too late to cancel', async () => {
    const { page, world } = await site.visit(ONE, { world: mine(of()) });
    await press(page, 'ألغِ الموعد');
    world.refuse.set('POST /patient/appointments/:id/cancel', { status: 409, code: 'too_late' });
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'ألغِ الموعد' }).click();
    await expect.poll(() => dialog.innerText()).toContain('انتهت مهلة التغيير من هنا.');
  });

  it('says to call when the clinic takes no change from here', async () => {
    const { page, world } = await site.visit(ONE, { world: mine(of()) });
    await press(page, 'ألغِ الموعد');
    world.refuse.set('POST /patient/appointments/:id/cancel', { status: 409, code: 'call_clinic' });
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'ألغِ الموعد' }).click();
    await expect.poll(() => dialog.innerText()).toContain('اتصل بالعيادة.');
  });

  it('is not found on another account', async () => {
    const { page } = await site.visit(ONE, { world: mine() });
    await reads(page, 'لا نجد هذا الموعد على حسابك.');
  });
});

describe('moving it', () => {
  it('goes to another time, at once', async () => {
    const { page, world } = await site.visit(ONE, { world: mine(of()) });
    await page.getByRole('link', { name: 'انقل الموعد' }).click();
    await reads(page, 'موعدك الآن', 'الوقت الجديد', 'يمكن نقل الموعد 3 مرات.');
    await press(page, '10:00');
    await reads(page, 'انقله إلى 10:00');
    await look(page, 'mine-move');
    world.refuse.set('POST /patient/appointments/:id/move', { status: 409, code: 'slot_taken' });
    await press(page, /انقله إلى/);
    await reads(page, 'حُجز هذا الوقت للتو. اختر وقتًا آخر.');
    await press(page, '10:15');
    await press(page, /انقله إلى/);
    await reads(page, 'نُقل موعدك.', '10:15');
    await look(page, 'mine-moved');
    const sent = asked(world, 'POST /patient/appointments/:id/move');
    expect(sent[1]?.body).toMatchObject({ startsAt: at(1, '10:15') });
    expect(sent[0]?.body?.['id']).not.toBe(sent[1]?.body?.['id']);
  });

  it('asks where the clinic approves, the old time kept (criterion 37)', async () => {
    const { page } = await site.visit(ONE, {
      world: (w) => {
        mine(of())(w);
        w.needsApproval = true;
      },
    });
    await page.getByRole('link', { name: 'انقل الموعد' }).click();
    await reads(page, 'توافق العيادة على الوقت الجديد أولًا.');
    await press(page, '10:00');
    await look(page, 'mine-move-ask');
    await press(page, /اطلب النقل/);
    await reads(page, 'طلب النقل ينتظر موافقة العيادة.');
  });
});

describe('the day itself (criterion 28)', () => {
  it('shows the numbers, and follows them by itself', async () => {
    const { page, world } = await site.visit(ONE, {
      world: (w) => {
        mine(of(today(31)))(w);
        w.turn = turnOf({ delayMinutes: 15 });
      },
    });
    await reads(page, 'اليوم، دورك 31', 'الآن', '24', 'أمامك نحو', 'العيادة متأخرة نحو 15 دقيقة');
    await look(page, 'mine-day');
    await press(page, 'ألغِ دوري');
    await page.getByRole('dialog').waitFor();
    await look(page, 'mine-day-cancel');
    await press(page, 'أبقِ الدور');
    if (world.turn) world.turn = { ...world.turn, state: 'called', now: 31, ahead: 0 };
    // Back in front: read at once.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await reads(page, 'نودي رقمك. توجّه إلى غرفة الطبيب.');
    await look(page, 'mine-called');
  });

  it.each([
    ['passed', ['فات رقمك', 'راجع الاستقبال.']],
    ['day_off', ['الطبيب غائب', 'اتصل بالعيادة لموعد جديد.']],
    ['cancelled', ['ملغى', 'ألغته العيادة.']],
  ] satisfies [MyTurn['state'], string[]][])(
    'says what became of the turn, and leaves the clinic’s number (state `%s`)',
    async (state, said) => {
      const { page } = await site.visit(ONE, {
        world: (w) => {
          mine(of(today(31)))(w);
          w.turn = turnOf({ state });
        },
      });
      await reads(page, ...said, 'اتصل بالعيادة');
      expect(await page.getByRole('button', { name: 'ألغِ دوري' }).count()).toBe(0);
      await look(page, `mine-turn-${state}`);
    },
  );

  it('says that the queue stands still for now, and goes on with it', async () => {
    const { page, world } = await site.visit(ONE, {
      world: (w) => {
        mine(of(today(31)))(w);
        w.turn = turnOf({ state: 'stopped', expectedAt: null });
      },
    });
    await reads(page, 'متوقف مؤقتًا', 'أوقفت العيادة الدور مؤقتًا.', 'اتصل بالعيادة', 'ألغِ دوري');
    await look(page, 'mine-turn-stopped');
    if (world.turn) world.turn = { ...world.turn, state: 'before_arrival' };
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await reads(page, 'أمامك نحو');
  });

  it('keeps the last numbers when the line is lost', async () => {
    const { page, world } = await site.visit(ONE, {
      world: (w) => {
        mine(of(today(31)))(w);
        const near = { now: 29, ahead: 1, aheadEstimated: false, expectedAt: inMinutes(10) };
        w.turn = turnOf({ ...near, state: 'waiting' });
      },
    });
    await reads(page, 'اقترب دورك', '29');
    world.down = true;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await reads(page, 'تعذّر تحديث الدور. نعيد المحاولة.', '29');
    expect(await words(page)).toContain('أمامك');
  });

  it('shows the last copy without the internet, and changes nothing', async () => {
    const { page, context } = await site.visit(ONE, { world: mine(of()) });
    await reads(page, 'مؤكد');
    await context.setOffline(true);
    await reads(page, 'هذه آخر نسخة وصلت في');
    expect(await page.getByRole('button', { name: 'ألغِ الموعد' }).isDisabled()).toBe(true);
    await look(page, 'mine-offline');
  });
});
