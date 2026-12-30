// Slice B-02-08, the invoice of treatments elsewhere (spec B-02b criteria 2, 16, 19; the backlog of
// B-02-07): a reduced one on the screen and on paper, what the drawer leaves alone on a draft, and the
// installment that is overdue at the head of the visit and of the chart.
import { createI18n } from '@shifa/i18n/runtime';
import { afterEach, describe, expect, it } from 'vitest';
import { invoiceDoc } from '../src/billing/print/print-docs.ts';
import type { BillingText } from '../src/billing/text.ts';
import { must } from './a03-support.ts';
import { closePage, dialog, one, openPage } from './a05d-support.ts';
import { balance } from './a06-account-support.ts';
import {
  DRAFT_ID,
  draft,
  drawer,
  invoice,
  invoiceApi,
  openFromDueList,
} from './a06-invoice-support.ts';
import { invoicePrint } from './a06-print-support.ts';
import { closePage as closeBilling, hasButton } from './a06-support.ts';
import { ALERTS_API, alerts, CHART_PAGE, PATIENT, recordApi } from './a07-chart-support.ts';
import { a07Api, VISIT_PAGE, visit } from './a07-visit-support.ts';
import { nextId } from './b01-teeth-support.ts';
import { usd } from './b02-charging-support.ts';
import { DESK_KEYS, deskApi } from './b02-desk-support.ts';
import { agreed, openMoney, toAccount } from './b02-money-support.ts';
import { seen, ZIRCONIA } from './b02-plans-support.ts';
import { click, flush } from './render.tsx';
import { json } from './support.ts';

afterEach(closePage);
afterEach(closeBilling);

const menuOf = async (root: ParentNode, label: string) => {
  await click(one(`button[aria-label="${label}"]`, root));
  await flush(40);
  return [...document.querySelectorAll('[role="menuitem"]')].map((m) => m.textContent.trim());
};

describe('a reduced invoice', () => {
  const reduced = () => {
    const server = agreed(4700);
    server.stopCharged(server.first.id, {
      ...{ commandId: nextId(), itemIds: [server.itemOf(ZIRCONIA.name)] },
      versions: server.stopPreview(server.first.id, [server.itemOf(ZIRCONIA.name)]).versions,
      ...{ reason: 'سافر المريض', excessAs: null },
    });
    return server;
  };

  it('says in the drawer what left it, by which number and why, and is never voided', async () => {
    await openMoney(reduced());
    await toAccount();
    await click(one('[aria-label="افتحها: الفاتورة 2026-000412"]'));
    await flush(100);
    const words = seen(dialog().textContent);
    expect(words).toContain('أُخرج بالتخفيض 1');
    expect(words).toContain('المجموع عند الإصدار235.00 دولار');
    expect(words).toContain('− 120.00 دولار');
    expect(words).toContain('المجموع الآن115.00 دولار');
    expect(words).toContain('سبب التخفيض 1: سافر المريض');
    const more = await menuOf(dialog(), 'المزيد');
    expect(more.some((m) => m.includes('إلغاء'))).toBe(false);
    expect(more.length).toBeGreaterThan(0);
  });

  it('says it on paper, between the total and what was paid', () => {
    const i18n = createI18n();
    const text: BillingText = (key, values) => i18n.t(key, { ns: 'billing', ...values });
    const p = invoicePrint();
    const { total } = p.totals;
    const print = invoicePrint({
      reduced: { ...total, minor: '10000' },
      totals: { ...p.totals, total: { ...total, minor: '50000' } },
    });
    const rows = invoiceDoc(text, print).lines.flatMap((l) =>
      l.kind === 'row' ? [`${l.label}: ${l.value}`] : [],
    );
    const at = rows.findIndex((r) => r.startsWith('المجموع: '));
    expect(rows[at + 1]).toContain('التخفيض: 100.00');
    expect(rows[at + 2]).toContain('المجموع بعد التخفيض: 400.00');
    const whole = invoiceDoc(text, p).lines;
    expect(whole.some((l) => l.kind === 'row' && l.label === 'التخفيض')).toBe(false);
  });
});

describe('a treatment’s line on a draft', () => {
  const open = async (treatment: 'plan' | 'chair' | null) => {
    const api = invoiceApi();
    const [line] = invoice().lines;
    const held = draft({
      lines: [{ ...must(line, 'a line'), treatment, teeth: treatment === null ? [] : [46] }],
    });
    api.answers[`/api/billing/invoices/${DRAFT_ID}`] = () => json(200, held);
    await openFromDueList(api, null);
  };

  it('of a plan keeps its discount and its count: only the lab cost is written', async () => {
    await open('plan');
    expect(await menuOf(drawer(), 'خيارات السطر 1')).toEqual(['كلفة المخبر']);
    expect(hasButton(drawer(), 'تغيير العملة')).toBe(false);
  });

  it('done in the chair takes a discount, and is not taken out', async () => {
    await open('chair');
    expect(seen(drawer().textContent)).toContain('معاينة، 46');
    expect(await menuOf(drawer(), 'خيارات السطر 1')).toHaveLength(2);
  });

  it('one that was added by reception is theirs, as before', async () => {
    await open(null);
    expect(await menuOf(drawer(), 'خيارات السطر 1')).toHaveLength(3);
    expect(hasButton(drawer(), 'تغيير العملة')).toBe(true);
  });
});

describe('an installment that is overdue', () => {
  const overdue = [{ amount: usd(10000), since: '2027-02-05' }];
  const WORDS = 'قسط متأخر: 100 دولار منذ 05/02/2027';

  it('stands at the head of the visit', async () => {
    await openPage(
      a07Api('doctor', visit({ patient: { ...visit().patient, overdue } })),
      VISIT_PAGE,
    );
    expect(seen(document.body.textContent)).toContain(WORDS);
  });

  it('stands at the head of the chart', async () => {
    const api = recordApi();
    api.answers[ALERTS_API] = () =>
      json(200, { ...alerts(), patient: { ...alerts().patient, overdue } });
    await openPage(api, CHART_PAGE);
    await flush(80);
    expect(seen(one('[data-testid="chart-alerts"]').textContent)).toContain(WORDS);
  });

  it('stands on the patient’s file at reception, where no alerts are read', async () => {
    const late = { ...must(balance().nextInstallment, 'one'), state: 'overdue' as const };
    const open = async (keys: string[], pack = true) => {
      const server = agreed(4700);
      server.pack = pack;
      const api = deskApi(server, { keys: [...DESK_KEYS, ...keys] });
      api.answers[`/api/billing/patients/${PATIENT}/balance`] = () =>
        json(200, balance({ nextInstallment: late }));
      await openPage(api, CHART_PAGE);
      await flush(100);
      return seen(document.body.textContent);
    };
    expect(await open(['billing.view'])).toContain('قسط متأخر منذ 02/01/2027');
    await closePage();
    expect(await open(['billing.view'], false)).not.toContain('قسط متأخر منذ');
  });
});
