// From a refund to the void (walk of 2026-12-26 and its review; spec A-06 criteria 13, 20):
// once everything paid was given back for a service not given, the refund says that the invoice
// still stands and leads to «إلغاء الفاتورة»; a part refund does not, taken «كله بالليرة» or not;
// and what is left below a cash unit goes to the patient's credit, for no cash can give it back.
// The refund and the void by themselves: a06-refund.test.tsx.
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
import { INVOICE_ID } from './a06-invoice-support.ts';
import { bodiesOf, buttonNamed, closePage, hasButton, must } from './a06-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

const refund = () => dialogNamed('refund-dialog');
const voiding = () => dialogNamed('void-dialog');
const saved = () => must(document.querySelector<HTMLElement>('[data-testid="refund-saved"]'));
const stands = () => saved().querySelector<HTMLElement>('[data-kind="refund-stands"]');
const field = (currency: string) =>
  must(
    refund().querySelector<HTMLInputElement>(
      `[data-slot="refund-line"][data-currency="${currency}"] input`,
    ),
    currency,
  );
const ALL_SYP = 'كله بالليرة: 2,210.00 ل.س';
const syp = (minor: string) => ({ currency: 'SYP' as const, minor });
const voids = (api: Parameters<typeof bodiesOf>[0]) =>
  bodiesOf(api, `/billing/invoices/${INVOICE_ID}/void`);
/** What a void records when the refund's note led to it. */
const NOT_PROVIDED = expect.objectContaining({
  reasonCode: 'other',
  note: 'خدمة لم تُقدَّم',
  reopenWithLines: false,
}) as unknown;

async function openRefund(api = accountApi('accountant', paidInvoice())) {
  await openInvoice(api);
  await moreAction('استرداد');
  await flush(500);
  return api;
}

/** The invoice after a refund that left `paid` on it. */
const leaving = (paid: string) => {
  const whole = refunded();
  const inv = must(whole.invoice);
  return {
    ...whole,
    invoice: { ...inv, state: 'partly_paid', totals: { ...inv.totals, paid: syp(paid) } },
  };
};

describe('after everything paid was given back for a service not given', () => {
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

  it('voids for the reason of the refund, with no new draft of a service not given', async () => {
    const api = await openRefund();
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    await click(buttonNamed(must(stands()), 'إلغاء الفاتورة'));
    await flush(80);
    expect(voiding().textContent).toContain('سبب آخر');
    expect(voiding().textContent).not.toContain('خدمة خاطئة');
    await click(buttonNamed(voiding(), 'إلغاء الفاتورة'));
    await flush(80);
    expect(voids(api)).toEqual([NOT_PROVIDED]);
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
    api.answers['/api/billing/refunds'] = () => json(201, leaving('50000'));
    await openRefund(api);
    await type(field('SYP'), '730');
    await flush(500);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    expect(stands()).toBeNull();
    await closePage();

    const whole = refunded();
    const other = accountApi('accountant', paidInvoice());
    other.answers['/api/billing/refunds'] = () =>
      json(201, { ...whole, receipt: { ...whole.receipt, reasonCode: 'patient_request' } });
    await openRefund(other);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    expect(stands()).toBeNull();
  });

  it('is silent when only a part was taken «كله بالليرة»', async () => {
    const api = accountApi('accountant', paidInvoice());
    // The drawer is short of the part's dollars: 5 of the 10 paid, offered in pounds.
    api.answers['/api/billing/refunds/preview'] = (body) =>
      json(
        200,
        (body as { lines?: unknown }).lines === undefined
          ? refundPreview()
          : refundPreview({
              total: { currency: 'USD', minor: '500' },
              drawerShort: ['USD'],
              sypOffer: syp('72000'),
            }),
      );
    api.answers['/api/billing/refunds'] = () => json(201, leaving('150000'));
    await openRefund(api);
    await type(field('SYP'), '0');
    await type(field('USD'), '5');
    await flush(500);
    await click(buttonNamed(refund(), 'كله بالليرة: 720.00 ل.س'));
    await flush(500);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    expect(saved()).not.toBeNull();
    expect(stands()).toBeNull();
  });
});

describe('what is left is below a cash unit', () => {
  /** 2,226.25 paid, 2,210.00 given back in pounds: 5.81 stays, which no cash can give back. */
  function walkApi() {
    const api = accountApi('accountant', paidInvoice());
    let left = false;
    api.answers['/api/billing/refunds/preview'] = (body) => {
      if ((body as { to: string }).to === 'credit') {
        return json(
          200,
          refundPreview({ to: 'credit', lines: [], toCredit: { currency: 'USD', minor: '4' } }),
        );
      }
      if (left) return errorAnswer(409, 'refund_exceeds_paid');
      return json(200, refundPreview({ drawerShort: ['USD'], sypOffer: syp('221000') }));
    };
    api.answers['/api/billing/refunds'] = (body) => {
      if ((body as { to: string }).to === 'credit') return json(201, refunded());
      left = true;
      const after = leaving('581');
      api.answers[`/api/billing/invoices/${INVOICE_ID}`] = () => json(200, after.invoice);
      return json(201, after);
    };
    return api;
  }

  it('goes from «كله بالليرة» through the credit to the void, with no refusal on the way', async () => {
    const api = await openRefund(walkApi());
    await click(buttonNamed(refund(), ALL_SYP));
    await flush(500);
    await click(buttonNamed(refund(), 'استرداد'));
    await flush(50);
    await click(buttonNamed(must(stands()), 'إلغاء الفاتورة'));
    await flush(80);
    // Cash would be refused: only the credit is offered, with the reason.
    expect(voiding().textContent).toContain('5.81');
    expect(voiding().textContent).toContain('أقل من أصغر مبلغ يُعاد نقدًا');
    expect(hasButton(voiding(), 'استرداد ثم الإلغاء')).toBe(false);
    await click(buttonNamed(voiding(), 'حفظ المدفوع رصيدًا ثم الإلغاء'));
    await flush(500);
    expect(refund().querySelector('[data-kind="refund_exceeds_paid"]')).toBeNull();
    await click(buttonNamed(refund(), 'حفظ الرصيد'));
    await flush(80);
    await click(buttonNamed(voiding(), 'إلغاء الفاتورة'));
    await flush(80);
    // Why it is voided is kept through the credit step.
    expect(voids(api)).toEqual([NOT_PROVIDED]);
    expect(document.querySelector('[data-testid="void-dialog"]')).toBeNull();
  });

  it('keeps both ways when the cash is refused for another reason (no open drawer)', async () => {
    const api = accountApi('accountant', paidInvoice());
    api.answers['/api/billing/refunds/preview'] = () => errorAnswer(409, 'no_open_session');
    await openInvoice(api);
    await moreAction('إلغاء الفاتورة');
    expect(buttonNamed(voiding(), 'استرداد ثم الإلغاء').disabled).toBe(false);
    expect(hasButton(voiding(), 'حفظ المدفوع رصيدًا ثم الإلغاء')).toBe(true);
  });
});
