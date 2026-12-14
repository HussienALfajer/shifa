// «أسعار اليوم» on «الحسابات» (slice A-06-10; drawing `A06Rates`): RateCard over
// `GET /billing/rates/now` with «تحويل سريع» (improvement 2, `@shifa/money` at receive rates), the
// edit action for `billing.rates.manage` (never in support), «سعر جديد» toasts from the signal, a
// skeleton while loading and an EmptyState with retry when the read failed.
import type { Currency } from '@shifa/money';
import { Button, EmptyState, RateCard, Skeleton } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import type { RatesNow } from '../data.ts';
import { convertAll } from '../format.ts';
import { useNewRateToast } from '../live.ts';
import { rateCardProps } from '../rate-view.ts';
import { CURRENCY_SYMBOL, useBillingText } from '../text.ts';

interface Props {
  read: { data: RatesNow | undefined; isError: boolean; refetch: () => unknown };
  zone: string;
  branchName: string;
  manage: boolean;
}

export function RatesCard({ read, zone, branchName, manage }: Props) {
  const text = useBillingText();
  const navigate = useNavigate();
  useNewRateToast(read.data, zone);
  if (read.isError) {
    return (
      <EmptyState
        icon="warning"
        title={text('ratesFailedTitle')}
        description={text('ratesFailedText')}
        actions={
          <Button variant="secondary" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  }
  const now = read.data;
  if (!now) {
    return (
      <div aria-busy="true" aria-label={text('loadingRates')} className="flex flex-col gap-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  const currencies = now.enabled;
  return (
    <RateCard
      {...rateCardProps({ text, now, zone, branchName, manage })}
      headingLevel={2}
      onManage={
        manage
          ? () => {
              void navigate({ to: '/billing/rates' });
            }
          : undefined
      }
      convert={{
        currencies: currencies.map((c) => ({ value: c, label: text(CURRENCY_SYMBOL[c]) })),
        defaultCurrency: now.base,
        footnote: text('convertFootnote'),
        result: (amount, currency) =>
          amount === null
            ? []
            : convertAll(now, String(amount), currency as Currency).map((r) => ({
                value: r.value,
                symbol: text(CURRENCY_SYMBOL[r.currency]),
              })),
      }}
    />
  );
}
