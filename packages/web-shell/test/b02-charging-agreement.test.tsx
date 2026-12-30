// Slice B-02-08, «اتفاق تقسيط» and «الحساب» of a plan (spec B-02b criteria 12–16; design/screens/
// dental-plans/agree, agree-one, agree-gap, agree-done, account, account-late, account-none), on a server
// that adds everything up itself.
import { afterEach, describe, expect, it } from 'vitest';
import { todayIn } from '../src/appointments/time.ts';
import { addMonths } from '../src/billing/plan/rows.ts';
import { must } from './a03-support.ts';
import { closePage, dialog, hasButton, one } from './a05d-support.ts';
import { callsTo } from './a07-visit-support.ts';
import { pressIn } from './b01-teeth-support.ts';
import {
  accepted,
  agreed,
  forget,
  moneyApi,
  openDeskMoney,
  openMoney,
  toAccount,
} from './b02-money-support.ts';
import {
  boxIn,
  CANAL,
  FILLING,
  has,
  lastBody,
  PLANS_API,
  plans,
  press,
  seen,
  tabNamed,
  words,
  ZIRCONIA,
} from './b02-plans-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer } from './support.ts';

afterEach(closePage);

const AGREE = 'اتفاق تقسيط';
const ISSUE = 'أصدر الفاتورة';
const parts = () => [...plans().querySelectorAll<HTMLElement>('[data-testid="agreement-part"]')];
const part = (n = 0) => must(parts()[n], 'a currency');
const downField = (n = 0) => field(part(n), 'الدفعة الأولى، اليوم');
const countField = (n = 0) => field(part(n), 'عدد الأقساط بعدها');
const amounts = (n = 0) =>
  [...part(n).querySelectorAll<HTMLElement>('[data-testid="agreement-row"]')].map((r) =>
    must([...r.querySelectorAll('input')].at(-1), 'an amount'),
  );
const typeAt = async (input: HTMLInputElement, value: string) => {
  await type(input, value);
  input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  await flush(30);
};
const isOff = (name: string) =>
  must(
    [...plans().querySelectorAll('button')].find((b) => b.textContent.trim() === name),
    name,
  ).disabled;

describe('an agreement on installments', () => {
  it('charges what was accepted on one invoice, its parts in whole notes', async () => {
    const server = accepted();
    const api = await openMoney(server);
    await press(AGREE);
    expect(downField().value).toBe('47');
    expect(amounts().map((i) => i.value)).toEqual(['47', '47', '47', '47']);
    expect(words()).toContain('235 دولار');
    await press(ISSUE);
    const { id } = server.first;
    expect(lastBody(api, moneyApi(id, 'agreement'))).toEqual({
      commandId: expect.any(String) as string,
      expectVersion: 3,
      itemIds: server.view(server.first).items.map((i) => i.id),
      perCurrency: [
        {
          ...{ currency: 'USD', downPayment: '4700' },
          installments: [1, 2, 3, 4].map((n) => ({
            dueDate: addMonths(todayIn('Asia/Damascus'), n),
            amount: '4700',
          })),
        },
      ],
    });
    const done = seen(one('[data-testid="agreement-done"]').textContent);
    expect(done).toContain('2026-000412');
    expect(done).toContain('47 دولار');
    // The plan is read again, and nothing of it can be agreed on twice.
    await press('عد إلى الخطة');
    expect(has(AGREE)).toBe(false);
  });

  it('asks for the first payment on the invoice it is of', async () => {
    await openMoney(accepted());
    await press(AGREE);
    await press(ISSUE);
    await press('سجّل الدفعة الأولى');
    await flush(100);
    expect(seen(dialog().textContent)).toContain('2026-000412');
  });

  it('makes an invoice for each currency, neither added to the other', async () => {
    const server = accepted({ lira: true });
    const api = await openMoney(server);
    await press(AGREE);
    expect(parts()).toHaveLength(2);
    expect(downField(1).value).toBe('320');
    expect(has(ISSUE)).toBe(false);
    await press('أصدر الفاتورتين');
    const sent = lastBody(api, moneyApi(server.first.id, 'agreement'));
    expect((sent['perCurrency'] as { currency: string }[]).map((p) => p.currency)).toEqual([
      'USD',
      'TRY',
    ]);
    const done = seen(one('[data-testid="agreement-done"]').textContent);
    expect(done).toContain('2026-000412');
    expect(done).toContain('2026-000413');
    expect(done).toContain('47 دولار و320 ل.ت');
  });

  it('says what the installments lack, and shares it evenly on demand', async () => {
    await openMoney(accepted());
    await press(AGREE);
    await typeAt(must(amounts()[1], 'the second'), '40');
    expect(seen(part().textContent)).toContain('7 دولار');
    expect(isOff(ISSUE)).toBe(true);
    await press('وزّعها بالتساوي');
    expect(amounts().map((i) => i.value)).toEqual(['47', '47', '47', '47']);
    expect(isOff(ISSUE)).toBe(false);
  });

  it('keeps what does not divide on the last one', async () => {
    await openMoney(accepted());
    await press(AGREE);
    await typeAt(downField(), '35');
    await typeAt(countField(), '3');
    expect(amounts().map((i) => i.value)).toEqual(['66', '66', '68']);
    expect(isOff(ISSUE)).toBe(false);
  });

  it('takes no down payment that is the whole of it, or more', async () => {
    await openMoney(accepted());
    await press(AGREE);
    for (const down of ['235', '300', '']) {
      await typeAt(downField(), down);
      expect(amounts()).toHaveLength(0);
      expect(isOff(ISSUE)).toBe(true);
      expect(downField().getAttribute('aria-invalid')).toBe('true');
    }
    // Nothing down is an agreement too.
    await typeAt(downField(), '0');
    expect(amounts()).toHaveLength(4);
    expect(isOff(ISSUE)).toBe(false);
  });

  it('is on the treatments that are chosen, and none is no agreement', async () => {
    const server = accepted();
    const api = await openMoney(server);
    await press(AGREE);
    await click(boxIn(plans(), ZIRCONIA.name));
    expect(words()).toContain('115 دولار');
    await press(ISSUE);
    expect(lastBody(api, moneyApi(server.first.id, 'agreement'))['itemIds']).toEqual(
      [FILLING, CANAL].map((t) => server.itemOf(t.name)),
    );
    await press('عد إلى الخطة');
    // The crown was left out: it can still be agreed on.
    await press(AGREE);
    await click(boxIn(plans(), ZIRCONIA.name));
    expect(parts()).toHaveLength(0);
    expect(isOff(ISSUE)).toBe(true);
  });

  it('changed on another device: nothing is issued, and the plan is read again', async () => {
    const server = accepted();
    const api = await openMoney(server);
    await press(AGREE);
    server.first.version += 1;
    const before = callsTo(api, `GET ${PLANS_API}`);
    await press(ISSUE);
    expect(words()).toContain('تغيّرت الخطة قبل لحظات');
    expect(callsTo(api, `GET ${PLANS_API}`)).toBe(before + 1);
    await press(ISSUE);
    expect(words()).toContain('2026-000412');
  });

  it('a lost answer: pressed again it is the same agreement', async () => {
    const server = accepted();
    const api = await openMoney(server);
    await press(AGREE);
    const path = moneyApi(server.first.id, 'agreement');
    api.answers[path] = (body) => {
      server.agree(server.first.id, body as Parameters<typeof server.agree>[1]);
      throw new TypeError('network');
    };
    await press(ISSUE);
    forget(api, path);
    await press(ISSUE);
    const sent = (api.bodies[path] ?? []) as { commandId: string }[];
    expect(new Set(sent.map((b) => b.commandId)).size).toBe(1);
    expect(server.bills).toHaveLength(1);
    expect(words()).toContain('2026-000412');
  });

  it('says a refusal in words the member can act on', async () => {
    const server = accepted();
    const api = await openMoney(server);
    await press(AGREE);
    api.answers[moneyApi(server.first.id, 'agreement')] = () =>
      errorAnswer(409, 'item_charged', { itemIds: [server.itemOf(CANAL.name)] });
    await press(ISSUE);
    expect(words()).toContain(`لم تعد هذه العلاجات تُحسب في اتفاق: ${CANAL.name} 46`);
  });

  it('is not offered to who does not charge', async () => {
    const server = accepted();
    server.agrees = false;
    await openMoney(server);
    expect(has(AGREE)).toBe(false);
    await toAccount();
    expect(has(AGREE)).toBe(false);
  });

  it('is made at reception too, without the record', async () => {
    const server = accepted();
    const api = await openDeskMoney(server);
    await press(AGREE);
    await press(ISSUE);
    expect(callsTo(api, `POST ${moneyApi(server.first.id, 'agreement')}`)).toBe(1);
    expect(words()).toContain('2026-000412');
  });
});

describe('the account of a plan', () => {
  const sums = () => seen(one('[data-testid="plan-account-part"]').textContent);

  it('is what the server adds up, with the invoices it stands on', async () => {
    const server = agreed(9400);
    const api = await openMoney(server);
    await toAccount();
    expect(sums()).toContain('المتفق عليه235 دولار');
    expect(sums()).toContain('دُفع94 دولار');
    expect(sums()).toContain('141 دولار');
    // Nothing is done yet: all of it was paid ahead.
    expect(sums()).toContain('94 دولار: ');
    expect(words()).toContain('2026-000412');
    expect(words()).toContain('03/02/2027');
    expect(callsTo(api, `GET ${moneyApi(server.first.id, 'account')}`)).toBe(1);
  });

  it('is «مدفوع كله» only when all that was agreed is on an invoice and paid', async () => {
    await openMoney(agreed(23500));
    await toAccount();
    expect(sums()).toContain('مدفوع كله');
    await closePage();
    // The filling alone is charged and paid; the rest comes with the work.
    await openMoney(accepted().billed([FILLING.name], { paid: 2500 }));
    await toAccount();
    expect(sums()).toContain('بقي على المريضة0 دولار');
    expect(sums()).not.toContain('مدفوع كله');
  });

  it('says what waits to be done before it is billed, and what the clinic owes her', async () => {
    const server = accepted().billed([FILLING.name], { paid: 2500 });
    server.credit = 7300;
    await openMoney(server);
    await toAccount();
    expect(sums()).toContain('210 دولار لعلاجات لم تُنجز ولا فاتورة لها بعد');
    expect(words()).toContain('رصيد المريضة في العيادة: 73 دولار.');
    await closePage();
    await openMoney(agreed(4700));
    await toAccount();
    expect(sums()).not.toContain('ولا فاتورة لها بعد');
    expect(words()).not.toContain('رصيد المريضة');
  });

  it('says what is late and since when', async () => {
    const server = agreed(4700);
    server.today = '2027-01-08';
    await openMoney(server);
    await toAccount();
    expect(sums()).toContain('متأخر');
    expect(sums()).toContain('03/01/2027');
  });

  it('opens an invoice, and takes the payment on the one that is owed first', async () => {
    await openMoney(agreed(4700));
    await toAccount();
    await click(one('[aria-label="افتحها: الفاتورة 2026-000412"]'));
    await flush(80);
    expect(seen(dialog().textContent)).toContain('2026-000412');
  });

  it('reads the plan again when an invoice closes: what it was may have changed', async () => {
    const server = agreed(4700);
    const api = await openMoney(server);
    await toAccount();
    await click(one('[aria-label="افتحها: الفاتورة 2026-000412"]'));
    await flush(80);
    const reads = callsTo(api, `GET ${PLANS_API}`);
    // Voided in the drawer: its treatments may be agreed on anew.
    server.charged.clear();
    expect(has(AGREE)).toBe(false);
    await pressIn(dialog(), 'إغلاق');
    await flush(100);
    expect(callsTo(api, `GET ${PLANS_API}`)).toBe(reads + 1);
    expect(has(AGREE)).toBe(true);
  });

  it('without an invoice it says when one comes, and offers the agreement', async () => {
    await openMoney(accepted());
    await toAccount();
    expect(words()).toContain('يُحسب كل علاج يوم يُنجز');
    await press(AGREE);
    expect(parts()).toHaveLength(1);
    await press('عد إلى الخطة');
    expect(tabNamed('الحساب').getAttribute('aria-selected')).toBe('true');
  });

  it('is not of who sees no prices, nor of a plan that was never offered', async () => {
    const server = accepted();
    server.prices = false;
    await openMoney(server);
    expect(hasButton(plans(), 'الحساب')).toBe(false);
    expect(plans().querySelector('[role="tab"]')).toBeNull();
  });

  it('a read that failed is said, and tried again', async () => {
    const server = agreed();
    const api = await openMoney(server);
    const path = moneyApi(server.first.id, 'account');
    api.answers[path] = () => errorAnswer(500, 'internal');
    await toAccount();
    expect(words()).toContain('تعذّر فتح حساب الخطة');
    forget(api, path);
    await press('إعادة المحاولة');
    expect(sums()).toContain('235 دولار');
  });
});
