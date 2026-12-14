// The billing screens' words (slice A-06-10): the `billing` namespace of @shifa/i18n, typed by its
// keys; currencies and invoice states by key, as the API sends them (screen contract A-06).
import type { BillingKey } from '@shifa/i18n';
import type { Currency } from '@shifa/money';
import { useTranslation } from 'react-i18next';

export type BillingText = (key: BillingKey, values?: Record<string, unknown>) => string;

export function useBillingText(): BillingText {
  const { t } = useTranslation('billing');
  return (key, values) => t(key, values ?? {});
}

/** The old Syrian pound to the new (the redenomination): the factor the guard asks about. */
export const OLD_POUND = 100;

/** «ليرة سورية جديدة». */
export const CURRENCY_NAME = {
  SYP: 'currencySYP',
  TRY: 'currencyTRY',
  USD: 'currencyUSD',
} as const satisfies Record<Currency, BillingKey>;

/** «ليرة سورية»: the short name in a sentence and on a currency choice. */
export const CURRENCY_SHORT = {
  SYP: 'shortSYP',
  TRY: 'shortTRY',
  USD: 'shortUSD',
} as const satisfies Record<Currency, BillingKey>;

/** «الليرة السورية»: the definite name after «إلى» or «إبقاء». */
export const CURRENCY_DEFINITE = {
  SYP: 'definiteSYP',
  TRY: 'definiteTRY',
  USD: 'definiteUSD',
} as const satisfies Record<Currency, BillingKey>;

/** «ل.س» beside an amount. */
export const CURRENCY_SYMBOL = {
  SYP: 'symbolSYP',
  TRY: 'symbolTRY',
  USD: 'symbolUSD',
} as const satisfies Record<Currency, BillingKey>;

/** The unit after «لكل» («دولار»). */
export const CURRENCY_UNIT = {
  SYP: 'unitSYP',
  TRY: 'unitTRY',
  USD: 'unitUSD',
} as const satisfies Record<Currency, BillingKey>;

export const INVOICE_STATE = {
  draft: 'stateDraft',
  issued: 'stateIssued',
  partly_paid: 'statePartlyPaid',
  paid: 'statePaid',
  voided: 'stateVoided',
} as const satisfies Record<string, BillingKey>;

export const SESSION_STATE = {
  open: 'sessionOpen',
  counting: 'sessionCounting',
  awaiting_approval: 'sessionAwaiting',
  not_closed: 'sessionNotClosed',
  closed: 'sessionClosed',
} as const satisfies Record<string, BillingKey>;
