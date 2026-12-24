// The billing components of A-06 (sheets approved by the owner 2026-12-11, A-06-01), as
// documentation; bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.
import type { SelectProps } from './index.d.ts';

export interface RateCardRate {
  /** ISO code («SYP»). */
  currency: string;
  name: string;
  symbol: string;
  /** Formatted («145.25»). */
  receive: string;
  give: string;
  /** «من 09:05 اليوم · …». */
  since: string;
  /** A rate that starts later today. */
  next?: string;
  /** «سعر الفرع». */
  branchRate?: boolean;
  /** Struck through: not usable today. */
  unusable?: boolean;
}

export interface RateCardProps {
  /** card (default) on «الحسابات»; strip on «الدور اليوم». */
  variant?: 'card' | 'strip';
  state?: 'fresh' | 'stale' | 'none' | 'offline';
  branch: string;
  /** «دولار أمريكي». */
  base: string;
  /** «دولار», after «لكل». */
  baseUnit: string;
  asOf: string;
  rates: RateCardRate[];
  notice?: { title: string; text: string };
  /** «الليرة التركية عبر الدولار ≈ 3.47 ل.س». */
  cross?: string;
  footnote?: string;
  stripMeta?: string;
  /** The quick converter; `result` gives the amount in the other currencies. */
  convert?: {
    currencies: SelectProps['items'];
    defaultAmount?: number | null;
    defaultCurrency?: string;
    defaultOpen?: boolean;
    footnote?: string;
    result: (amount: number | null, currency: string) => { value: string; symbol: string }[];
  };
  headingLevel?: 2 | 3 | 4;
}
export declare const RateCard: (props: RateCardProps) => unknown;

export interface TenderRowProps {
  name: string;
  symbol: string;
  /** «نقبض 145.25 ل.س لكل دولار», or «عملة الفاتورة». */
  rateText: string;
  defaultValue?: number | null;
  step?: number;
  /** Each press adds the note. */
  notes?: number[];
  /** «كاملًا 16». */
  full?: number;
  /** «يعادل 1,452.50 ل.س». */
  equivalent?: string;
  /** Stops the row with its reason. */
  blocked?: string;
  /** Another rate for this payment (accounts). */
  override?: {
    unit: string;
    defaultRate?: number | null;
    defaultReason?: 'market_moved' | 'agreed' | 'other' | null;
    hint?: string;
    error?: string;
    reasonError?: string;
  };
  /** A transfer or wallet: the reference kept with the receipt. */
  reference?: { defaultValue?: string };
  error?: string;
}
export declare const TenderRow: (props: TenderRowProps) => unknown;

export type ReceiptLine =
  | { kind: 'row'; label: string; value: string; strong?: boolean }
  | { kind: 'detail'; text: string }
  | { kind: 'section'; text: string }
  | { kind: 'rule' }
  | { kind: 'note'; text: string }
  | {
      kind: 'table';
      head: string[];
      rows: { cells: string[]; strong?: boolean }[];
      caption: string;
    };

export interface ReceiptProps {
  /** 80 mm roll (default), 58 mm, A5 or A4. */
  width?: 80 | 58 | 'a5' | 'a4';
  /** The clinic's logo, a `data:` URL; printed in black above the name. */
  logo?: string;
  clinic: string;
  branch: string;
  /** «إيصال», «فاتورة», «تقرير Z · صندوق …». */
  title: string;
  /** «2026-000185», kept left to right. */
  number?: string;
  /** A reprint: «نسخة · طُبعت 11:20». */
  copyAt?: string;
  /** Made offline: «دون اتصال · سعر آخر مزامنة 09:05». */
  offlineRatesAt?: string;
  lines: ReceiptLine[];
}
export declare const Receipt: (props: ReceiptProps) => unknown;
