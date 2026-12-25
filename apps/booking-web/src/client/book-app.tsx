'use client';
// Booking from the clinic's page (slice A-11a-05, drawing `A11Book`): four steps under one bar, the time
// held over them, and the result.
import {
  BookingSteps,
  BookingSummary,
  Button,
  Callout,
  DirectionProvider,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui/booking';
import { type ReactNode, useState } from 'react';
import { Card } from '../ui/bits.tsx';
import { deviceTime } from './call.ts';
import { isProofOver, Proving } from './code-step.tsx';
import { Done } from './done.tsx';
import type { Step } from './draft.ts';
import { Offline, PageFailed, StepActs, useOnline } from './look.tsx';
import type { Shop } from './shop.ts';
import { StepInApp, StepPhone } from './step-phone.tsx';
import { StepReview } from './step-review.tsx';
import { StepTime } from './step-time.tsx';
import { StepWho } from './step-who.tsx';
import { Stopped } from './stopped.tsx';
import { TroubleNote } from './trouble.tsx';
import { type Booking, useBooking } from './use-booking.ts';
import { fullWhen, numberWhen, text, timeOf } from './when.ts';

const PLACES: Record<Step, { step: 1 | 2 | 3 | 4; name: Parameters<typeof text>[0] }> = {
  time: { step: 1, name: 'stepTime' },
  who: { step: 2, name: 'stepWho' },
  phone: { step: 3, name: 'stepPhone' },
  inApp: { step: 3, name: 'stepPhone' },
  code: { step: 3, name: 'stepPhone' },
  review: { step: 4, name: 'stepReview' },
};

export function BookApp({ shop }: { shop: Shop }) {
  const booking = useBooking(shop);
  const online = useOnline();
  const { draft, booked, stop, failed } = booking;
  if (failed) return <PageFailed phone={shop.phone} onRetry={() => void booking.retry()} />;
  if (booked !== null)
    return (
      <Shell online={online}>
        <Done booked={booked} />
      </Shell>
    );
  if (draft === null) {
    return (
      <Card>
        <SkeletonGroup label={text('loadingTimes')}>
          <SkeletonText lines={6} />
        </SkeletonGroup>
      </Card>
    );
  }
  if (stop !== null) {
    return (
      <Shell online={online}>
        <Stopped key={stop.kind} booking={booking} stop={stop} />
      </Shell>
    );
  }
  const { step, name } = PLACES[draft.step];
  return (
    <Shell online={online}>
      <BookingSteps step={step} label={text('stepOf', { step, name: text(name) })} />
      <Held booking={booking} />
      <Current booking={booking} />
    </Shell>
  );
}

function Shell({ online, children }: { online: boolean; children: ReactNode }) {
  return (
    <DirectionProvider dir="rtl">
      {!online && <Offline>{text('offlineBooking')}</Offline>}
      {children}
    </DirectionProvider>
  );
}

function Current({ booking }: { booking: Booking }) {
  switch (booking.draft?.step) {
    case 'who':
      return <StepWho booking={booking} />;
    case 'phone':
      return <StepPhone booking={booking} />;
    case 'inApp':
      return <StepInApp booking={booking} />;
    case 'code':
      return <StepCode booking={booking} />;
    case 'review':
      return <StepReview booking={booking} />;
    case 'time':
    case undefined:
      return <StepTime booking={booking} />;
  }
}

/** The time over the steps, and the minutes that may be added to it. */
function Held({ booking }: { booking: Booking }) {
  const { draft, shop, phase, busy, go, extend } = booking;
  if (!draft?.hold) return null;
  const { hold, step, typeId, pick } = draft;
  const zone = shop.branch.timeZone;
  const type = shop.types.find((t) => t.id === typeId)?.name ?? '';
  const { number, expectedAt, startsAt } = hold;
  const title =
    number !== null && expectedAt !== null && pick !== null && 'date' in pick
      ? numberWhen(zone, { number, expectedAt, date: pick.date })
      : startsAt === null
        ? ''
        : fullWhen(zone, startsAt);
  const shown = (step === 'who' || step === 'phone' || step === 'code') && phase !== 'ended';
  const soon = phase === 'soon' && step !== 'time' && step !== 'code';
  return (
    <>
      {shown && (
        <BookingSummary
          title={title}
          detail={text('detailLine', { doctor: shop.doctor.name, type })}
          endsAt={deviceTime(hold.until)}
          endsAtTime={step === 'code' ? timeOf(zone, hold.until) : undefined}
          changeLabel={text('changeTime')}
          onChange={() => {
            go('time');
          }}
        />
      )}
      {soon && (
        <>
          <Callout tone="warning" icon="clock" title={text('soonTitle')}>
            {text(hold.extendable ? 'soonBody' : 'soonLast')}
          </Callout>
          {hold.extendable && (
            <StepActs>
              <Button loading={busy} onClick={() => void extend()}>
                {text('moreTime')}
              </Button>
            </StepActs>
          )}
        </>
      )}
    </>
  );
}

function StepCode({ booking }: { booking: Booking }) {
  const { draft, shop, busy, prove, go, opened, readHold, update } = booking;
  const [over] = useState(() => Boolean(draft?.proof && isProofOver(draft.proof)));
  const proof = draft?.proof;
  if (!proof) return <StepPhone booking={booking} />;
  return (
    <Proving
      key={proof.id}
      proof={over ? { ...proof, code: null } : proof}
      phone={draft.phone}
      clinicPhone={shop.phone}
      zone={shop.branch.timeZone}
      waiting={text('waitingBody')}
      expired={text('expiredBody')}
      busy={busy}
      trouble={<TroubleNote booking={booking} />}
      onRead={readHold}
      onOpen={opened}
      onNewCode={() => void prove()}
      onChangeNumber={() => {
        update({ proof: null });
        go('phone');
      }}
    />
  );
}
