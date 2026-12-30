// Slice B-02-08, a stop that reduces an invoice (spec B-02b criteria 17–21; design/screens/dental-plans/
// stop, stop-one, stop-light, stop-mixed, stop-clash, stop-no-refund, stop-denied, stop-done): what leaves,
// the money that was paid too much, and a payment that came between.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { chooseOption } from './a04-book-support.tsx';
import { AID } from './a04-support.ts';
import { closePage, dialog, noDialog, one } from './a05d-support.ts';
import { callsTo } from './a07-visit-support.ts';
import {
  accepted,
  agreed,
  forget,
  moneyApi,
  openDeskMoney,
  openMoney,
  rested,
  toAccount,
} from './b02-money-support.ts';
import {
  boxIn,
  CANAL,
  FILLING,
  goTo,
  has,
  inDialog,
  lastBody,
  planApi,
  plans,
  press,
  row,
  seen,
  words,
  ZIRCONIA,
} from './b02-plans-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer } from './support.ts';

const printed = vi.hoisted(() => ({ receipts: [] as string[], invoices: [] as string[] }));
vi.mock('../src/billing/print/use-print.tsx', () => ({
  useBillingPrint: () => ({
    receipt: (id: string) => {
      printed.receipts.push(id);
      return Promise.resolve(true);
    },
    invoice: (id: string) => {
      printed.invoices.push(id);
      return Promise.resolve(true);
    },
    z: () => Promise.resolve(true),
  }),
}));
afterEach(async () => {
  await closePage();
  printed.receipts = [];
  printed.invoices = [];
});

const STOP = 'أوقف الخطة';
const page = () => one('[data-testid="stop"]');
const sums = () => seen(one('[data-testid="stop-sums"]').textContent);
const buttonIn = (name: string) =>
  must(
    [...plans().querySelectorAll('button')].find((b) => b.textContent.trim() === name),
    name,
  );
const isOff = (name: string) => buttonIn(name).disabled;
const ask = async () => {
  await press(STOP);
  await rested();
};
const because = () => chooseOption(page(), 'لماذا؟', 'سافرت المريضة');
const cut = () =>
  [...page().querySelectorAll<HTMLElement>('[data-testid="cut-row"]')].map((r) =>
    seen(r.textContent),
  );

describe('a stop of what is charged', () => {
  it('reduces the invoice to what was done, and gives the rest back in cash', async () => {
    // 60 of 235 dollars done: the filling and the canal are 115.
    const server = agreed(18800);
    server.done(FILLING.name).done(CANAL.name);
    const api = await openMoney(server);
    await ask();
    expect(sums()).toContain('المجموع الآن235 دولار');
    expect(sums()).toContain('− 120 دولار');
    expect(sums()).toContain('المجموع بعده115 دولار');
    expect(sums()).toContain('زيادة للمريضة73 دولار');
    // What was done stays, whatever is ticked.
    expect(boxIn(page(), CANAL.name).getAttribute('aria-disabled')).toBe('true');
    expect(isOff(STOP)).toBe(true);
    expect(seen(page().textContent)).toContain('اختر السبب أولًا.');
    await because();
    expect(isOff(STOP)).toBe(true);
    expect(seen(page().textContent)).toContain('اختر ما نفعل بما دفعته المريضة زيادة.');
    await click(boxIn(page(), 'تُردّ إليها الآن', 'radio'));
    await press(STOP);
    expect(seen(dialog().textContent)).toContain('تخفيض الفاتورة بمبلغ 120 دولار؟');
    expect(seen(dialog().textContent)).toContain('ويُردّ إلى المريضة 73 دولار نقدًا.');
    const { id } = server.first;
    const { version } = server.first;
    const [bill] = server.bills;
    const billVersion = bill?.version;
    await inDialog('أكّد التخفيض');
    expect(lastBody(api, moneyApi(id, 'stop'))).toEqual({
      commandId: expect.any(String) as string,
      itemIds: [],
      versions: { plan: version, invoices: [{ id: bill?.id, version: billVersion }] },
      reason: 'سافرت المريضة',
      excessAs: 'refund',
    });
    await flush(100);
    const done = seen(one('[data-testid="stop-done"]').textContent);
    expect(done).toContain('توقفت الخطة');
    expect(done).toContain('خُفّضت الفاتورة 2026-000412 بمبلغ 120 دولار، بالتخفيض رقم 1.');
    expect(done).toContain('أعطِ المريضة الآن: 73 دولار');
    const card = seen(one('[data-testid="reduced-invoice"]').textContent);
    expect(card).toContain('المجموع عند الإصدار235 دولار');
    expect(card).toContain('دُفع188 دولار');
    expect(card).toContain('رُدّ إلى المريضة نقدًا73 دولار');
    expect(card).toContain('مدفوعة');
    expect(one('[data-gone="true"]', one('[data-testid="reduced-invoice"]')).textContent).toContain(
      ZIRCONIA.name,
    );
    // Its receipt is printed once, by itself.
    expect(printed.receipts).toHaveLength(1);
    await press('اطبع الفاتورة بالتخفيض');
    expect(printed.invoices).toEqual([bill?.id]);
    await press('عد إلى الخطة');
    expect(row(ZIRCONIA.name).dataset['state']).toBe('cancelled');
    expect(has(STOP)).toBe(false);
  });

  it('counts what an earlier reduction gave back in what was paid', async () => {
    const server = agreed(18800);
    server.done(FILLING.name).done(CANAL.name);
    const [bill] = server.bills;
    bill?.reductions.push({
      ...{ id: AID(990), invoiceId: bill.id, number: 1, reason: 'سافرت المريضة', lines: [] },
      ...{ at: '2026-12-03T08:00:00.000Z', byName: null, total: { currency: 'USD', minor: '0' } },
      excess: { as: 'refund', amount: { currency: 'USD', minor: '1000' }, receiptId: AID(991) },
    });
    await openMoney(server);
    await ask();
    await because();
    await click(boxIn(page(), 'تبقى رصيدًا', 'radio'));
    await press(STOP);
    await inDialog('أكّد التخفيض');
    await flush(100);
    const card = seen(one('[data-testid="reduced-invoice"]').textContent);
    expect(card).toContain('دُفع198 دولار');
    expect(card).toContain('رُدّ إلى المريضة نقدًا10 دولار');
    expect(card).toContain('بقي رصيدًا لها في العيادة73 دولار');
  });

  it('keeps the excess as credit when that is chosen', async () => {
    const server = agreed(18800);
    server.done(FILLING.name).done(CANAL.name);
    const api = await openMoney(server);
    await ask();
    await because();
    await click(boxIn(page(), 'تبقى رصيدًا لها', 'radio'));
    await press(STOP);
    await inDialog('أكّد التخفيض');
    await flush(100);
    expect(lastBody(api, moneyApi(server.first.id, 'stop'))['excessAs']).toBe('credit');
    expect(seen(one('[data-testid="reduced-invoice"]').textContent)).toContain(
      'بقي رصيدًا لها في العيادة73 دولار',
    );
    expect(printed.receipts).toHaveLength(0);
  });

  it('takes one treatment out, from the last installments, with nothing to give back', async () => {
    const server = agreed(4700);
    const api = await openMoney(server);
    await ask();
    await click(boxIn(page(), FILLING.name));
    await click(boxIn(page(), CANAL.name));
    await rested();
    expect(sums()).toContain('− 120 دولار');
    expect(sums()).toContain('يبقى عليها68 دولار');
    expect(cut()).toEqual([
      'الدفعة الأولىمدفوع47 دولار',
      'القسط 1، 03/01/202747 دولار',
      'القسط 2، 03/02/202747 دولار21 دولار',
      'القسط 3، 03/03/2027يُحذف47 دولار',
      'القسط 4، 03/04/2027يُحذف47 دولار',
    ]);
    await because();
    await press('أخرج العلاج');
    await inDialog('أكّد التخفيض');
    await flush(100);
    const body = lastBody(api, moneyApi(server.first.id, 'stop'));
    expect(body['itemIds']).toEqual([server.itemOf(ZIRCONIA.name)]);
    expect(body['excessAs']).toBeNull();
    expect(words()).toContain('خرج العلاج من الخطة');
    await press('عد إلى الخطة');
    // The plan goes on with the others.
    expect(has(STOP)).toBe(true);
  });

  it('a reason in the member’s own words says who reads it', async () => {
    const server = agreed(4700);
    const api = await openMoney(server);
    await ask();
    await chooseOption(page(), 'لماذا؟', 'سبب آخر');
    expect(seen(page().textContent)).toContain('يظهر على الفاتورة لمن يفتحها');
    expect(seen(page().textContent)).toContain('اكتب السبب أولًا.');
    expect(callsTo(api, `POST ${moneyApi(server.first.id, 'stop')}`)).toBe(0);
  });

  it('cancels what was on no invoice with it, and says so', async () => {
    const server = accepted().billed([CANAL.name]);
    await openMoney(server);
    await ask();
    expect(seen(page().textContent)).toContain('ليس على فاتورة الآن، يخرج من الخطة وحده');
    await because();
    await press(STOP);
    await inDialog('أكّد التخفيض');
    await flush(100);
    expect(words()).toContain(
      `وخرج من الخطة ما ليس على فاتورة الآن: ${FILLING.name}، 26، ${ZIRCONIA.name}، 46.`,
    );
  });

  it('says of what was booked for it that it stands: before, once, and after', async () => {
    const at = '2027-01-20T07:30:00.000Z';
    const server = accepted().billed([CANAL.name]);
    server.bookedFor(FILLING.name, at, AID(950)).bookedFor(ZIRCONIA.name, at, AID(950));
    await openMoney(server);
    await ask();
    const stands = 'للمريضة موعد في 20/01/2027 الساعة 10:30 حُجز لما سيخرج من الخطة. لا يُلغى وحده';
    expect(sums().split(stands)).toHaveLength(2);
    await click(boxIn(page(), FILLING.name));
    await rested();
    expect(sums()).toContain(stands);
    await click(boxIn(page(), ZIRCONIA.name));
    await rested();
    expect(sums()).not.toContain(stands);
    await click(boxIn(page(), ZIRCONIA.name));
    await click(boxIn(page(), FILLING.name));
    await rested();
    await because();
    await press(STOP);
    await inDialog('أكّد التخفيض');
    await flush(100);
    expect(words()).toContain('حُجز لما خرج من الخطة. لا يُلغى وحده: عدّله أو ألغه من «المواعيد».');
  });

  it('a payment came between: nothing stops, and the new amounts are asked for', async () => {
    const server = agreed(4700);
    const api = await openMoney(server);
    await ask();
    await click(boxIn(page(), 'تُردّ إليها الآن', 'radio'));
    await because();
    server.paidOn(must(server.bills[0], 'an invoice'), 4700);
    await press(STOP);
    await inDialog('أكّد التخفيض');
    await flush(100);
    noDialog();
    expect(words()).toContain('سُجّلت دفعة على هذه الفاتورة قبل لحظات');
    // The amounts that were seen stay until the new ones are asked for.
    expect(sums()).toContain('زيادة للمريضة47 دولار');
    expect(isOff(STOP)).toBe(true);
    await press('اعرض المبالغ الجديدة');
    await rested();
    expect(sums()).toContain('زيادة للمريضة94 دولار');
    // Another amount is another question.
    expect(isOff(STOP)).toBe(true);
    await click(boxIn(page(), 'تُردّ إليها الآن', 'radio'));
    await press(STOP);
    await inDialog('أكّد التخفيض');
    await flush(100);
    expect(words()).toContain('توقفت الخطة');
    expect(callsTo(api, `POST ${moneyApi(server.first.id, 'stop')}`)).toBe(2);
  });

  it('gives no money back by who may not', async () => {
    const server = agreed(4700);
    server.refunds = false;
    await openMoney(server);
    await ask();
    expect(boxIn(page(), 'تُردّ إليها الآن', 'radio').getAttribute('aria-disabled')).toBe('true');
    expect(seen(page().textContent)).toContain('لا يحق لك رد المال');
  });

  it('a drawer that is not open is said, and nothing was stopped', async () => {
    const server = agreed(4700);
    const api = await openMoney(server);
    api.answers[moneyApi(server.first.id, 'stop')] = () => errorAnswer(409, 'no_open_session');
    await ask();
    await because();
    await click(boxIn(page(), 'تُردّ إليها الآن', 'radio'));
    await press(STOP);
    await inDialog('أكّد التخفيض');
    expect(words()).toContain('لا صندوق مفتوح باسمك');
    expect(has(STOP)).toBe(true);
  });

  it('amounts that could not be worked out are asked for again', async () => {
    const server = agreed();
    const api = await openMoney(server);
    const path = moneyApi(server.first.id, 'stop/preview');
    api.answers[path] = () => errorAnswer(500, 'internal');
    await ask();
    expect(sums()).toContain('تعذّر حساب المبالغ');
    expect(isOff(STOP)).toBe(true);
    forget(api, path);
    await press('إعادة المحاولة');
    await rested();
    expect(sums()).toContain('− 235 دولار');
  });
});

describe('who may not reduce an invoice', () => {
  it('is told who may, and still cancels what is on none', async () => {
    const server = accepted().billed([CANAL.name]);
    server.reduces = false;
    const api = await openMoney(server);
    await press(STOP);
    expect(words()).toContain('في هذه الخطة علاجات محسوبة');
    await press('ألغِ ما لم يُحسب');
    expect(seen(dialog().textContent)).toContain(FILLING.name);
    expect(seen(dialog().textContent)).not.toContain(CANAL.name);
    await chooseOption(dialog(), 'السبب', 'سافرت المريضة');
    await inDialog('أوقف ما اخترته (2)');
    expect(lastBody(api, planApi(server.first.id, '/stop'))['items']).toEqual(
      [FILLING, ZIRCONIA].map((t) => server.itemOf(t.name)),
    );
    expect(row(CANAL.name).dataset['state']).toBe('accepted');
  });

  it('a plan with nothing charged stops as before', async () => {
    await openMoney(accepted().bookedFor(CANAL.name, '2027-01-20T07:30:00.000Z'));
    await press(STOP);
    expect(seen(dialog().textContent)).toContain('إيقاف الخطة');
    expect(seen(dialog().textContent)).toContain('موعد في 20/01/2027 الساعة 10:30 حُجز لما سيخرج');
    expect(plans().querySelector('[data-testid="stop"]')).toBeNull();
  });
});

it('reception stops it from the account of the plan', async () => {
  const server = agreed(4700);
  const api = await openDeskMoney(server);
  expect(has(STOP)).toBe(false);
  await toAccount();
  await press('أوقف الخطة أو أخرج علاجًا');
  await rested();
  await because();
  await click(boxIn(page(), 'تبقى رصيدًا', 'radio'));
  await press(STOP);
  await inDialog('أكّد التخفيض');
  await flush(100);
  expect(callsTo(api, `POST ${moneyApi(server.first.id, 'stop')}`)).toBe(1);
  expect(words()).toContain('توقفت الخطة');
  await press('عد إلى الخطة');
  await goTo('العلاجات');
  expect(words()).toContain('متوقفة');
});
