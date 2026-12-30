// What an agreement on installments would be, while it is typed (slice B-02-08; spec B-02b criteria 12,
// 13; design/screens/dental-plans/agree*): a down payment and dated installments that make the invoice of
// their currency, in whole minor units. The server asks the same and its answer stands.
import type { Schemas } from '@shifa/api-client-ts';
import { equalParts, scheduleGap } from '@shifa/dental-plans';
import { type Currency, majorToMinor, minorToMajor } from '@shifa/money';
import { addMonths } from '../../billing/plan/rows.ts';
import type { AnyItem } from '../plans/draft.ts';

/** As drawn; the contract takes more. */
export const INSTALLMENTS = { min: 1, max: 24, usual: 4 } as const;

/** What was typed for one currency; what was not is worked out. */
export interface Typed {
  /** Null: as proposed. */
  readonly down: string | null;
  /** Null: the field is empty. */
  readonly count: number | null;
  readonly amounts: Readonly<Record<number, string>>;
  readonly dates: Readonly<Record<number, string | null>>;
}
export const UNTYPED: Typed = { down: null, count: INSTALLMENTS.usual, amounts: {}, dates: {} };

export interface Row {
  readonly amount: string;
  readonly minor: bigint | null;
  readonly dueDate: string | null;
}
export interface Part {
  readonly currency: Currency;
  readonly total: bigint;
  readonly down: string;
  readonly downMinor: bigint | null;
  readonly rows: readonly Row[];
  /** What the installments lack; below zero, what they have too much. */
  readonly gap: bigint;
  readonly problem: 'downNotRead' | 'downTooMuch' | 'downIsAll' | 'empty' | 'gap' | null;
}

/** Minor units of what a field holds; null: no amount. */
export function typedMinor(currency: Currency, typed: string): bigint | null {
  try {
    return majorToMinor(currency, typed.trim());
  } catch {
    return null;
  }
}
/** Even parts in whole notes, or to the smallest unit where a note is more than a part. */
const evenly = (amount: bigint, count: number, unit: bigint) =>
  equalParts(amount, count, amount / BigInt(count) >= unit ? unit : 1n);

export function partOf(
  currency: Currency,
  total: bigint,
  typed: Typed,
  { from, unit }: { readonly from: string; readonly unit: bigint },
): Part {
  const count = typed.count ?? INSTALLMENTS.min;
  // As much as an installment, with what does not divide.
  const proposed = evenly(total, count + 1, unit).at(-1) ?? 0n;
  const down = typed.down ?? minorToMajor(currency, proposed);
  const downMinor = down.trim() === '' ? null : typedMinor(currency, down);
  const rest = downMinor === null || downMinor > total ? 0n : total - downMinor;
  const rows = evenly(rest, count, unit).map((even, i): Row => {
    const amount = typed.amounts[i] ?? minorToMajor(currency, even);
    const date = typed.dates[i];
    return {
      amount,
      minor: typedMinor(currency, amount),
      dueDate: date === undefined ? addMonths(from, i + 1) : date,
    };
  });
  const gap = scheduleGap(
    total,
    downMinor ?? 0n,
    rows.map((r) => ({ amount: r.minor ?? 0n })),
  );
  const isEmpty =
    typed.count === null ||
    rows.some((r) => r.minor === null || r.minor <= 0n || r.dueDate === null);
  const problem =
    downMinor === null
      ? 'downNotRead'
      : downMinor > total
        ? 'downTooMuch'
        : downMinor === total
          ? 'downIsAll'
          : isEmpty
            ? 'empty'
            : gap === 0n
              ? null
              : 'gap';
  return { currency, total, down, downMinor, rows, gap, problem };
}

/** Accepted, and on no invoice yet. */
export const agreeable = (items: readonly AnyItem[]): AnyItem[] =>
  items.filter((i) => i.state === 'accepted' && !i.charged && i.net !== undefined);

/** As it is sent. */
export const bodyOf = (parts: readonly Part[]): Schemas['AgreementPart'][] =>
  parts.map(({ currency, downMinor, rows }) => ({
    currency,
    downPayment: String(downMinor ?? 0n),
    installments: rows.map(({ minor, dueDate }) => ({
      amount: String(minor ?? 0n),
      dueDate: dueDate ?? '',
    })),
  }));
