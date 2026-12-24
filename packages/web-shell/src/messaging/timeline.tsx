// «ماذا يصل المريض» (slice A-09-05; drawing `A09Events`, improvement 4): one made-up booking and what
// would reach that patient with the switches as they stand.
import { MESSAGE_RULES } from '@shifa/contracts';
import { FORMAT_LOCALE } from '@shifa/i18n/runtime';
import { clockTime, dayDate } from '../auth/dates.ts';
import { MessagingCard } from './parts.tsx';
import { momentOf, useMessagingText } from './text.ts';

const WEEKDAY = new Intl.DateTimeFormat(FORMAT_LOCALE, { weekday: 'long' });
/** «الأحد 27/12». */
const dayOf = (at: number) => `${WEEKDAY.format(at)} ${dayDate(at).slice(0, 5)}`;

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/** The example's hour: in the working day, so no reminder of it falls in the quiet hours. */
function exampleAt(now: number): number {
  const at = new Date(now + 3 * DAY_MS);
  at.setHours(10, 15, 0, 0);
  return at.getTime();
}

/** When a booking made now would be told: at once, or when the quiet hours end. */
function toldAt(now: number): number {
  const at = new Date(now);
  const hour = at.getHours();
  const [from, to] = [MESSAGE_RULES.quietFrom, MESSAGE_RULES.quietTo].map((t) =>
    Number.parseInt(t, 10),
  );
  if (from === undefined || to === undefined || (hour < from && hour >= to)) return now;
  if (hour >= from) at.setDate(at.getDate() + 1);
  at.setHours(to, 0, 0, 0);
  return at.getTime();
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
      when: `${dayOf(day)} ${clockTime(day)}`,
      what: text('timelineReminder'),
    },
    soon && {
      key: 'soon',
      when: `${dayOf(at)} ${clockTime(at - 2 * HOUR_MS)}`,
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
      text={text('timelineExample', { day: dayOf(at), time: clockTime(at) })}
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
