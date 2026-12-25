// Slice A-11a-05: a booking is never made twice, and a shared phone keeps nobody's account (the
// reviews' findings), on the built site against the stand-in API.
import { request } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Browsed, reads, startBrowsing, words } from './browse.ts';
import { PLACE } from './fake-api.ts';
import { appointment, at, CHILD, HOLDER, sessionOf, uuid } from './fake-patient.ts';
import { asked, CHOSEN, DOCTOR, fillMe, known, press, toCode, toReview } from './steps.ts';

let site: Browsed;
beforeAll(async () => {
  site = await startBrowsing();
});
afterAll(() => site.close());

const LOOK_UP = 'GET /patient/appointments/:id';
const busy = { status: 503, code: 'unavailable' };
type Visit = Awaited<ReturnType<Browsed['visit']>>;
/** Booked, and the answer lost on the way. */
async function sentAndLost(): Promise<Visit> {
  const visit = await site.visit(CHOSEN, { world: known });
  await toReview(visit.page);
  visit.world.lose.add('POST /patient/bookings');
  await press(visit.page, 'أكّد الحجز');
  await reads(visit.page, 'لم يصل الرد.');
  return visit;
}

describe('a booking whose answer was lost', () => {
  it('is found when its patient goes back to change something', async () => {
    const { page, world } = await sentAndLost();
    await press(page, 'رجوع');
    await reads(page, 'لمن الموعد؟');
    await press(page, new RegExp(CHILD.name.given));
    await press(page, 'متابعة');
    await reads(page, 'تم الحجز', HOLDER.name.given);
    expect(world.appointments).toHaveLength(1);
  });

  it('is found when its time runs out, once the line is back', async () => {
    const { page, world } = await sentAndLost();
    world.hold = null;
    await page.evaluate(() => {
      const draft = JSON.parse(localStorage.getItem('shifa.booking') ?? '{}') as {
        hold: { until: string };
      };
      draft.hold.until = new Date(Date.now() + 1500).toISOString();
      localStorage.setItem('shifa.booking', JSON.stringify(draft));
    });
    world.refuse.set(LOOK_UP, busy);
    await page.reload();
    await reads(page, 'تعذّر فتح الصفحة');
    await press(page, 'أعد المحاولة');
    await reads(page, 'تم الحجز');
    expect(world.appointments).toHaveLength(1);
  });

  it('is found from another link too', async () => {
    const { page, world } = await sentAndLost();
    await page.goto(CHOSEN.replace(/&at=.*/, ''));
    await reads(page, 'تم الحجز');
    expect(asked(world, 'POST /patient/bookings')).toHaveLength(1);
  });

  it('goes on as before when it was not booked', async () => {
    const { page, world } = await sentAndLost();
    world.appointments = [];
    world.hold = null;
    await page.reload();
    await reads(page, 'انتهى وقت الحجز');
    await press(page, 'كل الأوقات');
    await reads(page, `احجز عند ${DOCTOR}`);
  });
});

it('leaves the result as it is when the time it was held for has passed', async () => {
  const { page } = await site.visit(CHOSEN, {
    world: (w) => {
      known(w);
      w.optIn = true;
      w.holdFor = 0.2;
    },
  });
  await toReview(page);
  await press(page, 'أكّد الحجز');
  await reads(page, 'تم الحجز', 'ليصلك التذكير');
  await page.waitForTimeout(12_500);
  await reads(page, 'تم الحجز', 'ليصلك التذكير');
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});

it('asks for the phone again when the time changes while the code is waited for', async () => {
  const { page, world } = await site.visit(CHOSEN);
  await toCode(page);
  await press(page, 'غيّر الموعد');
  await press(page, '10:00');
  await press(page, 'متابعة');
  await reads(page, 'رقم هاتفك');
  await press(page, 'متابعة');
  await reads(page, 'أثبت رقم هاتفك');
  expect(asked(world, 'POST /patient/sign-in')).toHaveLength(2);
  // The time chosen last is the one held.
  const holds = asked(world, 'POST /public/holds').map((a) => a.body?.['startsAt']);
  expect(holds).toEqual([at(1, '09:30'), at(1, '10:00')]);
});

it('goes on when the birth year’s answer was lost and the account is open', async () => {
  const { page, world } = await site.visit(CHOSEN, { world: (w) => (w.persons = [HOLDER]) });
  await toCode(page);
  world.signIn.next = 'birth_year';
  await page.getByLabel('سنة الميلاد').fill('1984');
  world.session = sessionOf(world);
  world.refuse.set('POST /patient/sign-in/:id/birth-year', { status: 410, code: 'expired' });
  await press(page, 'متابعة');
  await reads(page, 'راجع ثم أكّد');
});

describe('a shared phone', () => {
  const ONE = `/my#${uuid(100)}`;
  const mine = (w: Visit['world']) => {
    known(w);
    w.appointments = [appointment(PLACE)];
  };

  it('is left only when the server says so', async () => {
    const { page, world } = await site.visit('/my', { world: mine });
    await press(page, 'خروج');
    world.refuse.set('DELETE /patient/session', busy);
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'خروج' }).click();
    await expect.poll(() => dialog.innerText()).toContain('لم يصل الرد.');
    await dialog.getByRole('button', { name: 'خروج' }).click();
    await reads(page, 'أثبت رقم هاتفك برسالة واتساب واحدة');
  });

  it('shows the next account nothing of the last one', async () => {
    const { page, world } = await site.visit('/my', { world: mine });
    await reads(page, HOLDER.name.given);
    world.session = null;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await reads(page, 'أثبت رقم هاتفك برسالة واتساب واحدة');
    await page.getByLabel('رقم الهاتف الذي حجزت به').fill('0930 000 124');
    await press(page, 'متابعة');
    await reads(page, '482 915');
    world.lose.add('GET /patient/appointments');
    world.signIn.next = 'open';
    await reads(page, 'تعذّر فتح الصفحة');
    expect(await words(page)).not.toContain(HOLDER.name.given);
  });

  it('forgets the people of an account that was left in another tab', async () => {
    const { page, world } = await site.visit(CHOSEN, { world: known });
    await toReview(page);
    world.session = null;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await reads(page, 'لمن الموعد؟');
    expect(await words(page)).not.toContain(HOLDER.name.given);
    expect(await page.evaluate(() => localStorage.getItem('shifa.booking'))).not.toContain(
      HOLDER.id,
    );
  });

  it('keeps what was typed for an hour at most', async () => {
    const { page } = await site.visit(CHOSEN);
    await press(page, 'متابعة');
    await fillMe(page);
    await page.evaluate(() => {
      const draft = JSON.parse(localStorage.getItem('shifa.booking') ?? '{}') as { since: number };
      draft.since -= 61 * 60_000;
      localStorage.setItem('shifa.booking', JSON.stringify(draft));
    });
    await page.goto('/my');
    await reads(page, 'أثبت رقم هاتفك برسالة واتساب واحدة');
    expect(await page.evaluate(() => localStorage.getItem('shifa.booking'))).toBeNull();
  });

  it('moves an appointment the clinic changed meanwhile from what it is now', async () => {
    const { page, world } = await site.visit(ONE, { world: mine });
    await page.getByRole('link', { name: 'انقل الموعد' }).click();
    await press(page, '10:00');
    const [before] = world.appointments;
    if (!before) throw new Error('no appointment');
    world.appointments = [{ ...before, startsAt: at(3, '10:15'), updatedAt: at(0, '00:01') }];
    await press(page, /انقله إلى/);
    await reads(page, 'تغيّر الموعد', '10:15');
    await press(page, '10:00');
    await press(page, /انقله إلى/);
    await reads(page, 'نُقل موعدك.');
  });

  it('says when the rest of the past could not be read', async () => {
    const { page, world } = await site.visit('/my', {
      world: (w) => {
        known(w);
        w.appointments = [appointment(PLACE, { state: 'past', allowed: ['rebook'] })];
        w.morePast = 'next';
      },
    });
    await reads(page, 'السابقة والملغاة');
    world.lose.add('GET /patient/appointments');
    await press(page, 'مواعيد أقدم');
    await reads(page, 'تعذّر تحميل البقية.');
  });
});

it('reads no long body into memory and passes none of it on, sent without its length', async () => {
  const { page, world } = await site.visit('/dr-2');
  const { port, origin, host } = new URL(page.url());
  await new Promise((resolve, reject) => {
    const sent = request({
      ...{ host: '127.0.0.1', port, method: 'POST' },
      path: '/api/public/holds',
      // No length given: sent in pieces.
      headers: { host, origin, 'content-type': 'application/json', 'transfer-encoding': 'chunked' },
    });
    sent.on('response', (answer) => {
      resolve(answer.statusCode);
      sent.destroy();
    });
    sent.on('error', reject);
    for (let i = 0; i < 32; i += 1) sent.write('x'.repeat(64 * 1024));
    sent.end();
  });
  expect(asked(world, 'POST /public/holds').map((a) => a.body)).toEqual([undefined]);
});
