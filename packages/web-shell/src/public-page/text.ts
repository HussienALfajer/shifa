// The words of the clinic's public page (slice A-11a-03): the `publicPage` namespace of @shifa/i18n,
// typed by its keys, and how a doctor, a specialty, a fee and an address are written there.
import type { Schemas } from '@shifa/api-client-ts';
import type { PublicPageKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '../billing/format.ts';

export type PublicPageText = (key: PublicPageKey, values?: Record<string, unknown>) => string;

export function usePublicPageText(): PublicPageText {
  const { t } = useTranslation('publicPage');
  return (key, values) => t(key, values ?? {});
}

/** A piece of left-to-right text inside an Arabic sentence. */
export const ltr = (value: string): string => `\u2066${value}\u2069`;

/** «د. سامر حداد»: a clinic may have typed the title with the name already. */
export const titled = (text: PublicPageText, name: string): string =>
  /^(?:أ\.\s*)?د\s*\.|^د\s/.test(name.trim()) ? name.trim() : text('doctorName', { name });

const SPECIALTY = {
  general: 'specialtyGeneral',
  dental: 'specialtyDental',
  orthopedics: 'specialtyOrthopedics',
} as const satisfies Record<Schemas['MedicalSpecialty'], PublicPageKey>;
export const specialtyWord = (
  text: PublicPageText,
  specialty: Schemas['MedicalSpecialty'],
): string => text(SPECIALTY[specialty]);

/** «المعاينة 150,000 ل.س», as the public page writes it. */
export function feeWords(
  text: PublicPageText,
  fee: { name: string; amount: string; currency: string },
  symbols: Record<string, string>,
): string {
  const amount = formatMoney({ currency: fee.currency, minor: fee.amount });
  const symbol = symbols[fee.currency];
  return text('feeItem', {
    name: fee.name,
    amount: symbol === undefined ? ltr(`${amount} $`) : `${ltr(amount)} ${symbol}`,
  });
}

/** «فرع الشهباء وفرع الجميلية», «أ، ب وج». */
export function joined(text: PublicPageText, names: readonly string[]): string {
  const last = names.at(-1) ?? '';
  const before = names.slice(0, -1);
  const first = before.at(-1);
  if (first === undefined) return last;
  return before
    .slice(0, -1)
    .reduceRight(
      (rest, name) => text('listComma', { first: name, rest }),
      text('listJoin', { first, last }),
    );
}
