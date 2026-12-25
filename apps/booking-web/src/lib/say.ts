// A phone, a price and a doctor's name as the page writes them (slice A-11a-03).
import type { Fee, MedicalSpecialty, PublicDoctor } from '@shifa/contracts';
import type { PublicSiteKey } from '@shifa/i18n';
import { type Currency, MINOR_DIGITS } from '@shifa/money/digits';
import { ltr, type SiteText } from './ltr.ts';

/** `+963212123456` → `021 212 3456`, `+963930012345` → `0930 012 345`; others as given. */
export function phoneWords(e164: string): string {
  if (!e164.startsWith('+963')) return e164;
  const local = `0${e164.slice(4)}`;
  const head = local.startsWith('09') ? 4 : 3;
  return `${local.slice(0, head)} ${local.slice(head, head + 3)} ${local.slice(head + 3)}`;
}

/** Shown inside a sentence, never cut over two lines. */
export const phoneIn = (e164: string): string => ltr(phoneWords(e164).replaceAll(' ', '\u00a0'));

const SYMBOL: Record<Currency, PublicSiteKey | '$'> = {
  SYP: 'symbolSYP',
  TRY: 'symbolTRY',
  USD: '$',
};

/** `150,000`: whole units, decimals only when they are not zero. */
export function amountWords(minor: string, currency: Currency): string {
  const digits = MINOR_DIGITS[currency];
  const all = minor.replace('-', '').padStart(digits + 1, '0');
  const whole = all.slice(0, -digits).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const part = all.slice(-digits);
  return `${minor.startsWith('-') ? '-' : ''}${whole}${/^0*$/.test(part) ? '' : `.${part}`}`;
}

/** «المعاينة 150,000 ل.س», or «السعر في العيادة» (criterion 10). */
export function feeLine(text: SiteText, fee: Fee): string {
  if (fee.kind !== 'service' || fee.amount === undefined || fee.currency === undefined) {
    return text('feeAtClinic');
  }
  const symbol = SYMBOL[fee.currency];
  const amount = amountWords(fee.amount, fee.currency);
  return text('feeLine', {
    name: fee.name ?? '',
    amount: symbol === '$' ? ltr(`${amount} $`) : `${ltr(amount)} ${text(symbol)}`,
  });
}

const SPECIALTY: Record<MedicalSpecialty, PublicSiteKey> = {
  general: 'specialtyGeneral',
  dental: 'specialtyDental',
  orthopedics: 'specialtyOrthopedics',
};
export const specialtyWord = (text: SiteText, specialty: MedicalSpecialty): string =>
  text(SPECIALTY[specialty]);

/** «د. سامر حداد», once, also when the doctor wrote the title into the name. */
export const doctorName = (d: Pick<PublicDoctor, 'title' | 'name'>): string =>
  /^(?:أ\.\s*)?د\s*\.|^د\s/.test(d.name) ? d.name : `${d.title} ${d.name}`;

/** «الشهباء» of «فرع الشهباء», where the word stands above the names already. */
export const shortBranch = (name: string): string => name.replace(/^فرع\s+/, '');
