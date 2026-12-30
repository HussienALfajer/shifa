// What the reductions of an invoice took off its lines (slice B-02-08; spec B-02b criterion 19).
import type { Schemas } from '@shifa/api-client-ts';
import type { Invoice } from '../../billing/invoice-data.ts';

export type Reduction = Schemas['InvoiceReduction'];
export interface LineOut {
  /** Of the last reduction that touched it. */
  readonly number: number;
  readonly units: number;
  /** What they took off it, in minor units. */
  readonly less: bigint;
  /** Nothing of it is left. */
  readonly isWhole: boolean;
  readonly [value: string]: unknown;
}
/** By the line; none for one that stands as it was issued. */
export function reducedOf({
  lines,
  reductions,
}: Pick<Invoice, 'lines' | 'reductions'>): ReadonlyMap<string, LineOut> {
  const quantity = new Map(lines.map((l) => [l.id, l.quantity]));
  const out = new Map<string, LineOut>();
  for (const { number, lines: parts } of reductions.toSorted((a, b) => a.number - b.number))
    for (const { lineId, units, amount } of parts) {
      const before = out.get(lineId);
      const all = (before?.units ?? 0) + units;
      const less = (before?.less ?? 0n) + BigInt(amount.minor);
      out.set(lineId, { number, units: all, less, isWhole: all >= (quantity.get(lineId) ?? 0) });
    }
  return out;
}
