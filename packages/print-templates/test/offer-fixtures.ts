// Offers of dental plans for the tests of their paper: nobody's, with the treatments of the drawings.
import type { BillingCurrency, PageData, PaperTreatment, PlanPaper } from '@shifa/contracts';
import { page } from './fixtures.ts';

const of = (currency: BillingCurrency, major: number) => ({
  currency,
  minor: String(Math.round(major * 100)),
});

export function item(
  name: string,
  [currency, price]: readonly [BillingCurrency, number],
  extra: Partial<PaperTreatment> & { off?: number } = {},
): PaperTreatment {
  const { off = 0, count = 1, ...rest } = extra;
  return {
    ...{ phase: 0, name, teeth: [], area: null, per: 'unit' },
    count,
    unitPrice: of(currency, price),
    discount: of(currency, off),
    net: of(currency, price * count - off),
    ...{ choice: null, accepted: false },
    ...rest,
  };
}
const choice = (recommended: boolean) => ({
  groupId: '01900000-0000-7000-8000-0000000000aa',
  recommended,
});

/** Two currencies, a discount, and an implant offered with a bridge in its stead. */
export const drawn = (): PlanPaper => ({
  validUntil: '2027-01-28',
  phases: [{ name: 'العاجل' }, { name: null }],
  items: [
    item('معالجة لبّية لرحى', ['USD', 60], { teeth: [46] }),
    item('حشوة ضوئية، سطحان', ['TRY', 900], { teeth: [15] }),
    item('تنظيف وتقليح', ['TRY', 700], { area: 'mouth' }),
    item('تاج زيركون', ['USD', 120], { phase: 1, teeth: [46], off: 12 }),
    item('زرعة مع تاجها', ['USD', 450], { phase: 1, teeth: [36], choice: choice(true) }),
    item('جسر زيركون', ['USD', 120], {
      ...{ phase: 1, teeth: [37, 35, 36], count: 3 },
      choice: choice(false),
    }),
  ],
  totals: [
    { currency: 'USD', before: of('USD', 630), net: of('USD', 618) },
    { currency: 'TRY', before: of('TRY', 1600), net: of('TRY', 1600) },
  ],
});

/** More than a page takes, with cents, a milk tooth and what was accepted before. */
export function long(): PlanPaper {
  const teeth = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28, 55, 65];
  const items = teeth.map((n, i) =>
    item(`حشوة ضوئية رقم ${String(i + 1)}`, ['USD', 25.5], {
      ...{ phase: i < 13 ? 0 : 1, teeth: [n], accepted: i < 2 },
    }),
  );
  const all = of('USD', 25.5 * teeth.length);
  return {
    validUntil: '2027-01-28',
    phases: [{ name: null }, { name: 'الترميم' }],
    items,
    totals: [{ currency: 'USD', before: all, net: all }],
  };
}

export const offerPage = (offer: PlanPaper, extra: Partial<PageData> = {}): PageData =>
  page(
    {
      kind: 'dental_offer',
      number: '2026-000318',
      content: { lines: [], advice: null },
      offer,
      issuedOn: '2026-12-29',
      ...extra,
    },
    { paper: 'a4' },
  );
