// «توثيق الأطباء» on admin web, on the fake API (slice A-11a-03; drawings `A11VerifyQueue` and
// `A11VerifyOne`; spec A-11a criteria 2 to 5, 48, 49, 63): the lists and the search, the papers opened
// one at a time and never by themselves once decided, the four decisions with what each asks, what
// another super admin did first, and a branch's place.
import { PlaceReview, VerificationQueue, VerificationReview } from '@shifa/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  openPage,
} from './a05d-support.ts';
import {
  adminBench,
  boxNamed,
  changeReview,
  LISTS,
  ONE_API,
  ONE_PAGE,
  PLACE_API,
  PLACE_REVIEW_PAGE,
  placeReview,
  QUEUE_PAGE,
  review,
  reviewPapers,
  SAME,
  stoppedReview,
  TWIN,
  verifiedReview,
} from './a11-admin-support.ts';
import { ago } from './a11-doctor-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

vi.mock('../src/public-page/maplibre-draw.ts', () => ({
  drawMap: () => ({ setPin: () => undefined, close: () => undefined }),
}));

const said = () => document.querySelector('main')?.textContent ?? '';
const links = () =>
  [...document.querySelectorAll<HTMLAnchorElement>('main a')].map((a) => [
    a.getAttribute('aria-label') ?? a.textContent.trim(),
    a.getAttribute('href'),
  ]);
const open = (start: Parameters<typeof adminBench>[0] = {}, path = ONE_PAGE) => {
  const bench = adminBench(start);
  return openPage(bench.api, path, 'admin').then(() => bench);
};
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(80);
};

afterEach(closePage);

it('the fixtures parse with the contracts', () => {
  for (const one of [
    review(),
    verifiedReview(),
    stoppedReview(),
    changeReview(),
    review({ sameLicence: [SAME] }),
  ])
    expect(VerificationReview.safeParse(one).error).toBeUndefined();
  expect(PlaceReview.safeParse(placeReview()).error).toBeUndefined();
  for (const items of Object.values(LISTS))
    expect(
      VerificationQueue.safeParse({
        counts: { waiting: 3, places: 1, licences: 2, all: 4 },
        items,
        next: null,
      }).error,
    ).toBeUndefined();
});

describe('the lists', () => {
  it('shows who waits, for how long, and the counts of every list', async () => {
    await open({}, QUEUE_PAGE);
    expect(said()).toContain('تنتظر المراجعة · 3');
    expect(said()).toContain('تراخيص تنتهي · 2');
    expect(said()).toContain('ينتظر منذ يومين و3 ساعات');
    expect(links()).toContainEqual(['راجع منى إبراهيم زيدان', ONE_PAGE]);
    // In the navigation of every admin page.
    expect(document.querySelector('nav a[aria-current="page"]')?.textContent).toContain(
      'توثيق الأطباء',
    );
  });

  it('keeps the list in the address, so back from a request returns to it', async () => {
    await open({}, `${QUEUE_PAGE}?list=places`);
    expect(links()).toContainEqual(['راجع فرع الشهباء', `${PLACE_REVIEW_PAGE}?list=places`]);
    expect(said()).toContain('العنوان ظاهر للمرضى قبل المراجعة');
  });

  it('an ending licence says in how many days', async () => {
    await open({}, `${QUEUE_PAGE}?list=licences`);
    expect(said()).toContain('بعد 10 أيام');
    expect(said()).toContain('بعد 26 يومًا');
  });

  it('looks for a name in a body, never in the address, from two letters', async () => {
    const bench = await open({}, `${QUEUE_PAGE}?list=all`);
    const look = async (name: string) => {
      await type(field(document.body, 'ابحث باسم الطبيب'), name);
      await flush(400);
      await flush(100);
    };
    await look('و');
    expect(bodiesOf(bench.api, '/platform/verifications/search')).toEqual([]);
    expect(said()).toContain('اكتب حرفين على الأقل.');
    await look('وليد');
    expect(bodiesOf(bench.api, '/platform/verifications/search')).toEqual([{ name: 'وليد' }]);
    expect(bench.api.requested.join(' ')).not.toContain(encodeURIComponent('وليد'));
    expect(said()).toContain('وليد حسن المصري');
    expect(said()).not.toContain('رنا سمير قباني');
    await look('سعاد');
    expect(said()).toContain('لا طبيب بهذا الاسم');
  });

  it('reads the next page with the cursor', async () => {
    const bench = adminBench();
    const cursor = `2026-12-20T09:00:00.000Z_${TWIN}`;
    bench.before = (path) =>
      path === '/platform/verifications' && !bench.api.requested.at(-1)?.includes('cursor')
        ? json(200, {
            counts: { waiting: 3, places: 0, licences: 0, all: 3 },
            items: LISTS.waiting.slice(0, 1),
            next: cursor,
          })
        : null;
    await openPage(bench.api, QUEUE_PAGE, 'admin');
    await press('أظهر المزيد');
    expect(bench.api.requested.at(-1)).toContain(encodeURIComponent(cursor));
    expect(said()).toContain('دلال محمد الأسعد');
    expect(hasButton(document, 'أظهر المزيد')).toBe(false);
  });

  it('a failed read is said and tried again', async () => {
    let fails = true;
    await open({ before: () => (fails ? errorAnswer(500, 'internal') : null) }, QUEUE_PAGE);
    fails = false;
    await press('أعد المحاولة');
    expect(said()).toContain('منى إبراهيم زيدان');
  });
});

describe('the papers', () => {
  it('opens the first that waits, and another only when it is asked for', async () => {
    const bench = await open();
    expect(bench.opened).toEqual(['identity?page=1']);
    await press('اعرض ترخيص المزاولة');
    expect(bench.opened).toEqual(['identity?page=1', 'licence?page=1']);
    expect(document.querySelector('[role="region"] img')?.getAttribute('src')).toMatch(/^blob:/);
    // Read here and kept nowhere: no link to it, nothing to download.
    expect(document.querySelector('main a[download]')).toBeNull();
  });

  it('of a request sent anew, names the new paper and opens it first', async () => {
    const bench = await open({
      review: review({
        kind: 'resent',
        decided: { at: ago(20), byName: 'رامي الحلبي' },
        papers: reviewPapers('in_review', { licence: { uploadedAt: ago(3) } }),
      }),
    });
    expect(bench.opened).toEqual(['licence?page=1']);
    expect(said().split('أُعيد إرسالها')).toHaveLength(2);
  });

  it('opens nothing by itself once decided', async () => {
    const bench = await open({ review: verifiedReview() });
    expect(bench.opened).toEqual([]);
    expect(said()).toContain('اختر ورقة لتقرأها هنا.');
    expect(said()).toContain('تُحذف');
  });

  it('turns the pages of a file, each asked for once', async () => {
    const bench = await open({
      review: review({ papers: reviewPapers('in_review', { identity: { pages: 2 } }) }),
    });
    expect(said()).toContain('الصفحة 1 من 2');
    expect(buttonNamed(document, 'الصفحة السابقة').disabled).toBe(true);
    await press('الصفحة التالية');
    expect(bench.opened).toEqual(['identity?page=1', 'identity?page=2']);
    expect(buttonNamed(document, 'الصفحة التالية').disabled).toBe(true);
  });

  it('comes closer and turns without asking again', async () => {
    const bench = await open();
    expect(buttonNamed(document, 'صغّر').disabled).toBe(true);
    await press('كبّر');
    await press('دوّر');
    const picture = document.querySelector<HTMLElement>('[role="region"] img');
    expect(picture?.style.transform).toContain('rotate(90deg)');
    expect(buttonNamed(document, 'صغّر').disabled).toBe(false);
    expect(bench.opened).toHaveLength(1);
  });

  it('says a paper deleted meanwhile, and one that did not come with another try', async () => {
    let status = 500;
    const bench = await open({
      before: (path) =>
        path.includes('/papers/') && status !== 200 ? errorAnswer(status, 'internal') : null,
    });
    expect(said()).toContain('تعذّر فتح الورقة.');
    status = 200;
    await press('أعد المحاولة');
    expect(bench.opened).toEqual(['identity?page=1']);
    status = 404;
    await press('اعرض شهادة الطب');
    expect(said()).toContain('حُذفت هذه الورقة.');
  });

  it('a deleted paper has nothing to open', async () => {
    await open({
      review: verifiedReview({
        papers: reviewPapers('accepted', { identity: { deletedAt: ago(1) } }),
      }),
    });
    expect(said()).toContain('حُذفت');
    expect(hasButton(document, 'اعرض الهوية')).toBe(false);
  });
});

describe('the decisions', () => {
  it('sends papers back, each with a note', async () => {
    const bench = await open();
    await press('أعد ورقة');
    // The one being read is marked.
    await type(field(document.body, 'ملاحظة عن الهوية يقرؤها الطبيب'), 'صوّر الوجهين');
    await click(boxNamed('أعد ترخيص المزاولة'));
    await press('أعدها إلى الطبيب');
    expect(said()).toContain('اكتب ملاحظة لكل ورقة تعيدها.');
    expect(bodiesOf(bench.api, `${ONE_API}/return`)).toEqual([]);
    await type(field(document.body, 'ملاحظة عن ترخيص المزاولة يقرؤها الطبيب'), 'الرقم غير مقروء');
    await press('أعدها إلى الطبيب');
    expect(bodiesOf(bench.api, `${ONE_API}/return`)).toMatchObject([
      {
        expectVersion: 1,
        papers: [
          { kind: 'identity', note: 'صوّر الوجهين' },
          { kind: 'licence', note: 'الرقم غير مقروء' },
        ],
      },
    ]);
    expect(said()).toContain('أُعيدت الأوراق إلى الطبيب.');
    expect(hasButton(document, 'وافق')).toBe(false);
  });

  it('approves with the specialty the reviewer set', async () => {
    const bench = await open();
    await press('وافق');
    expect(dialog().textContent).toContain('تُحذف صورة الهوية بعد 30 يومًا.');
    await chooseOption(dialog(), 'الاختصاص الذي يراه المرضى', 'أسنان');
    await press('وثّق الحساب', dialog());
    expect(bodiesOf(bench.api, `${ONE_API}/approve`)).toMatchObject([
      { expectVersion: 1, specialty: 'dental' },
    ]);
    expect(noDialog()).toBe(true);
    expect(said()).toContain('وُثّق الحساب.');
    // The answer is what is shown: nothing is read, or logged as read, again.
    expect(bench.api.calls.filter((c) => c === `GET /api${ONE_API}`)).toHaveLength(1);
    expect(hasButton(document, 'أوقف ظهوره')).toBe(true);
  });

  it('refuses a request with a reason, then opens it again', async () => {
    const bench = await open();
    await press('أوقف الطلب');
    expect(dialog().textContent).toContain('لمن ليس طبيبًا');
    expect(buttonNamed(dialog(), 'أوقف الطلب').disabled).toBe(true);
    await type(field(dialog(), 'السبب'), ' ليس طبيبًا ');
    await press('أوقف الطلب', dialog());
    expect(bodiesOf(bench.api, `${ONE_API}/stop`)).toMatchObject([
      { expectVersion: 1, reason: 'ليس طبيبًا' },
    ]);
    expect(said()).toContain('بقرار من رامي الحلبي.');
    expect(said()).toContain('السبب: ليس طبيبًا');
    await press('أعد الفتح');
    await type(field(dialog(), 'السبب'), 'أرسل ما يثبت');
    await press('أعد الفتح', dialog());
    expect(bodiesOf(bench.api, `${ONE_API}/reopen`)).toMatchObject([{ expectVersion: 2 }]);
    expect(said()).toContain('فُتح الحساب من جديد.');
  });

  it('stopping a verified doctor names the clinics and the bookings that stay', async () => {
    await open({ review: verifiedReview({ onlineBookings: 4 }) });
    await press('أوقف ظهوره');
    expect(dialog().textContent).toContain('يعمل في عيادة واحدة');
    expect(dialog().textContent).toContain('4 مواعيد محجوزة تبقى عند العيادة.');
  });

  it('a change shows the old value beside the new one, and only its paper waits', async () => {
    const bench = await open({ review: changeReview() });
    expect(document.querySelector('del')?.textContent).toBe('منى إبراهيم زيدان');
    expect(said()).toContain('طلب الطبيب تغيير بياناته.');
    expect(bench.opened).toEqual(['identity?page=1']);
    for (const name of ['وافق', 'أعد ورقة', 'أوقف ظهوره'])
      expect(hasButton(document, name)).toBe(true);
  });

  it('a change sent back asks for no decision', async () => {
    const back = changeReview();
    const [identity, ...others] = back.papers;
    await open({
      review: {
        ...back,
        papers: [
          { ...identity, state: 'returned', note: 'غير مقروءة' } as (typeof back.papers)[number],
          ...others.map((p) => ({ ...p, state: 'in_review' as const })),
        ],
      },
    });
    expect(hasButton(document, 'وافق')).toBe(false);
    expect(hasButton(document, 'أوقف ظهوره')).toBe(true);
  });

  it('says that a colleague has it open, and another account with the same licence', async () => {
    await open({
      review: review({ openedBy: { name: 'سلوى الشامي', since: ago(0.07) }, sameLicence: [SAME] }),
    });
    expect(said()).toContain('الطلب مفتوح عند سلوى الشامي منذ 4 دقائق.');
    expect(said()).toContain('لحساب آخر.');
    expect(links()).toContainEqual(['افتح حساب منى الزيدان', `/verification/${TWIN}`]);
  });
});

describe('a decision that did not count', () => {
  it('names who decided first and shows the state now', async () => {
    const bench = adminBench();
    bench.before = (path) => {
      if (path !== `${ONE_API}/approve`) return null;
      bench.review = verifiedReview({ version: 2 });
      return json(409, {
        error: {
          code: 'already_decided',
          message: 'x',
          requestId: 'r',
          decided: { at: ago(0.1), byName: 'سلوى الشامي' },
        },
      });
    };
    await openPage(bench.api, ONE_PAGE, 'admin');
    await press('وافق');
    await press('وثّق الحساب', dialog());
    await flush(150);
    expect(noDialog()).toBe(true);
    expect(said()).toContain('سبقك قرار آخر.');
    expect(said()).toContain('القرار من سلوى الشامي');
    expect(hasButton(document, 'وافق')).toBe(false);
  });

  it('an old page is read again before deciding', async () => {
    const bench = await open();
    bench.review = review({ version: 2 });
    await press('وافق');
    await press('وثّق الحساب', dialog());
    await flush(150);
    expect(said()).toContain('تغيّر هذا الطلب للتو.');
    await press('وافق');
    await press('وثّق الحساب', dialog());
    expect(bodiesOf(bench.api, `${ONE_API}/approve`).at(-1)).toMatchObject({ expectVersion: 2 });
  });

  it('a lost answer keeps the question, and pressing again is the same decision', async () => {
    let lost = true;
    const bench = await open({
      before: (path) => {
        if (path === `${ONE_API}/approve` && lost) throw new TypeError('network');
        return null;
      },
    });
    await press('وافق');
    await press('وثّق الحساب', dialog());
    expect(dialog().textContent).toContain('لم يصل الرد.');
    lost = false;
    await press('وثّق الحساب', dialog());
    const ids = bodiesOf(bench.api, `${ONE_API}/approve`).map(
      (b) => (b as { commandId: string }).commandId,
    );
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
    expect(said()).toContain('وُثّق الحساب.');
  });

  it('an unknown request is said, with the way back', async () => {
    await open({ before: (path) => (path === ONE_API ? errorAnswer(404, 'not_found') : null) });
    expect(said()).toContain('لا طلب بهذا العنوان');
    expect(links()).toContainEqual(['ارجع إلى القائمة', QUEUE_PAGE]);
  });
});

describe('a branch’s place', () => {
  it('shows what changed and who changed it, and takes the answer', async () => {
    const bench = await open({}, PLACE_REVIEW_PAGE);
    expect(document.querySelector('del')?.textContent).toBe('حلب، الشهباء، شارع النيل');
    expect(said()).toContain('تغيّر مكانه');
    expect(said()).toContain('هالة النجار');
    await press('العنوان صحيح');
    expect(bodiesOf(bench.api, `${PLACE_API}/check`)).toMatchObject([
      { expectVersion: 4, ok: true },
    ]);
    expect(said()).toContain('كُتب في صفحة الفرع أن العنوان صحيح.');
    expect(hasButton(document, 'العنوان صحيح')).toBe(false);
  });

  it('goes back with a note only', async () => {
    const bench = await open({}, PLACE_REVIEW_PAGE);
    await press('أعده بملاحظة');
    expect(buttonNamed(document, 'أرسل الملاحظة').disabled).toBe(true);
    await type(field(document.body, 'ما الذي يصححه المالك؟'), 'الدبوس في شارع آخر');
    await press('أرسل الملاحظة');
    expect(bodiesOf(bench.api, `${PLACE_API}/check`)).toMatchObject([
      { ok: false, note: 'الدبوس في شارع آخر' },
    ]);
    expect(said()).toContain('أُعيد بملاحظة: «الدبوس في شارع آخر».');
  });

  it('a first check has nothing struck through, and no pin is said', async () => {
    await open(
      {
        place: placeReview({
          before: null,
          after: { address: 'حلب، السليمانية', landmark: null, pin: null },
        }),
      },
      PLACE_REVIEW_PAGE,
    );
    expect(document.querySelector('del')).toBeNull();
    expect(said()).toContain('العنوان كما يراه المرضى');
    expect(said()).toContain('لا دبوس');
  });
});
