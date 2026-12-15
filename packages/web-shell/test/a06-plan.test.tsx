// Slice A-06-11b: the installment plan (`A06Plan` states `planNew`, `planMismatch`, `planView`,
// `planEdit`; spec A-06 criteria 19, 43; gap 21; improvements 11, 13): a new plan for what is left,
// a live check that the rows add up, the server's `plan_sum_mismatch` with its difference, an
// overdue installment and paying it, editing after a payment with the paid row kept, a stale plan,
// and saving then taking the down payment.
import { afterEach, describe, expect, it } from 'vitest';
import {
  accountApi,
  dialogNamed,
  implant,
  moreAction,
  onPlan,
  openInvoice,
  paidInvoice,
} from './a06-account-support.ts';
import { INVOICE_ID } from './a06-invoice-support.ts';
import { bodiesOf, buttonNamed, closePage, must } from './a06-support.ts';
import { click, flush, type } from './render.tsx';
import { json } from './support.ts';

afterEach(closePage);

const plan = () => dialogNamed('plan-dialog');
const rows = () => [...plan().querySelectorAll<HTMLElement>('[data-slot="plan-row"]')];
// The amount, not the date picker's segments (which are spinbuttons too).
const amountOf = (row: HTMLElement | undefined) =>
  must(
    must(row, 'plan row').querySelector<HTMLInputElement>(
      '[data-slot="plan-amount"] input[role="spinbutton"]',
    ),
  );
const check = () => must(plan().querySelector<HTMLElement>('[data-slot="plan-check"]'));

interface SentPlan {
  expectVersion: number;
  downPayment: string;
  installments: { dueDate: string; amount: string }[];
}
const sentPlan = (api: Parameters<typeof bodiesOf>[0]) =>
  bodiesOf(api, `/billing/invoices/${INVOICE_ID}/plan`) as SentPlan[];

async function openPlan(api = accountApi('receptionist', implant())) {
  await openInvoice(api);
  await moreAction('خطة تقسيط');
  return api;
}

describe('a new plan (planNew)', () => {
  it('starts with a down payment and three monthly installments that add up to what is left', async () => {
    await openPlan();
    expect(plan().textContent).toContain('بلا فوائد');
    expect(rows()).toHaveLength(4);
    expect(rows()[0]?.textContent).toContain('دفعة أولى');
    expect(check().dataset['state']).toBe('ok');
    expect(check().textContent).toContain('400.00');
  });

  it('saves the plan in minor units with the version it saw', async () => {
    const api = await openPlan();
    await click(buttonNamed(plan(), 'حفظ الخطة'));
    await flush(50);
    const [body] = sentPlan(api);
    expect(body?.expectVersion).toBe(3);
    expect(body?.downPayment).toBe('10000');
    expect(body?.installments.map((i) => i.amount)).toEqual(['10000', '10000', '10000']);
    const dates = body?.installments.map((i) => i.dueDate) ?? [];
    expect([...dates].sort()).toEqual(dates);
    expect(new Set(dates).size).toBe(3);
  });

  it('adds an installment and spreads what is left evenly (improvement 11)', async () => {
    const api = await openPlan();
    await click(buttonNamed(plan(), 'إضافة قسط'));
    expect(rows()).toHaveLength(5);
    await click(buttonNamed(plan(), 'توزيع الباقي بالتساوي شهريًا'));
    expect(check().dataset['state']).toBe('ok');
    await click(buttonNamed(plan(), 'حفظ الخطة'));
    await flush(50);
    expect(sentPlan(api)[0]?.installments.map((i) => i.amount)).toEqual([
      '7500',
      '7500',
      '7500',
      '7500',
    ]);
  });
});

describe('rows that do not add up (planMismatch)', () => {
  it('says how much is missing and keeps both saves disabled', async () => {
    const api = await openPlan();
    await type(amountOf(rows()[3]), '50');
    await flush(20);
    expect(check().dataset['state']).toBe('bad');
    expect(check().textContent).toContain('ينقص 50.00');
    expect(buttonNamed(plan(), 'حفظ الخطة').disabled).toBe(true);
    expect(buttonNamed(plan(), 'حفظ وقبض الدفعة الأولى').disabled).toBe(true);
    expect(sentPlan(api)).toHaveLength(0);
  });

  it('draws the server’s difference when the invoice moved meanwhile', async () => {
    const api = accountApi('receptionist', implant());
    api.answers[`/api/billing/invoices/${INVOICE_ID}/plan`] = () =>
      json(400, {
        error: {
          code: 'validation_failed',
          message: 'Error',
          details: [{ path: 'body.installments', code: 'custom', reason: 'plan_sum_mismatch' }],
          difference: { currency: 'USD', minor: '-5000' },
        },
      });
    await openPlan(api);
    await click(buttonNamed(plan(), 'حفظ الخطة'));
    await flush(50);
    const note = must(plan().querySelector<HTMLElement>('[data-kind="plan_sum_mismatch"]'));
    expect(note.textContent).toContain('50.00');
  });

  it('names a date before today', async () => {
    const api = accountApi('receptionist', implant());
    api.answers[`/api/billing/invoices/${INVOICE_ID}/plan`] = () =>
      json(400, {
        error: {
          code: 'validation_failed',
          message: 'Error',
          details: [
            { path: 'body.installments.1.dueDate', code: 'custom', reason: 'past_due_date' },
          ],
        },
      });
    await openPlan(api);
    await click(buttonNamed(plan(), 'حفظ الخطة'));
    await flush(50);
    expect(plan().querySelector('[data-kind="past_due_date"]')).not.toBeNull();
  });
});

describe('saving and taking the down payment', () => {
  it('opens the payment dialog once the plan is saved', async () => {
    const api = await openPlan();
    await click(buttonNamed(plan(), 'حفظ وقبض الدفعة الأولى'));
    await flush(150);
    expect(sentPlan(api)).toHaveLength(1);
    expect(document.querySelector('[data-testid="plan-dialog"]')).toBeNull();
    expect(document.querySelector('[data-testid="pay-dialog"]')).not.toBeNull();
  });

  it('without an open drawer saves the plan only', async () => {
    await openPlan(accountApi('receptionist', implant(), { open: false }));
    expect(buttonNamed(plan(), 'حفظ وقبض الدفعة الأولى').disabled).toBe(true);
    expect(buttonNamed(plan(), 'حفظ الخطة').disabled).toBe(false);
  });
});

describe('a plan with an overdue installment (planView)', () => {
  it('lists the down payment and installments with their state and days late', async () => {
    await openPlan(accountApi('receptionist', onPlan()));
    expect(plan().textContent).toContain('قسط متأخر');
    expect(plan().textContent).toContain('متأخر 9 أيام');
    expect(plan().textContent).toContain('مقبوضة');
    expect(plan().textContent).toContain('2026-000099');
    expect(plan().querySelectorAll('[data-slot="plan-view-row"]')).toHaveLength(4);
  });

  it('pays the overdue installment from the plan', async () => {
    await openPlan(accountApi('receptionist', onPlan()));
    await click(buttonNamed(plan(), 'دفع القسط المتأخر'));
    await flush(150);
    expect(document.querySelector('[data-testid="pay-dialog"]')).not.toBeNull();
  });
});

describe('editing a plan after a payment (planEdit)', () => {
  it('keeps the paid down payment locked and sends it unchanged', async () => {
    const api = await openPlan(accountApi('receptionist', onPlan()));
    await click(buttonNamed(plan(), 'تعديل الخطة'));
    const first = must(rows()[0]);
    expect(first.dataset['locked']).toBe('true');
    expect(amountOf(first).disabled).toBe(true);
    expect(plan().textContent).toContain('ما قُبض لا يتغيّر');
    expect(check().dataset['state']).toBe('ok');
    await click(buttonNamed(plan(), 'حفظ التعديل'));
    await flush(50);
    const [body] = sentPlan(api);
    expect(body?.expectVersion).toBe(6);
    expect(body?.downPayment).toBe('30000');
    expect(body?.installments.map((i) => i.amount)).toEqual(['40000', '40000', '40000']);
  });

  it('draws a plan another device saved, with who saved it (409 stale)', async () => {
    const api = accountApi('receptionist', onPlan());
    api.answers[`/api/billing/invoices/${INVOICE_ID}/plan`] = () =>
      json(409, {
        error: {
          code: 'stale',
          message: 'Error',
          invoice: onPlan({ version: 7 }),
          stale: { updatedAt: new Date().toISOString(), updatedByName: 'غادة' },
        },
      });
    await openPlan(api);
    await click(buttonNamed(plan(), 'تعديل الخطة'));
    await click(buttonNamed(plan(), 'حفظ التعديل'));
    await flush(50);
    expect(plan().querySelector('[data-kind="stale"]')).not.toBeNull();
  });

  it('says a paid installment cannot change (409 paid_installment_locked)', async () => {
    const api = accountApi('receptionist', onPlan());
    api.answers[`/api/billing/invoices/${INVOICE_ID}/plan`] = () =>
      json(409, { error: { code: 'paid_installment_locked', message: 'Error' } });
    await openPlan(api);
    await click(buttonNamed(plan(), 'تعديل الخطة'));
    await click(buttonNamed(plan(), 'حفظ التعديل'));
    await flush(50);
    expect(plan().querySelector('[data-kind="paid_installment_locked"]')).not.toBeNull();
  });
});

describe('when a plan is offered', () => {
  it('is not offered on a paid invoice, where a refund is', async () => {
    await openInvoice(accountApi('receptionist', paidInvoice()));
    const drawer = must(document.querySelector<HTMLElement>('[data-testid="invoice-drawer"]'));
    await click(buttonNamed(drawer, 'المزيد'));
    await flush(20);
    const items = [...document.querySelectorAll('[role="menuitem"]')].map((m) => m.textContent);
    expect(items.some((t) => t.includes('خطة تقسيط'))).toBe(false);
    expect(items.some((t) => t.includes('استرداد'))).toBe(true);
  });
});
