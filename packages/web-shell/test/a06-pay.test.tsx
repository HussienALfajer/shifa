// Slice A-06-11a: the payment dialog (`A06Pay`; spec A-06 criteria 8, 15–17, 21; improvements
// 8–10; gaps 14–19): a row per enabled currency and a transfer, the spec's worked example (10 USD
// and 800 SYP on 2,226.25 SYP: 30 SYP back) live and as sent, the saved state with the change shown
// large, a lost answer retried with the same command, a new rate while the dialog is open asked
// once, a currency with no rate today blocked, and the drawer's shortfall from the preview.
import { afterEach, describe, expect, it } from 'vitest';
import { dialog, INVOICE_ID, invoiceApi, openFromDueList, preview } from './a06-invoice-support.ts';
import { bodiesOf, buttonNamed, closePage, noneToday, requestsTo } from './a06-support.ts';
import { click, flush, type } from './render.tsx';
import { json } from './support.ts';

afterEach(closePage);

const open = () => {
  const found = dialog();
  if (!found) throw new Error('no pay dialog');
  return found;
};
const row = (currency: string, nonCash = false) => {
  const found = open().querySelector<HTMLElement>(
    `[data-slot="tender"][data-currency="${currency}"]${nonCash ? '[data-non-cash="true"]' : ':not([data-non-cash])'}`,
  );
  if (!found) throw new Error(`no tender row ${currency}`);
  return found;
};
const amountOf = (r: HTMLElement) => {
  const input = r.querySelector<HTMLInputElement>('input');
  if (!input) throw new Error('no amount field');
  return input;
};

async function payExample() {
  await type(amountOf(row('USD')), '10');
  await type(amountOf(row('SYP')), '800');
  await flush(50);
}

interface Sent {
  commandId: string;
  kind: string;
  invoiceIds: string[];
  tenders: { currency: string; amount: string; nonCash?: boolean; reference?: string }[];
  changeCurrencies: string[];
  residue?: string;
  ratesSeen: string[];
}
const sent = (api: Parameters<typeof bodiesOf>[0]) => bodiesOf(api, '/billing/payments') as Sent[];

describe('paying an issued invoice', () => {
  it('opens over the drawer with a row per enabled currency and a transfer', async () => {
    await openFromDueList(invoiceApi(), '2026-000181');
    expect(open().textContent).toContain('2,226.25');
    for (const c of ['SYP', 'TRY', 'USD']) expect(row(c)).toBeDefined();
    expect(row('SYP', true).textContent).toContain('تحويل / محفظة');
    expect(row('SYP').textContent).toContain('عملة الفاتورة');
    // 145.25 / 41.80: what a lira is taken for in pounds.
    expect(row('TRY').textContent).toContain('نقبض 3.47 ل.س لكل ليرة');
    expect(row('USD').textContent).toContain('نقبض 145.25 ل.س لكل دولار');
  });

  it('works the spec’s example live: 30 SYP back, the clinic gives the 3.75', async () => {
    await openFromDueList(invoiceApi(), '2026-000181');
    await payExample();
    const change = open().querySelector('[data-slot="pay-change"]');
    expect(change?.textContent).toContain('30');
    expect(open().textContent).toContain('فرق التقريب');
  });

  it('sends minor-unit strings, the change currency, the rates seen and a command id', async () => {
    const api = invoiceApi();
    await openFromDueList(api, '2026-000181');
    await payExample();
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    const [body] = sent(api);
    expect(body?.kind).toBe('payment');
    expect(body?.invoiceIds).toEqual([INVOICE_ID]);
    expect(body?.tenders).toEqual([
      { currency: 'SYP', amount: '80000' },
      { currency: 'USD', amount: '1000' },
    ]);
    expect(body?.changeCurrencies).toEqual(['SYP']);
    expect(body?.residue).toBe('rounding');
    expect(body?.ratesSeen.length).toBeGreaterThan(0);
    expect(body?.commandId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('shows the change to hand back large, with the receipt number (improvement 10)', async () => {
    await openFromDueList(invoiceApi(), '2026-000181');
    await payExample();
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    const saved = document.querySelector('[data-testid="pay-saved"]');
    expect(saved?.textContent).toContain('2026-000012');
    expect(saved?.querySelector('[data-slot="pay-saved-change"]')?.textContent).toContain('30');
  });

  it('after a lost answer says nothing was recorded and retries with the same command', async () => {
    const api = invoiceApi();
    let first = true;
    const answer = api.answers['/api/billing/payments'];
    api.answers['/api/billing/payments'] = (body, url) => {
      if (first) {
        first = false;
        throw new TypeError('network');
      }
      if (!answer) throw new Error('no answer');
      return answer(body, url);
    };
    await openFromDueList(api, '2026-000181');
    await payExample();
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    expect(open().textContent).toContain('لم يصل رد الخادم، لا تُعطِ الباقي بعد');
    await click(buttonNamed(open(), 'إعادة المحاولة'));
    await flush(50);
    const [one, two] = sent(api);
    expect(two?.commandId).toBe(one?.commandId);
    expect(document.querySelector('[data-testid="pay-saved"]')).not.toBeNull();
  });

  it('asks once when a rate changed while it was open (gap 19)', async () => {
    const api = invoiceApi();
    let first = true;
    const answer = api.answers['/api/billing/payments'];
    api.answers['/api/billing/payments'] = (body, url) => {
      if (first) {
        first = false;
        return json(409, { error: { code: 'rates_changed', message: 'Error' } });
      }
      if (!answer) throw new Error('no answer');
      return answer(body, url);
    };
    await openFromDueList(api, '2026-000181');
    await payExample();
    const before = requestsTo(api, '/billing/rates/now').length;
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    expect(open().textContent).toContain('تغيّر السعر الآن');
    expect(requestsTo(api, '/billing/rates/now').length).toBeGreaterThan(before);
    await click(buttonNamed(open(), 'قبض بالسعر الجديد'));
    await flush(50);
    const [one, two] = sent(api);
    expect(two?.commandId).not.toBe(one?.commandId);
    expect(document.querySelector('[data-testid="pay-saved"]')).not.toBeNull();
  });

  it('a transfer needs its reference before it is sent (gap 18)', async () => {
    const api = invoiceApi();
    await openFromDueList(api, '2026-000181');
    await type(amountOf(row('SYP', true)), '2226.25');
    await flush(50);
    expect(buttonNamed(open(), 'قبض وطباعة الإيصال').disabled).toBe(true);
    const inputs = row('SYP', true).querySelectorAll<HTMLInputElement>('input');
    const reference = inputs[inputs.length - 1];
    if (!reference) throw new Error('no reference field');
    await type(reference, 'TX-4471');
    await flush(50);
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    expect(sent(api)[0]?.tenders).toEqual([
      { currency: 'SYP', amount: '222625', nonCash: true, reference: 'TX-4471' },
    ]);
  });

  it('blocks a currency with no rate today; the invoice’s own currency still works (gap 14)', async () => {
    const api = invoiceApi();
    api.answers['/api/billing/rates/now'] = () => json(200, noneToday());
    await openFromDueList(api, '2026-000181');
    expect(row('TRY').textContent).toContain('موقوف: لا سعر لليوم.');
    expect(row('SYP').textContent).not.toContain('موقوف');
  });

  it('warns when the drawer cannot give the change, without blocking', async () => {
    const api = invoiceApi();
    api.answers['/api/billing/payments/preview'] = () =>
      json(200, preview({ drawerShort: ['SYP'] }));
    await openFromDueList(api, '2026-000181');
    await payExample();
    await flush(500);
    expect(bodiesOf(api, '/billing/payments/preview').length).toBeGreaterThan(0);
    expect(open().querySelector('[data-kind="drawer-short"]')?.textContent).toContain(
      'لا يكفي في الصندوق',
    );
    expect(buttonNamed(open(), 'قبض وطباعة الإيصال').disabled).toBe(false);
  });

  it('names a refusal: no open drawer', async () => {
    const api = invoiceApi();
    api.answers['/api/billing/payments'] = () =>
      json(409, { error: { code: 'no_open_session', message: 'Error' } });
    await openFromDueList(api, '2026-000181');
    await payExample();
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    expect(open().querySelector('[data-kind="no_open_session"]')?.textContent).toContain(
      'لا صندوق مفتوح لك',
    );
  });
});
