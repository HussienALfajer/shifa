// «أسعار اليوم» as one line on «الدور اليوم» (slice A-06-10; drawing `A06Rates`, strip): the
// board's branch rates for a member with `billing.view` (absent and unread without it),
// «التفاصيل» to «الحسابات», «أدخل سعر اليوم» with none today for `billing.rates.manage`; a
// failed read says the board still works. Lives inside the board's RealtimeProvider: a
// `billing.rates` signal refetches and toasts «سعر جديد».
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Button, Callout, RateCard } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useSignedIn } from '../account/data.ts';
import { billingAccess, useBillingContext, useRatesNow } from './data.ts';
import { useDeviceBilling } from './device.ts';
import { useNewRateToast, useRatesSignal } from './live.ts';
import { rateCardProps } from './rate-view.ts';
import { useBillingText } from './text.ts';

export function RatesStrip({
  tenantId,
  branchId,
  branchName,
}: {
  tenantId: string;
  branchId: string;
  branchName: string;
}) {
  const session = useSignedIn();
  const access = billingAccess(session);
  if (!access.view) return null;
  return (
    <Strip
      tenantId={tenantId}
      branchId={branchId}
      branchName={branchName}
      manage={access.rates && !access.support}
    />
  );
}

function Strip({
  tenantId,
  branchId,
  branchName,
  manage,
}: {
  tenantId: string;
  branchId: string;
  branchName: string;
  manage: boolean;
}) {
  const text = useBillingText();
  const navigate = useNavigate();
  const rates = useRatesNow(tenantId, branchId);
  const device = useDeviceBilling();
  const offlineSince =
    device.active && !device.offline.online ? (device.local?.syncedAt ?? null) : null;
  const zone = useBillingContext(tenantId, branchId).data?.timeZone ?? DEFAULT_TIME_ZONE;
  useRatesSignal(tenantId, branchId);
  useNewRateToast(rates.data, zone);
  if (rates.isError) {
    return (
      <Callout
        tone="warning"
        title={text('ratesFailedTitle')}
        action={
          <Button variant="secondary" size="sm" onClick={() => void rates.refetch()}>
            {text('retry')}
          </Button>
        }
      >
        {text('stripFailedText')}
      </Callout>
    );
  }
  if (!rates.data) return null;
  return (
    <RateCard
      variant="strip"
      {...rateCardProps({ text, now: rates.data, zone, branchName, manage, offlineSince })}
      onDetails={() => {
        void navigate({ to: '/billing' });
      }}
      onManage={
        manage
          ? () => {
              void navigate({ to: '/billing/rates' });
            }
          : undefined
      }
    />
  );
}
