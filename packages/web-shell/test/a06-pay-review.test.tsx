// Slice A-06-11a, the review's cases (B1, B3, N1, B2): the dialog waits for an open drawer, a
// server error keeps the command, credit above what is due is sent in whole base units, a deposit
// on a draft from «المزيد», and the refusals the drawer and the dialog name (device not registered,
// currency locked, issued elsewhere, credit above due).
import { afterEach, describe, expect, it } from 'vitest';
import {
  DRAFT_ID,
  dialog,
  drawer,
  invoice,
  invoiceApi,
  openFromDueList,
} from './a06-invoice-support.ts';
import { bodiesOf, buttonNamed, closePage } from './a06-support.ts';
import { click, flush, type } from './render.tsx';
import { json } from './support.ts';

afterEach(closePage);

const open = () => {
  const found = dialog();
  if (!found) throw new Error('no pay dialog');
  return found;
};
const amountOf = (currency: string) => {
  const input = open().querySelector<HTMLInputElement>(
    `[data-slot="tender"][data-currency="${currency}"]:not([data-non-cash]) input`,
  );
  if (!input) throw new Error(`no amount field ${currency}`);
  return input;
};
const refusal = (code: string) => json(409, { error: { code, message: 'Error' } });

interface Sent {
  commandId: string;
  kind: string;
  invoiceIds: string[];
  changeCurrencies: string[];
  residue: string;
  useCredit?: string;
}
const sent = (api: Parameters<typeof bodiesOf>[0]) => bodiesOf(api, '/billing/payments') as Sent[];

describe('the dialog', () => {
  it('does not open from «دفع» without the member’s own drawer (review N1)', async () => {
    await openFromDueList(invoiceApi('receptionist', { open: false }), '2026-000181');
    expect(dialog()).toBeNull();
    expect(drawer().querySelector('[data-slot="no-session"]')).not.toBeNull();
  });

  it('keeps the command after a server error, so the retry cannot pay twice (review B3)', async () => {
    const api = invoiceApi();
    let first = true;
    const answer = api.answers['/api/billing/payments'];
    api.answers['/api/billing/payments'] = (body, url) => {
      if (first) {
        first = false;
        return json(502, 'Bad Gateway');
      }
      if (!answer) throw new Error('no answer');
      return answer(body, url);
    };
    await openFromDueList(api, '2026-000181');
    await type(amountOf('SYP'), '2226.25');
    await flush(50);
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    expect(open().textContent).toContain('لم يصل رد الخادم');
    await click(buttonNamed(open(), 'إعادة المحاولة'));
    await flush(50);
    const [one, two] = sent(api);
    expect(two?.commandId).toBe(one?.commandId);
  });

  it('after a lost answer, a closed and reopened dialog sends the same payment again (security B1)', async () => {
    const api = invoiceApi('receptionist', { inv: invoice({ state: 'partly_paid' }) });
    let first = true;
    const answer = api.answers['/api/billing/payments'];
    api.answers['/api/billing/payments'] = (body, url) => {
      if (first) {
        first = false;
        return json(504, 'Gateway Timeout');
      }
      if (!answer) throw new Error('no answer');
      return answer(body, url);
    };
    await openFromDueList(api, '2026-000181');
    await type(amountOf('SYP'), '1000');
    await flush(50);
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    await click(buttonNamed(open(), 'إلغاء'));
    await flush(50);
    expect(dialog()).toBeNull();
    await click(buttonNamed(drawer(), 'دفع الباقي'));
    await flush(100);
    // Reopened: it says the answer was lost, and whatever is typed now, the retry is the first one.
    expect(open().textContent).toContain('لم يصل رد الخادم');
    await type(amountOf('SYP'), '500');
    await flush(50);
    await click(buttonNamed(open(), 'إعادة المحاولة'));
    await flush(50);
    const [one, two] = sent(api) as (Sent & { tenders: unknown[] })[];
    expect(two?.commandId).toBe(one?.commandId);
    expect(two?.tenders).toEqual(one?.tenders);
    expect(document.querySelector('[data-testid="pay-saved"]')).not.toBeNull();
  });

  it('sends credit above what is due in whole base units below the balance (review B1)', async () => {
    // 20 USD of credit on 2,226.25 SYP: 15.32 USD is the most that does not convert above it.
    const api = invoiceApi('receptionist', {
      inv: invoice({ patientCredit: { currency: 'USD', minor: '2000' } }),
    });
    await openFromDueList(api, '2026-000181');
    const toggle = open().querySelector<HTMLElement>('[role="switch"]');
    if (!toggle) throw new Error('no credit switch');
    await click(toggle);
    await flush(50);
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    expect(sent(api)[0]?.useCredit).toBe('1532');
  });

  it('keeps the change to hand back when the paid row leaves «بانتظار الدفع اليوم»', async () => {
    const api = invoiceApi();
    await openFromDueList(api, '2026-000181');
    const list = api.answers['/api/billing/invoices'];
    api.answers['/api/billing/invoices'] = (body, url) => {
      if (body === undefined) return json(200, { items: [] });
      if (!list) throw new Error('no answer');
      return list(body, url);
    };
    await type(amountOf('USD'), '10');
    await type(amountOf('SYP'), '800');
    await flush(50);
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(150);
    const saved = document.querySelector('[data-testid="pay-saved"]');
    expect(saved?.querySelector('[data-slot="pay-saved-change"]')?.textContent).toContain('30');
  });

  it('names credit above what is due', async () => {
    const api = invoiceApi();
    api.answers['/api/billing/payments'] = () => refusal('credit_over_due');
    await openFromDueList(api, '2026-000181');
    await type(amountOf('SYP'), '2226.25');
    await flush(50);
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    expect(open().textContent).toContain('الرصيد المستعمل أكبر من الباقي');
  });

  it('names a device that is not registered for reception (OD-180)', async () => {
    const api = invoiceApi();
    api.answers['/api/billing/payments'] = () =>
      json(403, { error: { code: 'device_required', message: 'Error' } });
    await openFromDueList(api, '2026-000181');
    await type(amountOf('SYP'), '2226.25');
    await flush(50);
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    expect(open().textContent).toContain('جهاز استقبال مسجّل');
  });
});

describe('a deposit on a draft', () => {
  it('is taken from «المزيد», as a deposit with no change and the rest to credit', async () => {
    const api = invoiceApi();
    await openFromDueList(api, null);
    await click(buttonNamed(drawer(), 'المزيد'));
    await flush(40);
    const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((m) =>
      m.textContent.includes('عربون على المسودة'),
    );
    if (!item) throw new Error('no deposit item');
    await click(item);
    await flush(150);
    expect(open().textContent).toContain('يُقبض العربون');
    await type(amountOf('USD'), '5');
    await flush(50);
    await click(buttonNamed(open(), 'قبض وطباعة الإيصال'));
    await flush(50);
    const [body] = sent(api);
    expect(body?.kind).toBe('deposit');
    expect(body?.invoiceIds).toEqual([DRAFT_ID]);
    expect(body?.changeCurrencies).toEqual([]);
    expect(body?.residue).toBe('credit');
  });
});

describe('the drawer’s refusals', () => {
  const issueRefused = async (answer: () => Response) => {
    const api = invoiceApi();
    api.answers[`/api/billing/invoices/${DRAFT_ID}/issue`] = answer;
    await openFromDueList(api, null);
    await click(buttonNamed(drawer(), 'إصدار دون دفع'));
    await flush(50);
    return drawer().textContent;
  };

  it('issued or voided elsewhere', async () => {
    expect(await issueRefused(() => refusal('not_draft'))).toContain(
      'صدرت هذه الفاتورة أو أُلغيت على جهاز آخر',
    );
  });

  it('a device that is not registered', async () => {
    expect(
      await issueRefused(() => json(403, { error: { code: 'device_required', message: 'Error' } })),
    ).toContain('هذا الجهاز غير مسجّل للاستقبال');
  });

  it('a locked currency on an invoice with a payment', async () => {
    expect(await issueRefused(() => refusal('currency_locked'))).toContain(
      'لا تتغيّر العملة بعد قبض مبلغ',
    );
  });

  it('opens an issued invoice read-only for paying, not editing', async () => {
    await openFromDueList(invoiceApi('receptionist', { open: false }), '2026-000181');
    expect(drawer().textContent).toContain('2026-000184');
    expect(drawer().textContent).not.toContain('أضف خدمة');
  });
});
