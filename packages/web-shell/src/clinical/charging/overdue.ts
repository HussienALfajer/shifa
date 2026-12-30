// What a patient has overdue, where their record is opened (slice B-02-08; spec B-02b criterion 16): one
// amount for each currency, for who sees prices; the server sends it to no one else.
import type { Schemas } from '@shifa/api-client-ts';
import { fullDate } from '../../appointments/time.ts';
import { useBillingText } from '../../billing/text.ts';
import { moneyText } from '../plans/words.ts';
import { useChargingText } from './words.ts';

/** «قسط متأخر: 100 دولار منذ 05/02/2027». */
export function useOverdue({ overdue = [] }: Pick<Schemas['PatientHead'], 'overdue'>): string[] {
  const text = useChargingText();
  const money = moneyText(useBillingText());
  return overdue.map(({ amount, since }) =>
    text('overdueBadge', { amount: money(amount), date: fullDate(since) }),
  );
}
