// What can be booked with the doctor in the branch (slices A-11a-03, A-11a-05, drawing `A11Doctor`): times
// and today's number, each a link into the booking, or why there is none and whom to call.
import type { NextFree, PublicDoctorPage } from '@shifa/contracts';
import { Badge, Callout, cn, TimeButton } from '@shifa/ui/server';
import type { ReactNode } from 'react';
import { bookHref } from '../lib/links.ts';
import { clockOf } from '../lib/load.ts';
import { ltr, text } from '../lib/text.ts';
import {
  type Clock,
  clockIn,
  dateIn,
  dayLine,
  endTime,
  queueDate,
  queueTitle,
  shortDate,
  whenLine,
} from '../lib/time.ts';
import { CallButton, Card, H2, LinkButton } from './parts.tsx';

/** As drawn: the two nearest days, three times each. */
const DAYS = 2;
const TIMES = 3;

export interface BookingProps {
  page: PublicDoctorPage;
  phone: string | null;
  name: string;
  /** The clinic has other doctors to offer instead. */
  others: boolean;
}

export function Booking({ page, phone, name, others }: BookingProps) {
  const { doctor, branch, next, days } = page;
  if (doctor.online === 'off' || branch === null) {
    return (
      <Card>
        <h2 className={H2}>{text('phoneBooking')}</h2>
        <p className="m-0">{text('phoneBookingBody', { doctor: name })}</p>
        <Row phone={phone} />
      </Card>
    );
  }
  const clock = clockOf(branch.timeZone);
  const today = dateIn(clock.zone, clock.now);
  const book = { doctor: doctor.slug, branch: branch.slug };
  if (next === null) {
    return (
      <Card>
        <h2 className={H2}>{text('nearestTimes')}</h2>
        <Callout tone="info" icon="clock" title={text('unreadTitle')}>
          {text('unreadBody')}
        </Callout>
        <Row phone={phone} />
      </Card>
    );
  }
  switch (next.kind) {
    case 'slot':
      return (
        <Card>
          <h2 className={H2}>{text('nearestTimes')}</h2>
          {days
            .filter((day) => day.times.length > 0)
            .slice(0, DAYS)
            .map((day) => (
              <div key={day.date} className="flex flex-col gap-2">
                <span className="text-caption leading-body text-text-muted">
                  {dayLine(clock, day.date)}
                </span>
                <div className="site-times grid gap-2">
                  {day.times.slice(0, TIMES).map((at) => (
                    <TimeButton
                      key={at}
                      time={clockIn(clock.zone, new Date(at))}
                      href={bookHref({ ...book, at })}
                    />
                  ))}
                </div>
              </div>
            ))}
          <Book href={bookHref(book)} icon="calendar-plus">
            {text('bookAppointment')}
          </Book>
        </Card>
      );
    case 'queue':
      return (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={H2}>{queueTitle(clock, next)}</h2>
            <QueueHours clock={clock} next={next} />
          </div>
          <Numbers clock={clock} next={next} />
          <p className="m-0 text-caption leading-body text-text-muted">{text('queueNote')}</p>
          <Book href={bookHref({ ...book, queue: queueOf(next) })} icon="users">
            {text('takeNumber')}
          </Book>
        </Card>
      );
    case 'full':
      return (
        <Card>
          <h2 className={H2}>{text('queueToday')}</h2>
          <Callout tone="info" icon="users" title={text('fullTitle')}>
            {typeof next.opensAt === 'string'
              ? text('fullOpens', { when: whenLine(clock, next.opensAt) })
              : text('fullNoNext')}
          </Callout>
          <Row phone={phone} />
        </Card>
      );
    case 'none':
      return (
        <Card>
          <h2 className={H2}>{text('nearestTimes')}</h2>
          <Callout
            tone="info"
            icon="calendar"
            title={
              next.searchedUntil === undefined
                ? text('noneSoon')
                : text('noneTitle', { date: shortDate(next.searchedUntil, today) })
            }
          >
            {text('noneBody')}
          </Callout>
          <Row phone={phone} others={others} />
        </Card>
      );
  }
}

/** «مفتوح حتى 14:00» today; another day's queue says its hours and is not open yet. */
function QueueHours({ clock, next }: { clock: Clock; next: NextFree }) {
  const { openUntil, startsAt } = next;
  if (openUntil === undefined) return null;
  const to = endTime(clock, new Date(openUntil));
  if (queueDate(clock, next) === undefined || startsAt === undefined) {
    return <Badge tone="success">{text('queueOpenUntil', { time: to })}</Badge>;
  }
  const from = ltr(clockIn(clock.zone, new Date(startsAt)));
  return <Badge tone="neutral">{text('queueFromTo', { from, to })}</Badge>;
}

function Row({ phone, others = false }: { phone: string | null; others?: boolean }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <CallButton phone={phone} wide={false} />
      {others && <LinkButton href="/">{text('otherDoctors')}</LinkButton>}
    </div>
  );
}

const queueOf = ({ date, shiftId }: NextFree) =>
  date === undefined || shiftId === undefined ? undefined : { date, shiftId };

function Book({
  href,
  icon,
  children,
}: {
  href: string;
  icon: 'calendar-plus' | 'users';
  children: ReactNode;
}) {
  return (
    <>
      <LinkButton href={href} icon={icon} variant="primary" size="lg" wide>
        {children}
      </LinkButton>
      <span className="text-caption leading-body text-text-muted">{text('bookFree')}</span>
    </>
  );
}

function Numbers({ clock, next }: { clock: Clock; next: NextFree }) {
  const { now, nextNumber, expectedAt } = next;
  const tiles: { label: string; value: string; mine?: boolean }[] = [
    ...(typeof now === 'number' ? [{ label: text('queueNow'), value: String(now) }] : []),
    ...(nextNumber === undefined
      ? []
      : [{ label: text('queueYours'), value: String(nextNumber), mine: true }]),
    ...(expectedAt === undefined
      ? []
      : [{ label: text('queueExpected'), value: clockIn(clock.zone, new Date(expectedAt)) }]),
  ];
  return (
    <dl className="m-0 grid auto-cols-fr grid-flow-col gap-2 text-center">
      {tiles.map(({ label, value, mine }) => (
        <div
          key={label}
          className={cn(
            'flex flex-col gap-1 rounded-control bg-bg-surface-raised px-2 py-4 text-caption leading-body text-text-muted',
            mine && 'bg-selection-default',
          )}
        >
          <dt>{label}</dt>
          <dd
            dir="ltr"
            className="m-0 text-heading-md leading-heading font-bold text-text-default tabular-nums"
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
