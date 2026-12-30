// Slice B-02-08, «حسابات تحتاج مراجعة» (spec B-02b criterion 9; design/screens/dental-plans/review,
// review-desk, review-none): what waits and why, for who charges; each row ends one way, by one person,
// and stays until the server said that it ended.
import { onlineManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { radioNamed as radio } from './a04-book-support.tsx';
import { dialog } from './a05d-support.ts';
import { buttonNamed, closePage, hasButton, openPage, routerOf } from './a06-support.ts';
import {
  AZAZ,
  BILL_ID,
  billOf,
  CLEANING_ID,
  DONE,
  openReviews,
  PRICELESS,
  PULLED,
  REVIEWS_API,
  ROWS,
  refuse,
  reviewsApi,
  rowsShown,
  UNDONE,
  VENEER_ID,
} from './b02-reviews-support.ts';
import { click, field, flush, type } from './render.tsx';
import { json } from './support.ts';

beforeEach(() => {
  vi.stubGlobal('print', vi.fn());
});
afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  onlineManager.setOnline(true);
  await closePage();
});

const words = (node: Element | null | undefined) =>
  (node?.textContent ?? '').replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(/\u00a0/g, ' ');
const page = () => words(document.body);
const said = (n: number) => words(rowsShown()[n]);
const press = async (label: string, root: ParentNode = document) => {
  await click(buttonNamed(root, label));
  await flush(100);
};

async function chooseTreatment(name: string): Promise<void> {
  await type(field(dialog(), 'العلاج'), name);
  await flush(60);
  const found = [...document.querySelectorAll('[role="option"]')].find((o) =>
    o.textContent.includes(name),
  );
  await click(must(found, name));
  await flush(60);
}

describe('the list', () => {
  it('says of each what it is, why it waits and how it ends', async () => {
    await openReviews(reviewsApi({ role: 'accountant', keys: ['billing.void'] }));
    expect(rowsShown()).toHaveLength(4);
    expect(said(0)).toContain('تاج زيركون، 46');
    expect(said(0)).toContain('أُنجز ولم يُحسب');
    expect(said(0)).toContain('أُنجز 12/01/2027، ولم يُضف إلى فاتورة.');
    expect(said(0)).toContain('مريضة تجريبية 1 · ملف 1042 · خطة «خطة شاملة»');
    expect(said(1)).toContain('علاج، 11');
    expect(said(1)).toContain('بلا سعر');
    expect(said(2)).toContain('محسوب ولم يُنجز');
    expect(said(2)).toContain('بعد صدور الفاتورة 2026-000398، وحسابه فيها 900 ل.ت.');
    expect(said(3)).toContain('لم يعد ممكنًا');
    expect(said(3)).toContain('محسوب في الفاتورة 2026-000405 بمبلغ 60 دولار.');
    for (const [n, label] of [
      [0, 'أضف 108 دولار إلى الحساب، تاج زيركون، 46'],
      [0, 'أبقه دون حساب، تاج زيركون، 46'],
      [1, 'ضع سعره وأضفه، علاج، 11'],
      [2, 'خفّض الفاتورة 900 ل.ت، حشوة ضوئية، 26'],
      [2, 'أبق الحساب كما هو، حشوة ضوئية، 26'],
      [3, 'خفّض الفاتورة 60 دولار، معالجة لبّية، 46'],
    ] as const)
      expect(hasButton(must(rowsShown()[n], 'a row'), label), label).toBe(true);
  });

  it('who may not reduce is told who does', async () => {
    const leave = { allowed: ['leave' as const] };
    await openReviews(reviewsApi({ rows: [{ ...UNDONE, ...leave }] }));
    expect(said(0)).toContain('يخفّضها المحاسب أو صاحب العيادة');
    expect(hasButton(must(rowsShown()[0], 'a row'), 'أبق الحساب كما هو، حشوة ضوئية، 26')).toBe(
      true,
    );
  });

  it('is a tab of «الحسابات» for who charges in a dental clinic', async () => {
    const tabs = () => [...document.querySelectorAll('[role="tab"]')].map(words);
    await openReviews(reviewsApi());
    expect(tabs()).toContain('حسابات تحتاج مراجعة');
    await closePage();
    await openPage(reviewsApi({ pack: false }), '/billing');
    await flush(80);
    expect(tabs()).not.toContain('حسابات تحتاج مراجعة');
  });

  it('is closed to who does not charge, and nothing is asked for', async () => {
    const api = reviewsApi();
    const session = must(api.session, 'a session');
    const permissions = session.permissions.filter((p) => p !== 'billing.charge');
    api.session = { ...session, permissions };
    await openReviews(api);
    expect(page()).toContain('لا يحق لك فتح هذه القائمة');
    expect(api.requested.filter((r) => r.startsWith(REVIEWS_API))).toEqual([]);
  });

  it('in «كل الفروع» says where each waits', async () => {
    await openReviews(
      reviewsApi({ role: 'owner', branchId: null, rows: [DONE, { ...UNDONE, branchId: AZAZ }] }),
    );
    expect(said(0)).toContain('فرع الشهباء');
    expect(said(1)).toContain('فرع اعزاز');
  });

  it('is empty when all that was done is charged', async () => {
    await openReviews(reviewsApi({ rows: [] }));
    expect(page()).toContain('كل ما أُنجز محسوب');
    expect(page()).toContain('يظهر هنا علاج أُنجز ولم يُحسب، أو حُسب ولم يُنجز.');
  });

  it('is read again each minute by itself, marked so that it keeps no session alive', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const api = reviewsApi({ rows: [DONE] });
    const now = Date.now();
    api.session = {
      ...must(api.session, 'a session'),
      idleExpiresAt: new Date(now + 15 * 60_000).toISOString(),
      absoluteExpiresAt: new Date(now + 12 * 3_600_000).toISOString(),
    };
    await openReviews(api);
    expect(api.background).not.toContain(REVIEWS_API);
    api.rows = [DONE, UNDONE];
    await vi.advanceTimersByTimeAsync(60_500);
    await flush(80);
    expect(rowsShown()).toHaveLength(2);
    expect(api.background.filter((p) => p === REVIEWS_API)).toHaveLength(1);
  });

  it('a support session looks, and ends nothing', async () => {
    const rows = ROWS.map((r) => ({
      ...{ ...r, allowed: [] },
      patient: { ...r.patient, name: null },
    }));
    await openReviews(reviewsApi({ role: 'support', rows }));
    expect(said(0)).toContain('مريض · ملف 1042');
    expect(must(rowsShown()[0], 'a row').querySelector('button')).toBeNull();
  });

  it('without a connection says so, and nothing can be pressed', async () => {
    await openReviews(reviewsApi());
    onlineManager.setOnline(false);
    window.dispatchEvent(new Event('offline'));
    await flush(60);
    expect(page()).toContain('إنهاء سطر من هذه القائمة يحتاج اتصالًا.');
    expect(buttonNamed(document, 'ضع سعره وأضفه، علاج، 11').disabled).toBe(true);
  });
});

describe('charged', () => {
  const ADD = 'أضف 108 دولار إلى الحساب، تاج زيركون، 46';

  it('at the price the row says, with one press', async () => {
    const api = reviewsApi();
    await openReviews(api);
    await press(ADD);
    expect(api.ends).toMatchObject([
      { how: 'charge', serviceId: DONE.treatment.serviceId, price: '10800', currency: 'USD' },
    ]);
    expect(rowsShown()).toHaveLength(3);
    expect(page()).toContain('تاج زيركون، 46: أُضيف 108 دولار إلى فاتورة لم تصدر بعد.');
    await press('افتح الفاتورة');
    expect(words(dialog())).toContain('فاتورة جديدة');
  });

  it('a colleague was first: the row leaves, and it is said who and how', async () => {
    const api = reviewsApi();
    await openReviews(api);
    refuse(api, DONE, 409, 'ended', {
      reviewEnded: { how: 'leave', at: '2027-01-14T08:00:00.000Z', byName: 'مها تجريبية' },
    });
    api.rows = [PRICELESS];
    await press(ADD);
    expect(page()).toContain('سبقك مها تجريبية، وأبقى «تاج زيركون، 46» كما هو.');
    expect(rowsShown()).toHaveLength(1);
  });

  it('its price changed meanwhile: the list is read again and nothing was kept', async () => {
    const api = reviewsApi({ rows: [DONE] });
    await openReviews(api);
    refuse(api, DONE, 409, 'stale');
    api.rows = [{ ...DONE, amount: { currency: 'USD', minor: '12000' } }];
    await press(ADD);
    expect(page()).toContain('تغيّر هذا السطر أو فاتورته قبل لحظات، ولم يُحفظ شيء.');
    expect(hasButton(document, 'أضف 120 دولار إلى الحساب، تاج زيركون، 46')).toBe(true);
  });

  it('after a lost answer the same press is the same command', async () => {
    const api = reviewsApi();
    await openReviews(api);
    const path = `${REVIEWS_API}/${DONE.id}/end`;
    const answer = must(api.answers[path], 'an answer');
    const sent: unknown[] = [];
    api.answers[path] = (body, url) => {
      sent.push(body);
      if (sent.length === 1) throw new TypeError('lost');
      return answer(body, url);
    };
    await press(ADD);
    expect(rowsShown()).toHaveLength(4);
    await press(ADD);
    expect(sent[1]).toEqual(sent[0]);
    expect(rowsShown()).toHaveLength(3);
  });
});

describe('without a price', () => {
  const SET = 'ضع سعره وأضفه، علاج، 11';

  it('is given one of the clinic’s list, at its price or another', async () => {
    const api = reviewsApi({ keys: ['clinical.notes.view'] });
    await openReviews(api);
    await press(SET);
    expect(words(dialog())).toContain('لهذه المريضة، هذه المرة.');
    expect(buttonNamed(dialog(), 'أضفه إلى الحساب').disabled).toBe(true);
    await chooseTreatment('وجه خزفي');
    expect(field(dialog(), 'السعر').value).toBe('150');
    await type(field(dialog(), 'السعر'), '140');
    await press('أضفه إلى الحساب', dialog());
    expect(api.ends).toMatchObject([
      { how: 'charge', serviceId: VENEER_ID, price: '14000', currency: 'USD' },
    ]);
    expect(rowsShown()).toHaveLength(3);
  });

  it('reception picks from the same list, and is told what is refused', async () => {
    const api = reviewsApi();
    await openReviews(api);
    await press(SET);
    expect(api.requested.some((r) => r.startsWith('/api/clinical/dental-services'))).toBe(false);
    await chooseTreatment('تنظيف وتقليح');
    refuse(api, PRICELESS, 400, 'validation_failed', {
      details: [{ path: 'body.serviceId', code: 'invalid_value', reason: 'no_price' }],
    });
    await press('أضفه إلى الحساب', dialog());
    expect(words(dialog())).toContain('لا سعر لهذا بين علاجات الأسنان في قائمة العيادة.');
    await chooseTreatment('وجه خزفي');
    await type(field(dialog(), 'السعر'), '10');
    refuse(api, PRICELESS, 403, 'discount_above_limit', { limitPct: '10' });
    await press('أضفه إلى الحساب', dialog());
    expect(words(dialog())).toContain('الخصم أكبر من حدك، وهو 10% من سعر القائمة.');
    expect(field(dialog(), 'السعر').value).toBe('10');
  });

  it('of several units is priced as the server counts them for each treatment', async () => {
    const three = { ...PRICELESS, treatment: { ...PRICELESS.treatment, count: 3 } };
    const api = reviewsApi({ rows: [three] });
    await openReviews(api);
    expect(said(0)).toContain('3 وحدات');
    await press(SET);
    await chooseTreatment('وجه خزفي');
    expect(field(dialog(), 'السعر، لكل الوحدات، وهي 3').value).toBe('450');
    // One cleaning, however many teeth the work is of.
    await chooseTreatment('تنظيف وتقليح');
    expect(field(dialog(), 'السعر').value).toBe('500');
    await press('أضفه إلى الحساب', dialog());
    expect(api.ends).toMatchObject([
      { how: 'charge', serviceId: CLEANING_ID, price: '50000', currency: 'TRY', units: 3 },
    ]);
  });
});

describe('left as it is', () => {
  it('only with a reason, which is said after', async () => {
    const api = reviewsApi();
    await openReviews(api);
    await press('أبقه دون حساب، تاج زيركون، 46');
    expect(buttonNamed(dialog(), 'احفظ').disabled).toBe(true);
    await type(field(dialog(), 'السبب'), '  هدية من الطبيبة ');
    await press('احفظ', dialog());
    expect(api.ends).toMatchObject([{ how: 'leave', reason: 'هدية من الطبيبة' }]);
    expect(page()).toContain('تاج زيركون، 46: بقي كما هو. السبب: هدية من الطبيبة');
    expect(rowsShown()).toHaveLength(3);
  });
});

describe('its invoice reduced', () => {
  const REDUCE = 'خفّض الفاتورة 900 ل.ت، حشوة ضوئية، 26';
  const open = async (paid: string, keys = ['billing.void', 'billing.refund']) => {
    const api = reviewsApi({ rows: [UNDONE], paid, keys });
    await openReviews(api);
    await press(REDUCE);
    return api;
  };
  const why = () => type(field(dialog(), 'السبب'), 'سافرت');

  it('says what changes, and asks nothing of an excess where there is none', async () => {
    const api = await open('20000');
    const shown = words(dialog());
    expect(shown).toContain('تخفيض الفاتورة 2026-000398');
    expect(shown).toContain('لا يمكن التراجع عن التخفيض بعد تأكيده.');
    expect(shown).toContain('المجموع الآن1,250 ل.ت');
    expect(shown).toContain('المجموع بعده350 ل.ت');
    expect(shown).toContain('يبقى عليها150 ل.ت');
    expect(shown).not.toContain('ماذا نفعل بها؟');
    await why();
    await press('خفّضها 900 ل.ت', dialog());
    expect(api.ends).toMatchObject([
      { how: 'reduce', reason: 'سافرت', excessAs: null, excess: '0', units: 1 },
    ]);
    expect(page()).toContain('خُفّضت الفاتورة 2026-000398 بمبلغ 900 ل.ت.');
  });

  it('gives back what was paid too much, now in cash', async () => {
    const api = await open('125000');
    expect(words(dialog())).toContain('زيادة للمريضة900 ل.ت');
    await why();
    expect(buttonNamed(dialog(), 'خفّضها 900 ل.ت').disabled).toBe(true);
    await click(radio(dialog(), 'تُردّ إليها الآن نقدًا'));
    await press('خفّضها 900 ل.ت', dialog());
    expect(api.ends).toMatchObject([{ excessAs: 'refund', excess: '90000' }]);
    expect(page()).toContain('ورُدّت الزيادة نقدًا.');
    expect(page()).toContain('أعطِ المريضة الآن: 900 ل.ت');
    expect(hasButton(document, 'اطبع الإيصال')).toBe(true);
  });

  it('or keeps it as credit; who may not give money back has that alone', async () => {
    const api = await open('125000', ['billing.void']);
    expect(radio(dialog(), 'تُردّ إليها الآن نقدًا').getAttribute('aria-disabled')).toBe('true');
    await why();
    await click(radio(dialog(), 'تبقى رصيدًا لها في العيادة'));
    await press('خفّضها 900 ل.ت', dialog());
    expect(api.ends).toMatchObject([{ excessAs: 'credit' }]);
    expect(page()).toContain('وبقيت الزيادة رصيدًا للمريضة.');
    expect(page()).not.toContain('أعطِ المريضة الآن');
  });

  it('a payment came between: what it changes is worked out anew, and the way is chosen again', async () => {
    const api = await open('20000');
    await why();
    refuse(api, UNDONE, 409, 'stale');
    api.answers[`/api/billing/invoices/${BILL_ID}`] = () => json(200, billOf('125000'));
    await press('خفّضها 900 ل.ت', dialog());
    const shown = words(dialog());
    expect(shown).toContain('تغيّر هذا السطر أو فاتورته قبل لحظات');
    expect(shown).toContain('زيادة للمريضة900 ل.ت');
    expect(buttonNamed(dialog(), 'خفّضها 900 ل.ت').disabled).toBe(true);
    expect(field(dialog(), 'السبب').value).toBe('سافرت');
  });

  it('has no drawer to pay from: said, and nothing is lost', async () => {
    const api = await open('125000');
    await why();
    await click(radio(dialog(), 'تُردّ إليها الآن نقدًا'));
    refuse(api, UNDONE, 409, 'no_open_session');
    await press('خفّضها 900 ل.ت', dialog());
    expect(words(dialog())).toContain('لا صندوق مفتوح باسمك.');
    expect(rowsShown()).toHaveLength(1);
  });
});

it('the row of a tooth that is gone is of its own invoice', async () => {
  await openReviews(reviewsApi({ rows: [PULLED], keys: ['billing.void'] }));
  expect(said(0)).toContain('لم يعد ممكنًا على هذا السن منذ 10/01/2027');
  expect(routerOf().state.location.pathname).toBe('/billing/reviews');
});
