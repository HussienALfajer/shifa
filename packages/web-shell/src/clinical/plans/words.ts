// The words of the dental treatments and plans (slice B-02-03): the namespace `dentalPlans` of
// @shifa/i18n, typed by its keys, and what the price list and a plan both say of a treatment: what it is
// on the chart, what it is counted by, and money in its own currency.
import type { Schemas } from '@shifa/api-client-ts';
import { type Per, READY } from '@shifa/dental-plans';
import type { DentalPlansKey } from '@shifa/i18n';
import type { Currency } from '@shifa/money';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { formatMoney, type WireMoney } from '../../billing/format.ts';
import { type BillingText, CURRENCY_SYMBOL } from '../../billing/text.ts';
import { type DentalText, detailWord, listed, nameOf } from '../teeth/text.ts';

export type PlansText = (key: DentalPlansKey, values?: Record<string, unknown>) => string;
/** `sex`: of the patient, where what is said names them. */
export function usePlansText(sex: 'male' | 'female' = 'male'): PlansText {
  const { t } = useTranslation('dentalPlans');
  return useMemo<PlansText>(() => (key, values) => t(key, { sex, ...values }), [t, sex]);
}

export type ServiceDental = Schemas['ServiceDental'];
export type Fit = ServiceDental['fits'][number];

/** «التجميل»: of Shifa's list; one the clinic made itself has none. */
export function groupWord(text: PlansText, { readyKey }: Pick<ServiceDental, 'readyKey'>): string {
  const group = READY.find((t) => t.key === readyKey)?.group;
  return text(group === undefined ? 'groupOwn' : `group_${group}`);
}
export const perWord = (text: PlansText, per: Per) => text(`per_${per}`);

/** «حشوة · كومبوزيت»: what of the chart a treatment carries out, as it stands in a plan. */
export function fitWords(teeth: DentalText, { item, details }: Fit): string {
  // What a denture is made of is its name.
  if (item === 'denture') {
    const kinds = details.length === 0 ? [null] : details;
    return listed(kinds.map((detail) => nameOf(teeth, { item, status: 'planned', detail })));
  }
  const name = nameOf(teeth, { item, status: 'planned' });
  if (details.length === 0) return name;
  return `${name} · ${listed(details.map((d) => detailWord(teeth, item, d)))}`;
}
export const signWords = (text: PlansText, teeth: DentalText, fits: readonly Fit[]): string =>
  fits.length === 0 ? text('noSign') : listed(fits.map((f) => fitWords(teeth, f)));

/** «120 دولار», «1,500 ل.س»: every amount with the sign of its currency, never without it. */
export type MoneyText = (m: WireMoney) => string;
export const moneyText =
  (billing: BillingText): MoneyText =>
  (m) =>
    `${formatMoney(m)} ${billing(CURRENCY_SYMBOL[m.currency as Currency])}`;
