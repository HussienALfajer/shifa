// Slice A-06-11b: refund and void (`A06Plan` states `refundFull`, `refundPart`, `refundCredit`,
// `refundDrawer`, `refundNoPerm`, `voidUnpaid`, `voidPaid`, `voidNoPerm`; spec A-06 criteria 13,
// 20, 44; gaps 22–26; improvement 12): the cap in the tender currencies from the preview, a line
// given back, to credit instead of cash, the drawer's shortfall with the SYP offer, a refund above
// what was paid, no permission; a void with its reason and the new draft, a paid invoice refunded or
// credited first, and no permission. Each write carries its command or version.
import { afterEach, describe, expect, it } from 'vitest';
import {
  accountApi,
  dialogNamed,
  moreAction,
  openInvoice,
  paidInvoice,
  refunded,
  refundPreview,
} from './a06-account-support.ts';
import { INVOICE_ID, invoice } from './a06-invoice-support.ts';
import { bodiesOf, buttonNamed, closePage, ID, must } from './a06-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

const refund = () => dialogNamed('refund-dialog');
const voiding = () => dialogNamed('void-dialog');
const line = (currency: string) =>
  must(
    refund().querySelector<HTMLElement>(`[data-slot="refund-line"][data-currency="${currency}"]`),
    `refund line ${currency}`,
  );
const amountOf = (row: HTMLElement) => must(row.querySelector<HTMLInputElement>('input'));

interface SentRefund {
  commandId: string;
  invoiceId?: string;
  reasonCode: string;
  to: string;
  lines?: { currency: string; amount: string }[];
}
const sentRefunds = (api: Parameters<typeof bodiesOf>[0]) =>
  bodiesOf(api, '/billing/refunds') as SentRefund[];

async function openRefund(api = accountApi('accountant', paidInvoice())) {
  await openInvoice(api);
  await moreAction('استرداد');
  await flush(500);
  return api;
}

describe('a refund to cash (refundFull, refundPart)', () => {
  it('offers what was paid in the tender currencies, from the preview (gap 22)', async () => {
    await openRefund();
    expect(refund().textContent).toContain('2026-000185');
    expect(amountOf(line('USD')).value).toBe('10');
    expect(amountOf(line('SYP')).value).toBe('770');
    expect(refund().textContent).toContain('15.30');
  });

  it('names a payment of this device that has no number yet by its time', async () => {
    const inv = paidInvoice();
    const [paid] = inv.payments;
    await openRefund(
      accountApi('accountant', { ...inv, payments: [{ ...must(paid), number: null }] }),
    );
    expect(refund().textContent).toContain('قُبض دون اتصال 10:40');
    expect(refund().textContent).not.toContain('قُبض في إيصال');
  });

  it('sends the reason, the invoice and a command id; untouched lines are the whole refund', async () => {
    const api = await openRefund();
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    const [body] = sentRefunds(api);
    expect(body?.invoiceId).toBe(INVOICE_ID);
    expect(body?.to).toBe('cash');
    expect(body?.reasonCode).toBe('not_provided');
    // Explicit lines are a part refund on the server (floored to cash units, the invoice stays
    // partly paid); the preview's own lines are what it gives back without them (review B1).
    expect(body?.lines).toBeUndefined();
    expect(body?.commandId).toMatch(/^[0-9a-f-]{36}$/);
    expect(document.querySelector('[data-testid="refund-saved"]')?.textContent).toContain(
      '2026-000186',
    );
  });

  it('gives back one line only: a currency left at zero is not sent', async () => {
    const api = await openRefund();
    await type(amountOf(line('USD')), '0');
    await type(amountOf(line('SYP')), '730');
    await flush(500);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    expect(sentRefunds(api)[0]?.lines).toEqual([{ currency: 'SYP', amount: '73000' }]);
  });

  it('says what may still be given back when the refund is above it (409 refund_exceeds_paid)', async () => {
    const api = accountApi('accountant', paidInvoice());
    api.answers['/api/billing/refunds'] = () =>
      json(409, {
        error: {
          code: 'refund_exceeds_paid',
          message: 'Error',
          cap: { base: { currency: 'USD', minor: '1000' }, perCurrency: [] },
        },
      });
    await openRefund(api);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    const note = must(refund().querySelector<HTMLElement>('[data-kind="refund_exceeds_paid"]'));
    expect(note.textContent).toContain('10.00');
  });

  it('retries a refund whose answer was lost with the same command id', async () => {
    const api = accountApi('accountant', paidInvoice());
    let first = true;
    api.answers['/api/billing/refunds'] = () => {
      if (first) {
        first = false;
        throw new TypeError('network');
      }
      return json(201, refunded());
    };
    await openRefund(api);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    expect(refund().querySelector('[data-kind="offline"]')).not.toBeNull();
    await click(buttonNamed(refund(), 'إعادة المحاولة'));
    await flush(50);
    const [one, two] = sentRefunds(api);
    expect(two?.commandId).toBe(one?.commandId);
  });

  it('needs an open drawer for cash (409 no_open_session)', async () => {
    const api = accountApi('accountant', paidInvoice());
    api.answers['/api/billing/refunds'] = () =>
      json(409, { error: { code: 'no_open_session', message: 'Error' } });
    await openRefund(api);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    expect(refund().querySelector('[data-kind="no_open_session"]')).not.toBeNull();
  });
});

describe('after everything paid was given back for a service not given (walk 2026-12-26)', () => {
  const saved = () => must(document.querySelector<HTMLElement>('[data-testid="refund-saved"]'));
  const stands = () => saved().querySelector<HTMLElement>('[data-kind="refund-stands"]');

  it('says the invoice still stands and leads to its void', async () => {
    await openRefund();
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    expect(must(stands()).textContent).toContain('الفاتورة ما زالت قائمة');
    await click(buttonNamed(must(stands()), 'إلغاء الفاتورة'));
    await flush(80);
    expect(document.querySelector('[data-testid="refund-saved"]')).toBeNull();
    expect(voiding().textContent).toContain('سبب الإلغاء');
  });

  it('says it without the way there to whoever may not void', async () => {
    const api = accountApi('accountant', paidInvoice());
    const session = must(api.session);
    api.session = {
      ...session,
      permissions: session.permissions.filter((p) => p !== 'billing.void'),
    };
    await openRefund(api);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    expect(must(stands()).textContent).toContain('الفاتورة ما زالت قائمة');
    expect(must(stands()).querySelector('button')).toBeNull();
  });

  it('is silent when a part stays paid, or the reason is another', async () => {
    const api = accountApi('accountant', paidInvoice());
    const whole = refunded();
    const part = must(whole.invoice);
    api.answers['/api/billing/refunds'] = () =>
      json(201, {
        ...whole,
        invoice: {
          ...part,
          state: 'partly_paid',
          totals: { ...part.totals, paid: { currency: 'SYP', minor: '50000' } },
        },
      });
    await openRefund(api);
    await type(amountOf(line('SYP')), '730');
    await flush(500);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    expect(stands()).toBeNull();
    await closePage();

    const other = accountApi('accountant', paidInvoice());
    other.answers['/api/billing/refunds'] = () =>
      json(201, { ...whole, receipt: { ...whole.receipt, reasonCode: 'patient_request' } });
    await openRefund(other);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    expect(stands()).toBeNull();
  });
});

describe('a refund to the patient’s credit (refundCredit, gap 23)', () => {
  it('sends no lines and says what the credit gains', async () => {
    const api = accountApi('accountant', paidInvoice());
    api.answers['/api/billing/refunds/preview'] = (body) =>
      json(
        200,
        (body as { to: string }).to === 'credit'
          ? refundPreview({
              to: 'credit',
              lines: [],
              toCredit: { currency: 'USD', minor: '1530' },
            })
          : refundPreview(),
      );
    await openRefund(api);
    const credit = must(
      // The option's text sits beside the radio, in the label around it.
      [...refund().querySelectorAll<HTMLElement>('[role="radio"]')].find((r) =>
        r.closest('label')?.textContent.includes('رصيد دائن'),
      ),
    );
    await click(credit);
    await flush(500);
    expect(refund().querySelector('[data-slot="refund-line"]')).toBeNull();
    expect(refund().textContent).toContain('يُحفظ رصيدًا دائنًا');
    await click(buttonNamed(refund(), 'حفظ الرصيد'));
    await flush(50);
    const [body] = sentRefunds(api);
    expect(body?.to).toBe('credit');
    expect(body?.lines).toBeUndefined();
  });
});

describe('the drawer cannot cover it (refundDrawer, gap 24)', () => {
  it('names the currency and gives the whole refund in SYP at the give rate', async () => {
    const api = accountApi('accountant', paidInvoice());
    api.answers['/api/billing/refunds/preview'] = () =>
      json(
        200,
        refundPreview({ drawerShort: ['USD'], sypOffer: { currency: 'SYP', minor: '222000' } }),
      );
    await openRefund(api);
    expect(refund().querySelector('[data-kind="drawer-short"]')?.textContent).toContain('دولار');
    await click(buttonNamed(refund(), 'كله بالليرة: 2,220.00 ل.س'));
    await flush(500);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    expect(sentRefunds(api)[0]?.lines).toEqual([{ currency: 'SYP', amount: '222000' }]);
  });
});

describe('who may refund (refundNoPerm)', () => {
  it('shows reception why, with nothing to send', async () => {
    const api = accountApi('receptionist', paidInvoice());
    await openRefund(api);
    expect(refund().querySelector('[data-kind="refund-denied"]')).not.toBeNull();
    expect(buttonNamed(refund(), 'استرداد').disabled).toBe(true);
    expect(sentRefunds(api)).toHaveLength(0);
  });
});

describe('voiding an unpaid invoice (voidUnpaid, criterion 13, gap 26)', () => {
  it('sends the reason, the note, the new-draft choice and the version it saw', async () => {
    const api = accountApi('accountant', invoice());
    await openInvoice(api);
    await moreAction('إلغاء الفاتورة');
    expect(voiding().textContent).toContain('الإلغاء لا يحذف');
    await click(buttonNamed(voiding(), 'إلغاء الفاتورة'));
    await flush(80);
    const [body] = bodiesOf(api, `/billing/invoices/${INVOICE_ID}/void`) as {
      expectVersion: number;
      reasonCode: string;
      reopenWithLines: boolean;
    }[];
    expect(body?.expectVersion).toBe(3);
    expect(body?.reasonCode).toBe('wrong_service');
    expect(body?.reopenWithLines).toBe(true);
    expect(document.querySelector('[data-testid="void-dialog"]')).toBeNull();
    expect(document.querySelector('[data-slot="invoice-voided"]')).not.toBeNull();
  });

  it('opens the new draft the server made (improvement 12)', async () => {
    const api = accountApi('accountant', invoice());
    const replacement = invoice({ id: ID(63), number: null, state: 'draft', version: 1 });
    api.answers[`/api/billing/invoices/${ID(63)}`] = () => json(200, replacement);
    api.answers[`/api/billing/invoices/${INVOICE_ID}/void`] = () =>
      json(200, { invoice: invoice({ state: 'voided' }), replacement });
    await openInvoice(api);
    await moreAction('إلغاء الفاتورة');
    await click(buttonNamed(voiding(), 'إلغاء الفاتورة'));
    await flush(150);
    const drawer = must(document.querySelector<HTMLElement>('[data-testid="invoice-drawer"]'));
    expect(drawer.textContent).toContain('فاتورة جديدة');
  });

  const voided = (byName: string, replacedById: string | null) =>
    invoice({
      state: 'voided',
      voided: {
        at: '2026-12-10T09:00:00.000Z',
        byName,
        reasonCode: 'wrong_service',
        note: null,
        replacedById,
      },
    });

  it('opens the new draft when the answer of the void was lost and it is sent again', async () => {
    const api = accountApi('accountant', invoice());
    let sent = 0;
    api.answers[`/api/billing/invoices/${INVOICE_ID}/void`] = () => {
      sent += 1;
      // The void was kept, then the answer was lost on the way.
      api.answers[`/api/billing/invoices/${INVOICE_ID}`] = () => json(200, voided('أنا', ID(63)));
      return sent === 1 ? json(502, {}) : errorAnswer(409, 'voided');
    };
    api.answers[`/api/billing/invoices/${ID(63)}`] = () =>
      json(200, invoice({ id: ID(63), number: null, state: 'draft', version: 1 }));
    await openInvoice(api);
    await moreAction('إلغاء الفاتورة');
    await click(buttonNamed(voiding(), 'إلغاء الفاتورة'));
    await flush(80);
    expect(voiding().querySelector('[role="alert"], [role="status"]')).not.toBeNull();
    await click(buttonNamed(voiding(), 'إلغاء الفاتورة'));
    await flush(150);
    expect(sent).toBe(2);
    expect(document.querySelector('[data-testid="void-dialog"]')).toBeNull();
    const drawer = must(document.querySelector<HTMLElement>('[data-testid="invoice-drawer"]'));
    expect(drawer.textContent).toContain('فاتورة جديدة');
  });

  it('says it is already voided when somebody else did it, and shows it so', async () => {
    const api = accountApi('accountant', invoice());
    api.answers[`/api/billing/invoices/${INVOICE_ID}/void`] = () => {
      api.answers[`/api/billing/invoices/${INVOICE_ID}`] = () => json(200, voided('غيري', ID(63)));
      return errorAnswer(409, 'voided');
    };
    await openInvoice(api);
    await moreAction('إلغاء الفاتورة');
    await click(buttonNamed(voiding(), 'إلغاء الفاتورة'));
    await flush(150);
    expect(voiding().textContent).toContain('الفاتورة ملغاة');
    await click(buttonNamed(voiding(), 'إلغاء'));
    await flush(50);
    expect(document.querySelector('[data-slot="invoice-voided"]')).not.toBeNull();
  });

  it('shows reception why, with nothing to send (voidNoPerm)', async () => {
    const api = accountApi('receptionist', invoice());
    await openInvoice(api);
    await moreAction('إلغاء الفاتورة');
    expect(voiding().querySelector('[data-kind="void-denied"]')).not.toBeNull();
    expect(buttonNamed(voiding(), 'إلغاء الفاتورة').disabled).toBe(true);
  });
});

describe('voiding an invoice with payments (voidPaid, gap 25)', () => {
  it('asks to refund or credit first, then voids', async () => {
    const api = accountApi('accountant', paidInvoice());
    await openInvoice(api);
    await moreAction('إلغاء الفاتورة');
    expect(voiding().textContent).toContain('على الفاتورة دفعات');
    await click(buttonNamed(voiding(), 'استرداد ثم الإلغاء'));
    await flush(500);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(80);
    expect(sentRefunds(api)).toHaveLength(1);
    // The refund done, the void is offered again on the invoice as it now is.
    await click(buttonNamed(voiding(), 'إلغاء الفاتورة'));
    await flush(80);
    const [body] = bodiesOf(api, `/billing/invoices/${INVOICE_ID}/void`) as {
      expectVersion: number;
    }[];
    expect(body?.expectVersion).toBe(5);
  });

  it('keeps the paid amount as credit first, to credit', async () => {
    const api = accountApi('accountant', paidInvoice());
    await openInvoice(api);
    await moreAction('إلغاء الفاتورة');
    await click(buttonNamed(voiding(), 'حفظ المدفوع رصيدًا ثم الإلغاء'));
    await flush(500);
    await click(buttonNamed(refund(), 'حفظ الرصيد'));
    await flush(80);
    expect(sentRefunds(api)[0]?.to).toBe('credit');
  });

  it('turns a 409 has_payments into the refund-first choice', async () => {
    const api = accountApi('accountant', invoice());
    api.answers[`/api/billing/invoices/${INVOICE_ID}/void`] = () =>
      json(409, {
        error: {
          code: 'has_payments',
          message: 'Error',
          paid: { currency: 'SYP', minor: '50000' },
        },
      });
    await openInvoice(api);
    await moreAction('إلغاء الفاتورة');
    await click(buttonNamed(voiding(), 'إلغاء الفاتورة'));
    await flush(80);
    expect(voiding().textContent).toContain('على الفاتورة دفعات');
    expect(voiding().textContent).toContain('500.00');
  });
});
