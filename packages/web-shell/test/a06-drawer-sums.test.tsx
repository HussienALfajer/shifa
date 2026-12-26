// The drawer's sums on paper and on «صندوقي» (spec A-06 criterion 25; the sweep of 2026-12-26): the
// printed Z report adds up when a row is below zero, and the rounding says whose it was.
import { createI18n } from '@shifa/i18n/runtime';
import { afterEach, describe, expect, it } from 'vitest';
import { zDoc } from '../src/billing/print/z-doc.ts';
import type { BillingText } from '../src/billing/text.ts';
import { closed, DRAWER, drawerApi, mine, session } from './a06-drawer-support.ts';
import { zReport } from './a06-print-support.ts';
import { closePage, must, openPage } from './a06-support.ts';

afterEach(closePage);

const i18n = createI18n();
const text: BillingText = (key, values) => i18n.t(key, { ns: 'billing', ...values });

describe('the Z report (criterion 25)', () => {
  it('adds up when change went out in another currency, and with an expected below zero', () => {
    const z = zReport();
    const [syp, usd] = z.perCurrency;
    const zero = { currency: 'SYP' as const, minor: '0' };
    const none = {
      ...must(syp),
      float: zero,
      sales: zero,
      refunds: zero,
      expenses: zero,
      safeDeposits: zero,
      difference: zero,
    };
    const minor = (value: string) => ({ currency: 'SYP' as const, minor: value });
    const rowsOf = (first: typeof none) => {
      const { lines } = zDoc(text, { ...z, perCurrency: [first, must(usd)] });
      const table = lines.flatMap((l) => (l.kind === 'table' ? [l] : []))[0];
      return must(table).rows.map((r) => r.cells.join(' | '));
    };
    // The float 5,000.00 less the change 450.00 is 4,550.00.
    const change = rowsOf({
      ...none,
      float: minor('500000'),
      sales: minor('-45000'),
      expected: minor('455000'),
      counted: minor('455000'),
    });
    // The minus stays on its number's left inside the right-to-left table.
    expect(change).toContain('المبيعات | \u2066-450.00\u2069 | 230.00');
    expect(change).toContain('المتوقع | 4,550.00 | 70.00');
    const below = rowsOf({
      ...none,
      sales: minor('-45000'),
      floatAdjustments: minor('-5000'),
      expected: minor('-50000'),
      counted: zero,
      difference: minor('50000'),
    });
    expect(below).toContain('تعديل الافتتاحي | \u2066-50.00\u2069 | 0.00');
    expect(below).toContain('المتوقع | \u2066-500.00\u2069 | 70.00');
    expect(below).toContain('الفرق | زائد 500.00 | 0.00');
  });

  it('says whose the rounding was: kept by the clinic, given by it, or none', () => {
    const line = (value: string) =>
      zDoc(text, zReport({ roundingTotal: { currency: 'SYP', minor: value } }))
        .lines.flatMap((l) => (l.kind === 'row' ? [`${l.label}: ${l.value}`] : []))
        .find((l) => l.startsWith('فروق التقريب'));
    expect(line('1240')).toBe('فروق التقريب: 12.40 ل.س لصالح العيادة');
    expect(line('-1240')).toBe('فروق التقريب: 12.40 ل.س على العيادة');
    expect(line('0')).toBe('فروق التقريب: 0.00 ل.س');
  });
});

describe('the rounding on «صندوقي»', () => {
  it('says whose it was, before the count and after it', async () => {
    const usd = (minor: string) => ({ currency: 'USD' as const, minor });
    for (const [state, minor, words] of [
      [session, '9', 'فروق التقريب اليوم: 0.09 دولار لصالح العيادة.'],
      // The words carry the side, as on paper: a minus beside them would say it twice.
      [session, '-9', 'فروق التقريب اليوم: 0.09 دولار على العيادة.'],
      [session, '0', 'فروق التقريب اليوم: 0.00 دولار.'],
      [closed, '9', 'فروق التقريب: 0.09 دولار لصالح العيادة.'],
      [closed, '-9', 'فروق التقريب: 0.09 دولار على العيادة.'],
    ] as const) {
      const shown = mine({ session: state({ roundingTotal: usd(minor) }) });
      const root = await openPage(drawerApi(shown), DRAWER);
      expect(root.textContent).toContain(words);
      await closePage();
    }
  });
});
