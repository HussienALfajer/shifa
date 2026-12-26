// Slice A-06-11a: the invoice drawer (`A06Invoice`; spec A-06 criteria 11–19; improvements 5–7;
// gaps 8–12, 28; OD-217, OD-218): opened from «بانتظار الدفع اليوم», its lines with how each was
// priced and converted, the totals with today's equivalents in the branch's zone, the payments
// (credit spent as its own row), the earlier open balance with its branch, issuing without payment
// (commandId and expectVersion), a change on another device drawn at once, no open drawer, and who
// may open it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  closePage as closeDetail,
  detailApi,
  routerOf as detailRouter,
  openDetail,
} from './a04-detail-support.tsx';
import { a04Session } from './a04-support.ts';
import {
  DRAFT_ID,
  draft,
  drawer,
  INVOICE_ID,
  invoice,
  invoiceApi,
  openFromDueList,
} from './a06-invoice-support.ts';
import { bodiesOf, buttonNamed, closePage, hasButton, ID, openPage } from './a06-support.ts';
import { click, field, flush, type } from './render.tsx';
import { json } from './support.ts';

afterEach(closePage);
afterEach(closeDetail);

const text = () => drawer().textContent;

describe('the drawer from «بانتظار الدفع اليوم»', () => {
  it('opens a draft with its lines, how each was priced, and the totals with equivalents', async () => {
    await openFromDueList(invoiceApi(), null);
    expect(text()).toContain('فاتورة جديدة');
    expect(text()).toContain('معاينة');
    expect(text()).toContain('من نوع الموعد');
    expect(text()).toContain('سعر الفرع');
    expect(text()).toContain('يعادل');
    expect(text()).toContain('145.25');
    expect(text()).toContain('2,226.25');
    expect(text()).toContain('بأسعار الساعة 09:05');
  });

  it('answered with the invoice the appointment already has, says so and where an extra service goes', async () => {
    const bench = detailApi();
    const paid = invoice({ state: 'paid' });
    bench.api.session = a04Session('reception', ['billing.view', 'billing.charge']);
    const billing = invoiceApi('receptionist', { inv: paid });
    for (const [path, answer] of Object.entries(billing.answers)) {
      if (path.startsWith('/api/billing')) bench.api.answers[path] = answer;
    }
    bench.api.answers['/api/billing/invoices'] = () => json(200, paid);
    await click(buttonNamed(await openDetail(bench), 'فاتورة'));
    await flush(150);
    expect(bodiesOf(bench.api, '/billing/invoices')).toHaveLength(1);
    const note = drawer().querySelector('[data-kind="hasIssued"]');
    expect(note?.textContent).toContain('لهذا الموعد فاتورة صادرة');
    // The next button is named: it opens the chart, not another invoice.
    expect(note?.textContent).toContain('من ملف المريض، زر «فاتورة»');
    await click(buttonNamed(drawer(), 'فتح الملف'));
    await flush(50);
    expect(detailRouter().state.location.pathname).toBe(`/patients/${paid.patient.id}`);
  });

  it('opened by its number, an invoice explains nothing', async () => {
    await openFromDueList(invoiceApi(), '2026-000181');
    expect(drawer().querySelector('[data-kind="hasIssued"]')).toBeNull();
  });

  it('issues a draft without payment, with a command id and the version it saw', async () => {
    const api = invoiceApi();
    await openFromDueList(api, null);
    await click(buttonNamed(drawer(), 'إصدار دون دفع'));
    await flush(50);
    const [body] = bodiesOf(api, `/billing/invoices/${DRAFT_ID}/issue`) as {
      commandId: string;
      deviceTime: string;
      expectVersion: number;
    }[];
    expect(body?.expectVersion).toBe(3);
    expect(body?.commandId).toMatch(/^[0-9a-f-]{36}$/);
    expect(text()).toContain('فاتورة 2026-000184');
  });

  it('retries an issue whose answer was lost with the same command id', async () => {
    const api = invoiceApi();
    let first = true;
    api.answers[`/api/billing/invoices/${DRAFT_ID}/issue`] = () => {
      if (first) {
        first = false;
        throw new TypeError('network');
      }
      return json(201, invoice({ id: DRAFT_ID, version: 4 }));
    };
    await openFromDueList(api, null);
    await click(buttonNamed(drawer(), 'إصدار دون دفع'));
    await flush(50);
    expect(drawer().querySelector('[data-kind="offline"]')).not.toBeNull();
    await click(buttonNamed(drawer(), 'إصدار دون دفع'));
    await flush(50);
    const bodies = bodiesOf(api, `/billing/invoices/${DRAFT_ID}/issue`) as { commandId: string }[];
    expect(bodies).toHaveLength(2);
    expect(bodies[1]?.commandId).toBe(bodies[0]?.commandId);
  });

  it('draws the invoice another device saved at once, with who saved it (improvement 7)', async () => {
    const api = invoiceApi();
    api.answers[`/api/billing/invoices/${DRAFT_ID}/issue`] = () =>
      json(409, {
        error: {
          code: 'stale',
          message: 'Error',
          invoice: invoice({ id: DRAFT_ID, version: 5, issuedByName: 'سلمى' }),
        },
      });
    await openFromDueList(api, null);
    await click(buttonNamed(drawer(), 'إصدار دون دفع'));
    await flush(50);
    const note = drawer().querySelector('[data-kind="stale"]');
    expect(note?.textContent).toContain('تغيّرت الفاتورة على جهاز آخر');
    expect(note?.textContent).toContain('سلمى');
    expect(text()).toContain('فاتورة 2026-000184');
  });

  it('takes one edit at a time: no second before the first is saved (a false «stale»)', async () => {
    const api = invoiceApi();
    const service = {
      id: ID(54),
      name: 'تصوير شعاعي',
      code: null,
      currency: 'USD',
      price: { currency: 'USD', minor: '500' },
      priceSource: 'branch',
      appointmentTypeIds: [],
    };
    api.answers['/api/billing/services/frequent'] = () => json(200, { items: [service] });
    api.answers['/api/billing/services'] = () => json(200, { items: [service] });
    const wait = Promise.withResolvers<undefined>();
    api.answers[`/api/billing/invoices/${DRAFT_ID}`] = async (body) => {
      if (body === undefined) return json(200, draft());
      await wait.promise;
      return json(200, draft({ version: 4 }));
    };
    await openFromDueList(api, null);
    const chip = () => buttonNamed(drawer(), 'تصوير شعاعي · 5.00 دولار');
    await click(chip());
    await click(chip());
    expect(bodiesOf(api, `/billing/invoices/${DRAFT_ID}`)).toHaveLength(1);
    expect(chip().disabled).toBe(true);
    expect(buttonNamed(drawer(), 'خيارات السطر 1').disabled).toBe(true);
    expect(buttonNamed(drawer(), 'تغيير العملة').disabled).toBe(true);
    expect(buttonNamed(drawer(), 'إضافة خصم').disabled).toBe(true);
    expect(text()).toContain('جارٍ الحفظ');
    // The search keeps the focus of who types the next service; a choice waits.
    const search = field(drawer(), 'أضف خدمة');
    expect(search.disabled).toBe(false);
    search.focus();
    await type(search, 'تصوير');
    await flush(50);
    const option = document.querySelector<HTMLElement>('[role="option"]');
    if (!option) throw new Error('no service offered');
    await click(option);
    expect(bodiesOf(api, `/billing/invoices/${DRAFT_ID}`)).toHaveLength(1);
    expect(document.activeElement).toBe(search);
    wait.resolve(undefined);
    await flush(50);
    expect(text()).not.toContain('جارٍ الحفظ');
    expect(chip().disabled).toBe(false);
    expect(drawer().querySelector('[data-kind="stale"]')).toBeNull();
  });

  const tooLarge = (path: string) => {
    const api = invoiceApi();
    api.answers[`/api/billing/invoices/${DRAFT_ID}`] = (body) =>
      body === undefined
        ? json(200, draft())
        : json(400, {
            error: {
              code: 'validation_failed',
              message: 'Error',
              details: [{ path, code: 'custom', reason: 'discount_value' }],
            },
          });
    return api;
  };

  it('says at the field that the invoice’s discount is more than the invoice', async () => {
    await openFromDueList(tooLarge('body.discount.value'), null);
    await click(buttonNamed(drawer(), 'إضافة خصم'));
    await type(field(drawer(), 'الخصم'), '100');
    await click(buttonNamed(drawer(), 'تطبيق'));
    await flush(50);
    expect(field(drawer(), 'الخصم').getAttribute('aria-invalid')).toBe('true');
    expect(text()).toContain('الخصم أكبر من مجموع الفاتورة. المطلوب مبلغ أقل.');
    expect(drawer().querySelector('[data-kind="discountTooLarge"]')).toBeNull();
    // Said of what was sent, not of the next figure.
    await type(field(drawer(), 'الخصم'), '1');
    expect(text()).not.toContain('الخصم أكبر من مجموع الفاتورة');
  });

  it('says that a line’s discount is more than what it is taken off, and what to do', async () => {
    await openFromDueList(tooLarge('body.lines.0.discount.value'), null);
    await click(buttonNamed(drawer(), 'خيارات السطر 1'));
    await flush(30);
    const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((i) =>
      i.textContent.includes('خصم'),
    );
    if (!item) throw new Error('no discount in the line’s menu');
    await click(item);
    await flush(30);
    await type(field(drawer(), item.textContent), '9000');
    const shown: Element[] = [];
    const spy = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
      this: Element,
    ) {
      shown.push(this);
    });
    await click(buttonNamed(drawer(), 'تطبيق'));
    await flush(50);
    spy.mockRestore();
    const note = drawer().querySelector('[data-kind="discountTooLarge"]');
    // On a phone the button is a screen below the note.
    expect(shown.some((e) => note !== null && e.contains(note))).toBe(true);
    expect(note?.textContent).toContain('الخصم أكبر من المبلغ الذي يُخصم منه');
    expect(note?.textContent).toContain('يمكن تخفيض الخصم أو إزالته');
  });

  it('refuses to issue an empty draft', async () => {
    const api = invoiceApi();
    api.answers[`/api/billing/invoices/${DRAFT_ID}`] = () => json(200, draft({ lines: [] }));
    await openFromDueList(api, null);
    expect(buttonNamed(drawer(), 'إصدار دون دفع').disabled).toBe(true);
    expect(text()).toContain('لا خدمات بعد');
  });
});

describe('an issued invoice', () => {
  it('lists credit spent apart from the cash part, and the earlier open balance with its branch', async () => {
    const api = invoiceApi('receptionist', {
      open: false,
      inv: invoice({
        state: 'partly_paid',
        payments: [
          {
            receiptId: ID(91),
            number: '2026-000010',
            kind: 'credit_applied',
            amount: { currency: 'SYP', minor: '50000' },
            at: '2026-12-02T07:00:00.000Z',
          },
          {
            receiptId: ID(91),
            number: '2026-000010',
            kind: 'payment',
            amount: { currency: 'SYP', minor: '50000' },
            at: '2026-12-02T07:00:00.000Z',
          },
        ],
        openBalanceElsewhere: [
          {
            id: ID(65),
            number: '2026-000150',
            balance: { currency: 'SYP', minor: '30000' },
            branchId: ID(3),
            branchName: 'فرع اعزاز',
          },
        ],
      }),
    });
    await openFromDueList(api, '2026-000181');
    const kinds = [...drawer().querySelectorAll('[data-slot="invoice-payment"]')].map((r) =>
      r.getAttribute('data-kind'),
    );
    expect(kinds).toEqual(['credit_applied', 'payment']);
    expect(text()).toContain('من رصيد المريض');
    expect(text()).toContain('فرع اعزاز');
    expect(text()).toContain('2026-000150');
  });

  it('waits for the member’s own drawer before paying: «افتح صندوقك أولًا»', async () => {
    await openFromDueList(invoiceApi('receptionist', { open: false }), '2026-000181');
    expect(buttonNamed(drawer(), 'دفع').disabled).toBe(true);
    expect(drawer().querySelector('[data-slot="no-session"]')?.textContent).toBe(
      'افتح صندوقك أولًا',
    );
  });

  it('shows a voided invoice with its reason and the replacement', async () => {
    const api = invoiceApi('receptionist', {
      inv: invoice({
        state: 'voided',
        voided: {
          reasonCode: 'wrong_service',
          at: '2026-12-02T07:30:00.000Z',
          byName: 'سلمى',
          note: null,
          replacedById: DRAFT_ID,
        },
      }),
    });
    await openFromDueList(api, '2026-000181');
    expect(text()).toContain('خدمة خاطئة');
    expect(hasButton(drawer(), 'فتح الفاتورة البديلة')).toBe(true);
  });
});

describe('who opens it', () => {
  it('draws no button for a support session', async () => {
    const root = await openPage(invoiceApi('support'), '/billing');
    expect(hasButton(root, 'دفع')).toBe(false);
    expect(hasButton(root, 'فاتورة')).toBe(false);
  });

  it('a missing invoice says so', async () => {
    const api = invoiceApi();
    api.answers[`/api/billing/invoices/${INVOICE_ID}`] = () =>
      json(404, { error: { code: 'not_found', message: 'Error' } });
    await openFromDueList(api, '2026-000181');
    expect(text()).toContain('لم نجد هذه الفاتورة');
  });
});
