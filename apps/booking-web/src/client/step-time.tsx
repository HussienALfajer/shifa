'use client';
// Step 1 (slice A-11a-05, drawing `A11Book`: `type`, `time`, `number`, `noTimes`): the type, then a day
// with its times, or the number a booking takes now. A link that chose already finds it chosen.
import type { PublicFreeDay, PublicFreeTime, PublicQueue } from '@shifa/contracts';
import { type BookingDay, BookingDays, Button, Callout, Spinner } from '@shifa/ui/booking';
import { useEffect, useState } from 'react';
import { ltr } from '../lib/ltr.ts';
import { phoneIn } from '../lib/say.ts';
import { clockIn, dateIn, dayName, shortDate } from '../lib/time.ts';
import { Card, H2, LinkButton } from '../ui/bits.tsx';
import { type Answer, call, now } from './call.ts';
import { isSamePick, type Pick } from './draft.ts';
import { CAPTION, Choice, StepActs, Tiles, Times, Title, tileNumber } from './look.tsx';
import { TroubleNote } from './trouble.tsx';
import type { Booking } from './use-booking.ts';
import { dayOf, minutesWords, text, timeOf } from './when.ts';

const WEEK = 7;
const plus = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export interface FreeOf {
  address: string;
  doctor: string;
  branch: string | null;
  typeId: string;
}
const freeTime = ({ address, doctor, branch, typeId }: FreeOf, from: string) => {
  const query = new URLSearchParams({ typeId, from, days: String(WEEK) });
  if (branch !== null) query.set('branch', branch);
  const path = `/public/clinics/${address}/doctors/${doctor}/free-time?${query.toString()}`;
  return call<PublicFreeTime>('GET', path);
};

const isFree = (day: PublicFreeDay): boolean =>
  day.times.length > 0 || day.queues.some((q) => q.full === null);

interface Shown {
  key: string;
  answer: Answer<PublicFreeTime>;
}

/** Seven days from `from`; the first window opens at the nearest free day. */
export function useFreeTime(of: FreeOf | null, zone: string, start?: string) {
  const today = dateIn(zone, now());
  const [from, setFrom] = useState(start !== undefined && start > today ? start : today);
  const [again, setAgain] = useState(0);
  const [shown, setShown] = useState<Shown | null>(null);
  const key = of === null ? '' : `${of.typeId} ${from} ${String(again)}`;
  useEffect(() => {
    if (of === null || shown?.key === key) return;
    let left = false;
    void freeTime(of, from).then((answer) => {
      if (left) return;
      const nearest = answer.kind === 'ok' ? answer.data.nearest : undefined;
      const first =
        nearest?.date ??
        (nearest?.startsAt === undefined ? undefined : dateIn(zone, new Date(nearest.startsAt)));
      // Nothing this week: the days begin where something is free.
      if (answer.kind === 'ok' && from === today && first !== undefined && first > plus(from, 6)) {
        setFrom(first);
        return;
      }
      setShown({ key, answer });
    });
    return () => {
      left = true;
    };
  }, [of, key, from, zone, today, shown]);
  return {
    from,
    today,
    answer: shown?.key === key ? shown.answer : null,
    move: (weeks: number) => {
      const next = plus(from, weeks * WEEK);
      setFrom(next < today ? today : next);
    },
    retry: () => {
      setAgain((n) => n + 1);
    },
  };
}

const dayView = (day: PublicFreeDay): BookingDay => ({
  date: day.date,
  weekday: dayName(day.date),
  day: String(Number(day.date.slice(8))),
  ...(day.closed
    ? { closed: 'holiday' as const }
    : isFree(day)
      ? {
          free:
            day.times.length > 0
              ? text('freeCount', { count: day.times.length })
              : text('numbersDay'),
        }
      : { closed: 'full' as const }),
});

export interface DaysAndTimesProps {
  free: ReturnType<typeof useFreeTime>;
  zone: string;
  pick: Pick | null;
  onPick: (pick: Pick | null) => void;
  phone: string | null;
  city: string | null;
  title: string;
  /** A move is to a time: a number is cancelled and taken again. */
  timesOnly?: boolean;
}

/** The day, then its times and numbers. */
export function DaysAndTimes({
  free,
  zone,
  pick,
  onPick,
  phone,
  city,
  title,
  timesOnly = false,
}: DaysAndTimesProps) {
  const { answer, today, from } = free;
  const picked =
    pick === null ? null : 'date' in pick ? pick.date : dateIn(zone, new Date(pick.startsAt));
  const [asked, setAsked] = useState<string | null>(null);
  if (answer === null) {
    return (
      <Card>
        <Spinner label={text('loadingTimes')} />
      </Card>
    );
  }
  if (answer.kind !== 'ok') {
    return (
      <Card>
        <Callout tone="warning" title={text('unreadTitle')}>
          {text('notSent')}
        </Callout>
        <div>
          <Button onClick={free.retry}>{text('tryAgain')}</Button>
        </div>
      </Card>
    );
  }
  const { nearest, searchedUntil } = answer.data;
  const days = timesOnly ? answer.data.days.map((d) => ({ ...d, queues: [] })) : answer.data.days;
  if (nearest.kind === 'none' && !days.some(isFree)) {
    return (
      <Card>
        <h2 className={H2}>{title}</h2>
        <Callout
          tone="info"
          icon="calendar"
          title={text('noTimesTitle', { date: shortDate(searchedUntil, today) })}
        >
          {phone === null
            ? text('noTimesBodyNoPhone')
            : text('noTimesBody', { phone: phoneIn(phone) })}
        </Callout>
      </Card>
    );
  }
  const wanted = asked ?? picked;
  const day =
    days.find((d) => d.date === wanted && isFree(d)) ?? days.find((d) => isFree(d)) ?? undefined;
  return (
    <Card>
      <h2 className={H2}>{title}</h2>
      <BookingDays
        label={text('days')}
        days={days.map(dayView)}
        value={day?.date ?? null}
        onValueChange={(date) => {
          setAsked(date);
          onPick(null);
        }}
      />
      {(from > today || searchedUntil > plus(from, WEEK - 1)) && (
        <div className="flex flex-wrap justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={from <= today}
            onClick={() => {
              free.move(-1);
            }}
          >
            {text('nearerDays')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={searchedUntil <= plus(from, WEEK - 1)}
            onClick={() => {
              free.move(1);
            }}
          >
            {text('moreDays')}
          </Button>
        </div>
      )}
      {day === undefined ? (
        <p className="m-0">{text('dayNoTimes')}</p>
      ) : (
        <DayChoices day={day} zone={zone} pick={pick} onPick={onPick} />
      )}
      <span className={CAPTION}>
        {city === null ? text('zoneNoteBranch') : text('zoneNote', { city })}
      </span>
    </Card>
  );
}

const queuePick = (q: PublicQueue): Pick => ({ date: q.date, shiftId: q.shiftId });

function DayChoices({ day, zone, pick, onPick }: PickProps & { day: PublicFreeDay; zone: string }) {
  const { queues, times } = day;
  const open = queues.filter((q) => q.full === null);
  const only = open.length === 1 && times.length === 0 ? open[0] : undefined;
  // The one thing to take that day is taken by the day itself.
  useEffect(() => {
    if (only && !isSamePick(pick, queuePick(only))) onPick(queuePick(only));
  });
  return (
    <>
      {queues.map((q) => (
        <Queue
          key={q.shiftId}
          queue={q}
          zone={zone}
          alone={only !== undefined}
          chosen={isSamePick(pick, queuePick(q))}
          onChoose={() => {
            onPick(queuePick(q));
          }}
        />
      ))}
      {times.length > 0 && (
        <Times
          zone={zone}
          times={times}
          label={open.length > 0 ? text('orTime') : dayOf(zone, day.date)}
          chosen={pick !== null && 'startsAt' in pick ? pick.startsAt : undefined}
          onPick={(startsAt) => {
            onPick({ startsAt });
          }}
        />
      )}
    </>
  );
}
interface PickProps {
  pick: Pick | null;
  onPick: (pick: Pick | null) => void;
}

function Queue({
  queue,
  zone,
  alone,
  chosen,
  onChoose,
}: {
  queue: PublicQueue;
  zone: string;
  alone: boolean;
  chosen: boolean;
  onChoose: () => void;
}) {
  const { now: inRoom, nextNumber, expectedAt, full, date, shiftId, openUntil } = queue;
  const today = date === dateIn(zone, now());
  const hours = text('numberShift', { from: ltr(shiftId), to: timeOf(zone, openUntil) });
  if (full !== null || nextNumber === null) {
    return (
      <Callout tone="info" icon="users" title={hours}>
        {text('numbersFull')}
      </Callout>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <h3 className={H2}>
        {today ? text('yourNumberToday') : text('yourNumberOn', { day: dayOf(zone, date) })}
      </h3>
      <Tiles
        tiles={[
          ...(inRoom === null ? [] : [{ label: text('nowNumber'), value: tileNumber(inRoom) }]),
          { label: text('yourNumber'), value: tileNumber(nextNumber), mine: true },
          ...(expectedAt === null
            ? []
            : [{ label: text('expected'), value: clockIn(zone, new Date(expectedAt)) }]),
        ]}
      />
      {!alone && (
        <Choice chosen={chosen} onChoose={onChoose} title={text('takeNumber')} note={hours} />
      )}
      <span className={CAPTION}>{text('numberNote')}</span>
    </div>
  );
}

export function StepTime({ booking }: { booking: Booking }) {
  const { shop, draft, busy, update, take } = booking;
  const { branch, doctor, types, phone } = shop;
  const zone = branch.timeZone;
  const pick = draft?.pick ?? null;
  const typeId = draft?.typeId ?? null;
  const [start] = useState(() =>
    pick === null ? undefined : 'date' in pick ? pick.date : dateIn(zone, new Date(pick.startsAt)),
  );
  const [of, setOf] = useState<FreeOf | null>(null);
  const wanted =
    typeId === null
      ? null
      : { address: shop.address, doctor: doctor.slug, branch: branch.slug, typeId };
  if (of?.typeId !== wanted?.typeId) setOf(wanted);
  const free = useFreeTime(of, zone, start);
  const days = free.answer?.kind === 'ok' ? free.answer.data.days : undefined;
  const numbers = pick === null ? days?.every((d) => d.times.length === 0) : 'date' in pick;
  const name = doctor.name;
  // A time of another type, or one that went meanwhile, is not chosen any more.
  const stands =
    pick !== null &&
    (days === undefined ||
      days.some((d) =>
        'date' in pick
          ? d.queues.some((q) => q.full === null && isSamePick(queuePick(q), pick))
          : d.times.includes(pick.startsAt),
      ));
  return (
    <>
      <Title>
        {text(numbers === true ? 'takeNumberWithTitle' : 'bookWithTitle', { doctor: name })}
      </Title>
      <Card>
        <h2 className={H2}>{text('typeTitle')}</h2>
        <div className="flex flex-col gap-3">
          {types.map((type) => {
            const minutes = minutesWords(type.minutes);
            const hint =
              type.hint === null
                ? undefined
                : text(type.hint === 'first' ? 'hintFirst' : 'hintFollowUp');
            return (
              <Choice
                key={type.id}
                chosen={type.id === typeId}
                title={type.name}
                note={hint === undefined ? minutes : text('dots', { first: minutes, second: hint })}
                onChoose={() => {
                  update({ typeId: type.id, hold: null });
                }}
              />
            );
          })}
        </div>
      </Card>
      {typeId !== null && (
        <DaysAndTimes
          free={free}
          zone={zone}
          pick={stands ? pick : null}
          onPick={(next) => {
            // Another time is another hold: the one before is let go when this one is taken.
            if (!isSamePick(pick, next)) update({ pick: next, hold: null });
          }}
          phone={phone}
          city={branch.city}
          title={text('dayAndTime')}
        />
      )}
      <TroubleNote booking={booking} />
      <StepActs>
        <Button
          variant="primary"
          size="lg"
          loading={busy}
          disabled={typeId === null || !stands || free.answer?.kind !== 'ok'}
          onClick={() => {
            if (pick !== null) void take(pick);
          }}
        >
          {text('next')}
        </Button>
        <LinkButton href={`/${doctor.slug}?branch=${branch.slug}`} variant="ghost" size="lg">
          {text('back')}
        </LinkButton>
      </StepActs>
    </>
  );
}
