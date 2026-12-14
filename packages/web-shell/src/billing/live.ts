// «سعر جديد» (slice A-06-10; screen contract `A06Rates`; improvement 3): a `billing.rates` signal
// on the branch's channel (A-05-05) refetches `GET /billing/rates/now` when newer than the last
// one seen; a failed recovery refetches too. A screen that shows the rates toasts each rate that
// came into force since it last read them (`newRates`), with no figure but the rate itself.
import { useToast } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useQueueSignals } from '../realtime/index.ts';
import { type RatesNow, ratesNowKey } from './data.ts';
import { formatRate, newRates, timeIn } from './format.ts';
import { CURRENCY_SHORT, CURRENCY_UNIT, useBillingText } from './text.ts';

/** Refetches the branch's rates on a newer `billing.rates` signal, and after a failed recovery. */
export function useRatesSignal(tenantId: string, branchId: string): void {
  const queryClient = useQueryClient();
  const seen = useRef(-1);
  const refetch = () => {
    void queryClient.invalidateQueries({ queryKey: ratesNowKey(tenantId, branchId) });
  };
  useQueueSignals((signal) => {
    if (signal.kind !== 'billing.rates' || signal.version <= seen.current) return;
    seen.current = signal.version;
    refetch();
  }, refetch);
}

/** Toasts «سعر جديد لـ…» for each rate in force that the last read did not hold. */
export function useNewRateToast(now: RatesNow | undefined, timeZone: string): void {
  const toast = useToast();
  const text = useBillingText();
  const before = useRef<RatesNow | undefined>(undefined);
  useEffect(() => {
    if (!now) return;
    const previous = before.current;
    before.current = now;
    if (previous?.branchId !== now.branchId) return;
    for (const rate of newRates(previous, now)) {
      const currency = rate.currency;
      const values = {
        receive: formatRate(rate.receive ?? '0'),
        give: formatRate(rate.give ?? rate.receive ?? '0'),
        unit: text(CURRENCY_UNIT[now.base]),
      };
      toast.show({
        type: 'info',
        title: text('toastNewRate', {
          currency: text(CURRENCY_SHORT[currency]),
          time: timeIn(rate.effectiveAt, timeZone),
        }),
        description:
          rate.authorName === null
            ? text('toastNewRateText', values)
            : text('toastNewRateBy', { ...values, name: rate.authorName }),
      });
    }
  }, [now, timeZone, toast, text]);
}
