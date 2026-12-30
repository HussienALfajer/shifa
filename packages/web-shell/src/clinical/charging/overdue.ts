// What a patient has overdue, where their record is opened (slice B-02-08; spec B-02b criterion 16): one
// amount for each currency, for who sees prices; the server sends it to no one else.
import type { Schemas } from '@shifa/api-client-ts';
import { fullDate } from '../../appointments/time.ts';
import { usePatientBalance } from '../../billing/account-data.ts';
import { useBillingText } from '../../billing/text.ts';
import { useCapabilities } from '../../capabilities.ts';
import { holds } from '../../patients/data.ts';
import type { SessionView } from '../../session.ts';
import { readsRecord } from '../chart/data.ts';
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

/** The same for who takes the money and does not read the record: from the patient's account, which says
 * the first day and one installment of it, so no amount is said here. */
export function useLateAtDesk(
  tenantId: string,
  patientId: string,
  session: SessionView | undefined,
): string[] {
  const text = useChargingText();
  const hasTeeth = useCapabilities(tenantId).data?.entitlements['pack.dental'] === true;
  const reads = hasTeeth && holds(session, 'billing.view') && !readsRecord(session);
  const next = usePatientBalance(tenantId, patientId, reads).data?.nextInstallment ?? null;
  if (!reads || next?.state !== 'overdue') return [];
  return [text('overdueSince', { date: fullDate(next.dueDate) })];
}
