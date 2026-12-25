'use client';
// Where a booking cannot go on (slice A-11a-05, drawing `A11Book`: `ended`, `taken`, `limit`, `limit3`,
// `limit10`, `callUs`): what happened, what is kept and the next thing to do. Nothing the clinic did is
// told as a reason (spec A-11a criteria 25, 26).
import type { BookingLimit } from '@shifa/contracts';
import { Button, Callout } from '@shifa/ui/booking';
import { ltr } from '../lib/ltr.ts';
import { phoneIn } from '../lib/say.ts';
import { dateIn } from '../lib/time.ts';
import { Card, LinkButton } from '../ui/bits.tsx';
import { doctorOf } from './facts.tsx';
import { CallUs, Nearest, StepActs, Title } from './look.tsx';
import type { Stop } from './refusals.ts';
import type { Booking } from './use-booking.ts';
import { dayOf, fullWhen, text, timeOf } from './when.ts';
import { savedOf } from './who.ts';

export function Stopped({ booking, stop }: { booking: Booking; stop: Stop }) {
  const { shop } = booking;
  switch (stop.kind) {
    case 'ended':
    case 'taken':
      return <Lost booking={booking} stop={stop} />;
    case 'limit':
      return <Limited booking={booking} limit={stop.limit} />;
    case 'call':
      return (
        <>
          <Title>{text('callTitle')}</Title>
          <Card>
            <p className="m-0">
              {text('callBody')}{' '}
              {shop.branch.hoursToday !== null &&
                text('callHours', { ranges: shop.branch.hoursToday })}
            </p>
            <StepActs>
              <CallUs phone={stop.phone ?? shop.phone} variant="primary" size="lg" />
            </StepActs>
          </Card>
        </>
      );
    case 'off':
      return (
        <>
          <Title>{text('callTitle')}</Title>
          <Card>
            <Callout tone="info" icon="phone" title={text('offlineOffTitle')}>
              {shop.phone === null
                ? undefined
                : text('offlineOffBody', { phone: phoneIn(shop.phone) })}
            </Callout>
            <StepActs>
              <CallUs phone={shop.phone} />
              <LinkButton href={`/${shop.doctor.slug}`}>{text('toDoctor')}</LinkButton>
            </StepActs>
          </Card>
        </>
      );
  }
}

function Lost({
  booking,
  stop,
}: {
  booking: Booking;
  stop: Extract<Stop, { kind: 'ended' | 'taken' }>;
}) {
  const { shop, draft, take, go } = booking;
  const zone = shop.branch.timeZone;
  const pick = draft?.pick ?? null;
  const at = pick !== null && 'startsAt' in pick ? timeOf(zone, pick.startsAt) : null;
  const title =
    stop.kind === 'ended'
      ? text('endedBody', { time: at ?? text('yourNumber') })
      : text(at === null ? 'fullBody' : 'takenBody');
  return (
    <>
      <Title>{text(stop.kind === 'ended' ? 'endedTitle' : 'takenTitle')}</Title>
      <Card>
        <Callout tone="warning" icon="clock" title={title}>
          {text('keptNote')}
        </Callout>
        <b className="font-semibold">{text('nearAt', { doctor: shop.doctor.name })}</b>
        <Nearest zone={zone} nearest={stop.nearest} onPick={(next) => void take(next)} />
        <StepActs>
          <Button
            onClick={() => {
              go('time');
            }}
          >
            {text('allTimes')}
          </Button>
        </StepActs>
      </Card>
    </>
  );
}

function Limited({ booking, limit }: { booking: Booking; limit: BookingLimit }) {
  const { shop, draft, persons, go } = booking;
  const { phone } = shop;
  const { kind, own } = limit;
  const saved = draft === null ? undefined : savedOf(draft.who, persons);
  const person = saved?.name.given ?? draft?.who[draft.who.choice === 'me' ? 'me' : 'other'].given;
  if (kind === 'same_day') {
    return (
      <>
        <Title>{text('limitDayTitle', { person: person ?? '' })}</Title>
        <Card>
          <Callout tone="info" icon="calendar" title={ownWords(shop.branch.timeZone, own)}>
            {text(own?.number === null ? 'limitDayBody' : 'limitDayBodyNumber')}
          </Callout>
          <StepActs>
            {own !== null && (
              <LinkButton href={`/my#${own.appointmentId}`} variant="primary">
                {text('openAppointment')}
              </LinkButton>
            )}
            <Button
              onClick={() => {
                go('time');
              }}
            >
              {text('anotherDay')}
            </Button>
          </StepActs>
        </Card>
      </>
    );
  }
  const clinic = kind === 'clinic';
  return (
    <>
      <Title>
        {clinic ? text('limitClinicTitle', { person: person ?? '' }) : text('limitAccountTitle')}
      </Title>
      <Card>
        <Callout
          tone="info"
          icon="calendar"
          title={text(clinic ? 'limitClinicNote' : 'limitAccountNote')}
        >
          {phone === null ? text('limitBodyNoPhone') : text('limitBody', { phone: phoneIn(phone) })}
        </Callout>
        <StepActs>
          <LinkButton href="/my" variant="primary">
            {text('mine')}
          </LinkButton>
          <CallUs phone={phone} />
        </StepActs>
      </Card>
    </>
  );
}

function ownWords(zone: string, own: BookingLimit['own']): string {
  if (own === null) return text('limitDayClinic');
  const doctor = doctorOf(own.doctorName);
  if (own.number === null)
    return text('limitDayOwn', { when: fullWhen(zone, own.startsAt), doctor });
  return text('limitDayOwnNumber', {
    number: ltr(String(own.number)),
    day: dayOf(zone, dateIn(zone, new Date(own.startsAt))),
    doctor,
  });
}
