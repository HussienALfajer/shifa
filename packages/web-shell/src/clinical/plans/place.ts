// Where a treatment of a plan stands, and what it costs, as every part of «الخطط» says it (slice B-02-03;
// design/screens/dental-plans/draft): a tooth by its number and its name, a bridge by its ends.
import type { Area } from '@shifa/dental-chart';
import { dec } from '@shifa/money';
import { toothName } from '@shifa/mouth';
import { bridgeWords } from '@shifa/print-templates';
import { useMemo } from 'react';
import type { BookPatient } from '../../appointments/book/book-appointment.tsx';
import type { WireMoney } from '../../billing/format.ts';
import { useBillingText } from '../../billing/text.ts';
import { areaWord, type DentalText, sayOf, useDentalText } from '../teeth/text.ts';
import type { AnyItem, DeskItem, Discount, PlanItem } from './draft.ts';
import { type MoneyText, moneyText, type PlansText, usePlansText } from './words.ts';

/** Whose plans they are: booked for by name, spoken of as a man or a woman. */
export interface PlanPatient extends BookPatient {
  sex: 'male' | 'female';
}
export interface Place {
  readonly teeth: readonly number[];
  readonly area: Area | null;
  /** Of a treatment that is not on the chart: what it is counted by; reception is not told. */
  readonly per?: PlanItem['per'];
}
export interface PlanWords {
  readonly text: PlansText;
  readonly teeth: DentalText;
  readonly money: MoneyText;
  /** «46», «35 إلى 37», «الفم كله». */
  readonly at: (place: Place) => string;
  /** «الرحى الأولى السفلية اليمنى»; empty when `at` says it all. */
  readonly where: (place: Place) => string;
  /** «10%», «15 دولار». */
  readonly off: (discount: Discount, currency: string) => string;
}

export function usePlanWords(patient?: Pick<PlanPatient, 'sex'>): PlanWords {
  const text = usePlansText(patient?.sex);
  const teeth = useDentalText();
  const billing = useBillingText();
  return useMemo(() => {
    const money = moneyText(billing);
    return {
      text,
      teeth,
      money,
      at: ({ teeth: on, area, per }) => {
        const [first] = on;
        if (first === undefined) {
          if (area !== null) return areaWord(teeth, area);
          return text(per === 'visit' ? 'per_visit' : 'wholeMouth');
        }
        if (on.length === 1) return String(first);
        const { from, to } = bridgeWords(on);
        return text('fromTo', { from: String(from), to: String(to) });
      },
      where: ({ teeth: on }) => {
        const [first] = on;
        if (first === undefined) return '';
        return on.length === 1 ? toothName(sayOf(teeth), first) : bridgeWords(on).place;
      },
      off: ({ kind, value }, currency) =>
        kind === 'percent' ? `${dec(value).toFixed()}%` : money({ currency, minor: value }),
    };
  }, [text, teeth, billing]);
}

export const phaseWord = (text: PlansText, name: string | null, at: number): string =>
  name ?? text(`phase${String(at) as '0'}`);

/** What it costs before any discount; null: the member sees no prices. */
export function grossOf(
  item: Pick<PlanItem, 'unitPrice' | 'count'> | Pick<DeskItem, 'net' | 'before'>,
): NonNullable<PlanItem['net']> | null {
  if (!('count' in item)) return item.before ?? item.net ?? null;
  const { unitPrice, count } = item;
  return unitPrice === undefined
    ? null
    : { currency: unitPrice.currency, minor: String(BigInt(unitPrice.minor) * BigInt(count)) };
}

export interface Sum {
  readonly currency: PlanSumCurrency;
  readonly before: bigint;
  readonly net: bigint;
}
type PlanSumCurrency = NonNullable<PlanItem['net']>['currency'];
/** One sum for each currency of `items`, as the server priced each, the dollar first. */
export function sumsOf(items: readonly AnyItem[]): Sum[] {
  return SUM_ORDER.flatMap((currency) => {
    const here = items.filter((i) => i.net?.currency === currency);
    if (here.length === 0) return [];
    const add = (of: (i: AnyItem) => WireMoney | null | undefined) =>
      here.reduce((n, i) => n + BigInt(of(i)?.minor ?? 0), 0n);
    return [{ currency, before: add(grossOf), net: add((i) => i.net) }];
  });
}
export const SUM_ORDER = ['USD', 'TRY', 'SYP'] as const satisfies readonly PlanSumCurrency[];
export const minorOf = (currency: PlanSumCurrency, minor: bigint) => ({
  currency,
  minor: String(minor),
});
