// The worked example of a commission rule (slice A-06-10 checkpoint 4; `A06Commission`; gap 61):
// on 1,000.00 dollars collected for the doctor's services, with a lab cost of 200.00 taken off
// in full or in part before the percentage. Decimals through `@shifa/money`, never floats.
import { dec } from '@shifa/money';
import { formatPrice } from '../format.ts';

export type Lab = 'off' | 'full' | 'percent';

export const EXAMPLE_COLLECTED = '1000';
export const EXAMPLE_LAB_COST = '200';

const dollars = (amount: string) =>
  formatPrice({ currency: 'USD', minor: dec(amount).times(100).toFixed(0) });

export interface Example {
  collected: string;
  /** The lab cost shown, or null when the rule takes none off. */
  labCost: string | null;
  /** What the percentage applies to. */
  base: string;
  share: string;
}

/** The example for a percentage (null while not typed) and a lab mode. */
export function example(pct: number | null, lab: Lab, labPct: number | null): Example | null {
  if (pct === null || pct < 0 || pct > 100) return null;
  const off =
    lab === 'off'
      ? dec('0')
      : lab === 'full'
        ? dec(EXAMPLE_LAB_COST)
        : dec(EXAMPLE_LAB_COST)
            .times(String(labPct ?? 0))
            .dividedBy(100);
  const base = dec(EXAMPLE_COLLECTED).minus(off);
  return {
    collected: dollars(EXAMPLE_COLLECTED),
    labCost: lab === 'off' ? null : dollars(EXAMPLE_LAB_COST),
    base: dollars(base.toString()),
    share: dollars(base.times(pct).dividedBy(100).toString()),
  };
}

/** `01/09/2026` from `2026-09-01`. */
export const dayText = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** The day before an ISO day. */
export function dayBefore(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
