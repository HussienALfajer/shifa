// «ماذا يصل المريض» (slice A-09-05; drawing `A09Events`, improvement 4): one made-up booking and what
// would reach that patient with the switches as they stand.
import { MESSAGE_RULES } from '@shifa/contracts';
import { FORMAT_LOCALE } from '@shifa/i18n/runtime';
import { DEFAULT_ZONE } from '../appointments/book/use-booking.ts';
import { addDays, dayIn, instantOf, wallClock } from '../appointments/time.ts';
import { MessagingCard } from './parts.tsx';
import { dayDate, momentOf, useMessagingText } from './text.ts';

const WEEKDAY = new Intl.DateTimeFormat(FORMAT_LOCALE, {
  weekday: 'long',
  timeZone: DEFAULT_ZONE,
});
/** «الأحد 27/12». */
const dayOf = (at: number) => `${WEEKDAY.format(at)} ${dayDate(at).slice(0, 5)}`;

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

const hourOf = (time: string) => Number.parseInt(time, 10);

/** The example's hour: in the working day, so no reminder of it falls in the quiet hours. */
const exampleAt = (now: number): number =>
  Date.parse(instantOf(dayIn(now + 3 * DAY_MS, DEFAULT_ZONE), '10:15', DEFAULT_ZONE));

/** When a booking made now would be told: at once, or when the clinic's quiet hours end. */
function toldAt(now: number): number {
  const { quietFrom, quietTo } = MESSAGE_RULES;
  const hour = hourOf(wallClock(now, DEFAULT_ZONE));
  if (hour < hourOf(quietFrom) && hour >= hourOf(quietTo)) return now;
  const today = dayIn(now, DEFAULT_ZONE);
  const day = hour >= hourOf(quietFrom) ? addDays(today, 1) : today;
  return Date.parse(instantOf(day, quietTo, DEFAULT_ZONE));
}

export function Timeline({
  booked,
  reminder,
  soon,
  delay,
}: {
  booked: boolean;
  reminder: boolean;
  soon: boolean;
  delay: boolean;
}) {
  const text = useMessagingText();
  const now = Date.now();
  const at = exampleAt(now);
  const day = at - DAY_MS;
  const steps = [
    booked && {
      key: 'booked',
      when: momentOf(text, new Date(toldAt(now)).toISOString(), now),
      what: text('timelineBooked'),
    },
    reminder && {
      key: 'reminder',
      when: `${dayOf(day)} ${wallClock(day, DEFAULT_ZONE)}`,
      what: text('timelineReminder'),
    },
    soon && {
      key: 'soon',
      when: `${dayOf(at)} ${wallClock(at - 2 * HOUR_MS, DEFAULT_ZONE)}`,
      what: text('timelineReminderSoon'),
    },
    {
      key: 'delay',
      when: text('timelineIfDelay'),
      what: text(delay ? 'timelineDelay' : 'timelineDelayOff'),
    },
  ].filter((step) => step !== false);
  return (
    <MessagingCard
      title={text('timelineTitle')}
      text={text('timelineExample', { day: dayOf(at), time: wallClock(at, DEFAULT_ZONE) })}
    >
      <dl className="m-0 flex flex-col gap-4" data-testid="timeline">
        {steps.map((step) => (
          <div key={step.key} data-step={step.key} className="grid grid-cols-5 gap-3">
            <dt className="col-span-2 text-caption leading-body text-text-muted">{step.when}</dt>
            <dd className="col-span-3 m-0 text-data leading-body">{step.what}</dd>
          </div>
        ))}
      </dl>
    </MessagingCard>
  );
}
