// «الحسابات» (slice A-06-10; drawing `A06Rates`, approved 2026-12-11; spec A-06 criteria 5–7, 34,
// 50): today's rates of the branch, live from other devices (a `billing.rates` signal refetches
// and toasts «سعر جديد»), «صندوقي» for a member with a cash session key, and «بانتظار الدفع
// اليوم». Times are the branch's (`BillingContext.timeZone`).
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Desk } from '../../queue/desk.tsx';
import { RealtimeProvider, useShellRealtimeToken } from '../../realtime/index.ts';
import { longDate, todayIn } from '../../scheduling/format.ts';
import { useBillingContext, useRatesNow } from '../data.ts';
import { useDeviceBilling } from '../device.ts';
import { dayIn, timeIn } from '../format.ts';
import { BillingFrame, type BillingPlace } from '../frame.tsx';
import { useRatesSignal } from '../live.ts';
import { useBillingText } from '../text.ts';
import { DrawerTile } from './drawer-tile.tsx';
import { DueList } from './due-list.tsx';
import { RatesCard } from './rates-card.tsx';

export function BillingHomePage() {
  const text = useBillingText();
  return (
    <BillingFrame
      tab="home"
      title={text('homeTitle')}
      pickBranch
      subtitle={(place) => <HomeSubtitle place={place} />}
    >
      {(place) => <Home key={place.branchId} place={place} />}
    </BillingFrame>
  );
}

function useZone(place: BillingPlace): string {
  return useBillingContext(place.tenantId, place.branchId).data?.timeZone ?? DEFAULT_TIME_ZONE;
}

function HomeSubtitle({ place }: { place: BillingPlace }) {
  const text = useBillingText();
  const zone = useZone(place);
  const now = useRatesNow(place.tenantId, place.branchId).data?.serverTime;
  const at = now ?? new Date().toISOString();
  const today = now ? dayIn(now, zone) : todayIn(zone);
  return text('homeSubtitle', {
    date: longDate(today, today),
    branch: place.branchName,
    time: timeIn(at, zone),
  });
}

// The reception desk (A-06-13): on a device with the offline store «الحسابات» keeps working from
// it when the internet drops.
function Home({ place }: { place: BillingPlace }) {
  const fetchToken = useShellRealtimeToken();
  return (
    <RealtimeProvider fetchToken={fetchToken} off={place.session.branchId === null}>
      <Desk session={place.session} branchId={place.branchId} askAtOnce={false}>
        {() => <HomeBody place={place} />}
      </Desk>
    </RealtimeProvider>
  );
}

function HomeBody({ place }: { place: BillingPlace }) {
  const zone = useZone(place);
  const rates = useRatesNow(place.tenantId, place.branchId);
  useRatesSignal(place.tenantId, place.branchId);
  const device = useDeviceBilling();
  const { access } = place;
  const offlineSince =
    device.active && !device.offline.online ? (device.local?.syncedAt ?? null) : null;
  return (
    <div data-device-billing={device.active ? 'true' : undefined} className="contents">
      <RatesCard
        read={rates}
        zone={zone}
        branchName={place.branchName}
        manage={access.rates && !access.support && !device.active}
        offlineSince={offlineSince}
      />
      <div className="flex flex-col gap-5">
        {(access.cash || access.support) && (
          <DrawerTile
            tenantId={place.tenantId}
            branchId={place.branchId}
            branchName={place.branchName}
            zone={zone}
            support={access.support}
          />
        )}
        <DueList
          tenantId={place.tenantId}
          branchId={place.branchId}
          newInvoice={
            access.cash && device.local !== null && device.offline.local !== null
              ? { branchName: place.branchName, zone }
              : null
          }
        />
      </div>
    </div>
  );
}
