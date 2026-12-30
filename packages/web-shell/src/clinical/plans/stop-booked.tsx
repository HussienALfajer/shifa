// An appointment booked for what leaves a plan stands until somebody cancels it (the audit of B-02; spec
// B-02a criterion 23): who stops the treatments is told, before and after.
import { Callout } from '@shifa/ui';
import { dayIn, fullDate, wallClock } from '../../appointments/time.ts';
import type { AnyItem } from './draft.ts';
import type { PlansText } from './words.ts';

export type Booking = NonNullable<AnyItem['appointment']>;
/** Each once, the nearest first: several treatments may be booked in one. */
export const bookedFor = (items: readonly AnyItem[]): readonly Booking[] => [
  ...new Map(
    items
      .flatMap((i) => (i.appointment === null ? [] : [i.appointment]))
      .toSorted((a, b) => (a.startsAt < b.startsAt ? -1 : 1))
      .map((a) => [a.id, a]),
  ).values(),
];

export function StopBooked({
  bookings,
  isOver = false,
  zone,
  text,
}: {
  bookings: readonly Booking[];
  /** They have left. */
  isOver?: boolean;
  zone: string;
  text: PlansText;
}) {
  return bookings.map(({ id, startsAt }) => (
    <Callout key={id} tone="warning">
      {text(isOver ? 'stoppedBooked' : 'stopBooked', {
        date: fullDate(dayIn(startsAt, zone)),
        time: wallClock(startsAt, zone),
      })}
    </Callout>
  ));
}
