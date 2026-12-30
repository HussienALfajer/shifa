// Slice A-11b-06: «احذف حسابك في شفاء» on a phone (spec A-11b criteria 6, 69; drawing `A11bDelete`), on the
// built site against the stand-in API, and the way back for whoever changed their mind.
import type { Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Browsed, look, reads, startBrowsing, type Visiting, words } from './browse.ts';
import {
  asksYear,
  DELETES_ON,
  type Deletable,
  provenByClinic,
  provenWith,
} from './fake-deletion.ts';
import { HOLDER, sessionOf, type World } from './fake-patient.ts';
import { asked, press } from './steps.ts';

const START = 'POST /public/account-deletion';
const CONFIRM = `${START}/:id/confirm`;
const PLATFORM = { clinic: null } as const;

let site: Browsed;
beforeAll(async () => {
  site = await startBrowsing();
});
afterAll(() => site.close());

const open = (more: Visiting = {}) => site.visit('/delete-account', { ...PLATFORM, ...more });
async function toCode(page: Page) {
  await page.getByLabel('رقم الهاتف').fill('0930 000 123');
  await press(page, 'تابع');
  await reads(page, 'أثبت أن الرقم لك');
}
/** The link to WhatsApp leads out of the test: pressed without following it. */
async function pressWhatsApp(page: Page, name: string) {
  const link = page.getByRole('link', { name });
  await link.evaluate((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
    });
  });
  await link.click();
}
/** The number is proven, and the server knows what comes next. */
async function proven(read: Deletable['read'], more: Visiting = {}) {
  const visit = await open(more);
  await toCode(visit.page);
  visit.world.deletion.read = read;
  return visit;
}
const back = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

describe('where the page is', () => {
  it('reads with scripts off, at the platform’s own name alone', async () => {
    const { page } = await open();
    const html = await (await page.request.get('/delete-account')).text();
    expect(html).toContain('احذف حسابك في شفاء');
    expect(html).toContain('يحتاج متصفحًا يشغّل البرامج');
    const { page: other } = await site.visit('/');
    expect((await other.goto('/delete-account'))?.status()).toBe(404);
  });

  it('asks the API from there and from no clinic’s address, and nothing of a clinic from there', async () => {
    const statuses = (page: Page, lines: string[]) =>
      page.evaluate(
        (all) =>
          Promise.all(
            all.map(async (line) => {
              const [method = '', path = ''] = line.split(' ');
              return (await fetch(`/api${path}`, { method })).status;
            }),
          ),
        lines,
      );
    const ID = '00000000-0000-4000-8000-000000000001';
    const own = [START, `GET /public/account-deletion/${ID}`, `${START}/${ID}/confirm`];
    const { page: clinics, world } = await site.visit('/');
    expect(await statuses(clinics, own)).toEqual([404, 404, 404]);
    expect(world.asked).toEqual([]);
    const { page, world: next } = await open();
    const others = ['GET /patient/session', 'GET /patient/appointments', `GET /public/holds/${ID}`];
    expect(await statuses(page, [...others, `GET /public/account-deletion/${ID}/plan`])).toEqual([
      404, 404, 404, 404,
    ]);
    expect(next.asked).toEqual([]);
    expect(await statuses(page, own)).toEqual([201, 200, 200]);
  });
});

describe('proving the number', () => {
  it('says what goes, what stays and how to change one’s mind, then asks for the number', async () => {
    const { page, world } = await open();
    await reads(
      page,
      'احذف حسابك في شفاء',
      'بعد 14 يومًا',
      'تبقى ملفاتك عند العيادات',
      'تتراجع خلال 14 يومًا بأن تدخل برقمك',
    );
    expect(await page.getByRole('button', { name: 'تابع' }).isDisabled()).toBe(true);
    await look(page, 'delete-start');
    await page.getByLabel('رقم الهاتف').fill('٠٩٣٠ ٠٠٠ ١٢٣');
    await press(page, 'تابع');
    await reads(page, 'K7M 4PX', 'أطلب حذف حسابي في شفاء: K7M4PX');
    expect(asked(world, START).map((a) => Object.keys(a.body ?? {}))).toEqual([['phone']]);
    await look(page, 'delete-code');
    const link = page.getByRole('link', { name: 'افتح واتساب وأرسل' });
    expect(decodeURIComponent((await link.getAttribute('href')) ?? '')).toBe(
      'https://wa.me/963930000199?text=أطلب حذف حسابي في شفاء: K7M4PX',
    );
    // The number is in no address of ours; the port of this run is a chance number and may hold it.
    const here = new URL(page.url());
    expect(here.href.slice(here.origin.length)).toBe('/delete-account');
  });

  it('waits for the message, also through a closed page, and goes on by itself', async () => {
    const { page, context, world } = await open();
    await toCode(page);
    await pressWhatsApp(page, 'افتح واتساب وأرسل');
    await reads(page, 'ننتظر رسالتك', 'من واتساب الرقم 0930 000 123');
    await look(page, 'delete-wait');
    await page.close();
    const again = await context.newPage();
    await again.goto('/delete-account');
    await reads(again, 'ننتظر رسالتك');
    world.deletion.read = provenWith(4);
    await back(again);
    await reads(again, 'والمواعيد القادمة؟');
  });

  it('is proven at a reception that is not told what for', async () => {
    const { page, world } = await open();
    await toCode(page);
    await press(page, 'ليس عندي واتساب');
    await reads(page, 'أرِ هذا الرمز للاستقبال', '7Q2 M8D', 'لا يرى الموظف أنك تحذف حسابك');
    expect(await page.getByRole('img', { name: 'رمز إثبات الرقم في الاستقبال' }).count()).toBe(1);
    await look(page, 'delete-claim');
    await press(page, 'رجوع');
    await reads(page, 'أثبت أن الرقم لك');
    await press(page, 'ليس عندي واتساب');
    await reads(page, '7Q2 M8D');
    world.deletion.read = provenWith(0);
    await back(page);
    await reads(page, 'تأكيد الحذف');
  });

  it('offers the reception when WhatsApp is down, and asks for the code the same way again', async () => {
    const { page, world } = await open({
      world: (w) => {
        w.refuse.set(START, { status: 503, code: 'verification_down' });
        w.deletion.claimFor = 0;
      },
    });
    await page.getByLabel('رقم الهاتف').fill('0930 000 123');
    await press(page, 'تابع');
    await reads(page, 'إثبات الرقم غير متاح الآن');
    await look(page, 'delete-down');
    await press(page, 'أظهر رمز الاستقبال');
    await reads(page, 'انتهت مدة الرمز.', 'يصلح الرمز 10 دقائق.');
    await look(page, 'delete-expired');
    world.deletion.claimFor = 10;
    await press(page, 'رمز جديد');
    await reads(page, '7Q2 M8D');
    expect(asked(world, START).map((a) => a.body?.['way'])).toEqual([
      undefined,
      'reception',
      'reception',
    ]);
  });

  it.each([
    ['hidden_number', 'لم يصلنا رقمك من واتساب.', 'delete-hidden'],
    ['wrong_sender', 'وصلت الرسالة من رقم آخر.', 'delete-other'],
  ] as const)('says that the message did not settle it: %s', async (state, said, name) => {
    const { page } = await proven({ state, next: null });
    await pressWhatsApp(page, 'افتح واتساب وأرسل');
    await reads(page, said, 'أظهر رمز الاستقبال');
    await look(page, name);
    await press(page, 'غيّر الرقم');
    await reads(page, 'احذف حسابك في شفاء');
  });

  it('ends an old code, and says when there were too many', async () => {
    const { page, world } = await proven({ state: 'expired', next: null });
    await reads(page, 'انتهت مدة الرمز.');
    world.refuse.set(START, {
      status: 429,
      code: 'rate_limited',
      more: { until: new Date(Date.now() + 3_600_000).toISOString() },
    });
    await press(page, 'رمز جديد');
    await reads(page, 'محاولات كثيرة من هذا الجهاز.');
    await look(page, 'delete-many');
    await press(page, 'رمز جديد');
    await reads(page, 'K7M 4PX');
  });
});

describe('whose account it is', () => {
  it('asks the birth year, three times, then sends to a reception with an identity paper', async () => {
    const { page, world } = await proven(asksYear());
    await reads(page, 'سؤال أخير قبل الحذف');
    await look(page, 'delete-birth');
    await press(page, 'تابع');
    await reads(page, 'اكتب السنة بأربعة أرقام.');
    const year = page.getByLabel('سنة ميلادك');
    await year.fill('1979');
    await press(page, 'تابع');
    await reads(page, 'بقيت لك محاولتان');
    await year.fill('1980');
    await press(page, 'تابع');
    await reads(page, 'غير مطابقة. بقيت لك محاولة واحدة');
    await look(page, 'delete-birth-wrong');
    await year.fill('1981');
    await press(page, 'تابع');
    await reads(page, 'يلزم أن تمرّ بالاستقبال', 'لم نستطع التأكد أن الحساب لك.');
    await look(page, 'delete-stop');
    await press(page, 'أظهر رمز الاستقبال');
    await reads(page, '7Q2 M8D');
    expect(asked(world, `${START}/:id/identity-claim`)).toHaveLength(1);
    world.deletion.read = provenWith(1);
    await back(page);
    await reads(page, 'لكم موعد قادم واحد.');
  });

  it('is told to come tomorrow after three papers that did not match', async () => {
    const { page, world } = await proven({ ...asksYear(), next: 'reception', attemptsLeft: 0 });
    await reads(page, 'يلزم أن تمرّ بالاستقبال');
    world.refuse.set(`${START}/:id/identity-claim`, { status: 409, code: 'claim_stopped' });
    await press(page, 'أظهر رمز الاستقبال');
    await reads(page, 'لم تتطابق البيانات ثلاث مرات. حاول غدًا.');
  });

  it('says that there is no account only once the number is proven', async () => {
    const { page, world } = await open();
    await toCode(page);
    expect(await words(page)).not.toMatch(/لا حساب/);
    world.deletion.read = { state: 'verified', next: 'no_account' };
    await back(page);
    await reads(page, 'لا حساب على هذا الرقم', 'الرقم 0930 000 123 مثبت لك');
    await look(page, 'delete-none');
    await press(page, 'جرّب رقمًا آخر');
    await reads(page, 'احذف حسابك في شفاء');
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
  });
});

describe('deleting', () => {
  it('asks what to do with the appointments, and says the day it goes', async () => {
    const { page, world } = await proven(provenWith(4));
    await reads(page, 'لكم 4 مواعيد قادمة.', 'ماذا نفعل بها؟');
    await look(page, 'delete-appointments');
    await page.getByRole('radio', { name: /ألغِ ما يمكن إلغاؤه/ }).click();
    await press(page, 'احذف حسابي');
    await reads(page, 'بدأ الحذف', 'يُحذف حسابك يوم 6/1/2027.', 'فادخل برقمك قبل ذلك اليوم');
    await look(page, 'delete-done');
    expect(asked(world, CONFIRM).map((a) => a.body?.['appointments'])).toEqual(['cancel']);
    // Nothing of the person stays, and coming back says the same.
    expect(await page.evaluate(() => localStorage.getItem('shifa.deletion'))).toContain(
      '"phone":""',
    );
    await page.reload();
    await reads(page, 'يُحذف حسابك يوم 6/1/2027.');
  });

  it('waits a day after a clinic’s word, also in a closed browser, then asks again', async () => {
    const { page, context, world } = await proven(provenByClinic(2));
    await reads(page, 'لكم موعدان قادمان.', 'مواعيد العيادة التي أكدت رقمك وحدها');
    await look(page, 'delete-one-clinic');
    await press(page, 'احذف حسابي');
    await reads(
      page,
      'طلب الحذف ينتظر',
      'إن استُعمل الحساب قبل ذلك توقف الطلب',
      'لا يبدأ الحذف وحده',
    );
    await look(page, 'delete-held');
    // The number stays on nobody's computer for a day, only what the browser goes on with.
    expect(await page.evaluate(() => localStorage.getItem('shifa.deletion'))).toContain(
      '"phone":""',
    );
    await page.close();
    const again = await context.newPage();
    // Longer than an unfinished deletion is kept.
    await again.clock.setFixedTime(new Date(Date.now() + 25 * 3_600_000));
    world.deletion.read = provenByClinic(2);
    await again.goto('/delete-account');
    await press(again, 'احذف حسابي');
    await reads(again, 'بدأ الحذف');
    expect(asked(world, CONFIRM)).toHaveLength(2);
  });

  it('says that the account was used meanwhile, and how its holder goes on', async () => {
    const { page } = await proven({ state: 'verified', next: 'stopped' });
    await reads(page, 'توقف طلب الحذف', 'لم يُحذف شيء.');
    await look(page, 'delete-refused');
    await press(page, 'أثبت الرقم من واتساب');
    await reads(page, 'احذف حسابك في شفاء');
  });

  it('begins again once the account was kept meanwhile', async () => {
    const { page } = await proven({ state: 'verified', next: 'done', deletion: null });
    await reads(page, 'احذف حسابك في شفاء');
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
  });

  it('may be left before anything was asked', async () => {
    const { page, world } = await proven(provenWith(0));
    await reads(page, 'لا مواعيد قادمة لكم. يُحذف الحساب بعد 14 يومًا.');
    await look(page, 'delete-confirm');
    await press(page, 'تراجع');
    await reads(page, 'احذف حسابك في شفاء');
    expect(asked(world, CONFIRM)).toEqual([]);
  });

  it('sends the same command again after a request that did not arrive', async () => {
    const { page, world } = await proven(provenWith(0));
    await reads(page, 'تأكيد الحذف');
    world.refuse.set(CONFIRM, { status: 500, code: 'internal' });
    await press(page, 'احذف حسابي');
    await reads(page, 'لم يبدأ الحذف', 'لم يتغير شيء في حسابك.');
    await look(page, 'delete-failed');
    await press(page, 'أعد المحاولة');
    await reads(page, 'بدأ الحذف');
    const ids = asked(world, CONFIRM).map((a) => a.body?.['commandId']);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
  });

  it('never says that nothing changed when it cannot know', async () => {
    const { page, world } = await proven(provenWith(0));
    await reads(page, 'تأكيد الحذف');
    world.down = true;
    await press(page, 'احذف حسابي');
    await reads(page, 'لم يصل الرد', 'لا نعرف إن بدأ الحذف.');
    expect(await words(page)).not.toContain('لم يتغير شيء');
    await look(page, 'delete-unsure');
    world.down = false;
    world.lose.add(CONFIRM);
    // Done, and its answer lost: the page asks and learns it.
    await press(page, 'أعد المحاولة');
    await reads(page, 'بدأ الحذف');
  });
});

describe('at the size of a small phone and in another browser', () => {
  it('fits 320 pixels, and shows a computer the code to scan', async () => {
    const { page } = await open({ width: 320 });
    await reads(page, 'احذف حسابك في شفاء');
    await look(page, 'delete-start-small');
    const computer = await open({ width: 1280, agent: 'Mozilla/5.0 (X11; Linux x86_64)' });
    await toCode(computer.page);
    await reads(computer.page, 'امسح الرمز بهاتفك');
    await look(computer.page, 'delete-code-computer');
  });
});

describe('changing one’s mind on the web', () => {
  const deleting = (world: World) => {
    world.persons = [HOLDER];
    world.deletesOn = DELETES_ON;
    world.signIn = { state: 'verified', next: 'restore', deletesOn: DELETES_ON };
  };
  it('signs in with the number and keeps the account', async () => {
    const { page, world } = await site.visit('/my', { world: deleting });
    await page.getByLabel('رقم الهاتف الذي حجزت به').fill('0930 000 123');
    await press(page, 'متابعة');
    await reads(
      page,
      'حسابك في شفاء قيد الحذف',
      'يُحذف نهائيًا يوم 6/1/2027.',
      'ما عدا المواعيد التي أُلغيت',
    );
    await look(page, 'restore');
    world.refuse.set('POST /patient/account/restore', { status: 500, code: 'internal' });
    await press(page, 'استعد حسابي');
    await reads(page, 'لم يصل الرد.');
    await press(page, 'استعد حسابي');
    await reads(page, 'لا مواعيد قادمة');
    const ids = asked(world, 'POST /patient/account/restore').map((a) => a.body?.['commandId']);
    expect(new Set(ids).size).toBe(1);
  });

  it('finds it again on a device still signed in, and leaves it to be deleted', async () => {
    const { page, world } = await site.visit('/my', {
      world: (w) => {
        deleting(w);
        w.session = sessionOf(w);
      },
    });
    await reads(page, 'حسابك في شفاء قيد الحذف');
    await press(page, 'أبقِ الحذف');
    await reads(page, 'أثبت رقم هاتفك برسالة واتساب واحدة');
    expect(world.session).toBeNull();
    expect(asked(world, 'POST /patient/account/restore')).toEqual([]);
  });
});
