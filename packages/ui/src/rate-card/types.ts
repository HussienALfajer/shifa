// RateCard's props (A-06-01, sheet A06SheetRateCard). Amounts and times arrive formatted by the
// screen (`@shifa/money` in the app); the card only lays them out and reports presses.
import type { SelectItem } from '../select/select.tsx';

/**
 * fresh: today's rate in force; stale: older than the clinic's limit (still used, warned);
 * none: no rate entered today (cash in that currency stops); offline: the device's last rate.
 */
export type RateCardState = 'fresh' | 'stale' | 'none' | 'offline';

export interface RateCardRate {
  /** ISO code, the row's key («SYP»). */
  currency: string;
  /** «ليرة سورية جديدة». */
  name: string;
  /** «ل.س». */
  symbol: string;
  /** The receive rate per base unit, formatted («145.25»). */
  receive: string;
  /** The give (change) rate; equal to `receive` when the clinic keeps one rate. */
  give: string;
  /** Since when and by whom («من 09:05 اليوم · غادة السيد»). */
  since: string;
  /** A rate already entered that starts later today. */
  next?: string | undefined;
  /** The branch's own rate overrides the clinic's. */
  branchRate?: boolean | undefined;
  /** Not usable today (no rate today): the number is struck through. */
  unusable?: boolean | undefined;
  /**
   * This currency's own state (OD-210): a tile that is not fresh says so on itself, and `none`
   * strikes its number through. The card's state is the worst of its tiles unless `state` is set.
   */
  state?: RateTileState | undefined;
  /** The clinic's rate beside a branch rate in force, formatted («41.80»; gap 7). */
  clinicRate?: string | undefined;
}

/** A currency's state, as the server's `RateNow.state` (`none_today` → `none`). */
export type RateTileState = 'fresh' | 'stale' | 'none';

export interface RateConvertResult {
  value: string;
  symbol: string;
}

/** The quick converter (improvements 1, 2): one amount in every other enabled currency. */
export interface RateConvert {
  /** The enabled currencies; `label` is the symbol shown. */
  currencies: readonly SelectItem[];
  defaultAmount?: number | null | undefined;
  defaultCurrency?: string | undefined;
  /** The amount at receive rates in the other currencies, formatted (client side, for reference). */
  result: (amount: number | null, currency: string) => readonly RateConvertResult[];
  /** Open at mount. */
  defaultOpen?: boolean | undefined;
  /** Replaces the footnote while open («التحويل بسعر القبض، للاطلاع فقط…»). */
  footnote?: string | undefined;
}

export interface RateCardProps {
  /** card (default): the full card on «الحسابات»; strip: one line on «الدور اليوم». */
  variant?: 'card' | 'strip' | undefined;
  /** The card's state; absent: the worst of the tiles' states (OD-210), fresh when none is set. */
  state?: RateCardState | undefined;
  branch: string;
  /** The base currency's name («دولار أمريكي»). */
  base: string;
  /** The base unit after «لكل» («دولار»). */
  baseUnit: string;
  /** «الآن 10:40», or the last sync offline. */
  asOf: string;
  rates: readonly RateCardRate[];
  /** The message under the head (stale, none, offline); its tone follows `state`. */
  notice?: { title: string; text: string } | undefined;
  /** The cross rate line in the footer («الليرة التركية عبر الدولار ≈ 3.47 ل.س»). */
  cross?: string | undefined;
  footnote?: string | undefined;
  /** The strip's short time line («من 09:05 · غادة السيد»). */
  stripMeta?: string | undefined;
  /** The strip's «التفاصيل»: opens the full card. */
  onDetails?: (() => void) | undefined;
  /** Edit rates (accounts only); «أدخل سعر اليوم» as the primary action when there is none. */
  onManage?: (() => void) | undefined;
  convert?: RateConvert | undefined;
  headingLevel?: 2 | 3 | 4 | undefined;
  className?: string | undefined;
}
