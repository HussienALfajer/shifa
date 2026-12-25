// BookingSummary (slice A-11a-05), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A11SheetComponents; its place is A11Book): the time a patient chose, over every
// step, with how long it is still kept. The count ticks for the eye only; a screen reader hears it at
// five minutes, at one minute and at the end.
import { type ReactNode, useEffect, useEffectEvent, useState } from 'react';
import { Button } from '../button/button.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';

/** `soon`: under a minute is left. */
export type BookingHoldPhase = 'held' | 'soon' | 'ended';

export interface BookingSummaryProps {
  /** «الخميس 24/12/2026، 10:15». */
  title: ReactNode;
  /** «د. سامر حداد · استشارة جديدة». */
  detail?: ReactNode;
  /** When the time stops being kept, in the device's own milliseconds; none: no count. */
  endsAt?: number | undefined;
  /** «09:52»: shown in place of the count where the wait is on someone else. */
  endsAtTime?: string | undefined;
  /** The phase as it stands, and again at each change. */
  onPhase?: ((phase: BookingHoldPhase) => void) | undefined;
  /** «غيّر»; without it there is no button. */
  onChange?: (() => void) | undefined;
  /** What a screen reader hears of the button («غيّر الموعد»). */
  changeLabel?: string | undefined;
  /** The clock; a story and the design system's canvas stand still with their own. */
  now?: (() => number) | undefined;
  className?: string | undefined;
}

interface Words {
  held: string;
  until: string;
  left: string;
  change: string;
  five: string;
  one: string;
  over: string;
}
const WORDS: Record<Direction, Words> = {
  rtl: {
    held: 'محجوز لك',
    until: 'محجوز لك حتى',
    left: 'بقي',
    change: 'غيّر',
    five: 'الوقت محجوز لك 5 دقائق.',
    one: 'بقيت دقيقة واحدة على وقتك المحجوز.',
    over: 'انتهى وقت الحجز.',
  },
  ltr: {
    held: 'Held for',
    until: 'Held until',
    left: 'Left:',
    change: 'Change',
    five: 'The time is held for 5 minutes.',
    one: 'One minute is left.',
    over: 'The hold is over.',
  },
};

const MINUTE = 60;
/** The answer takes a moment to arrive: a five-minute hold is never drawn at 5:00 exactly. */
const FIVE = { from: 4.5 * MINUTE, to: 5 * MINUTE };

const phaseOf = (left: number): BookingHoldPhase =>
  left <= 0 ? 'ended' : left < MINUTE ? 'soon' : 'held';

const secondsTo = (endsAt: number, now: () => number): number =>
  Math.max(0, Math.ceil((endsAt - now()) / 1000));

/** Seconds left, read again each second and when the page comes back to the front. */
function useSecondsLeft(endsAt: number | undefined, clock: () => number): number | null {
  const [now, setNow] = useState<{ endsAt: number; left: number } | null>(null);
  useEffect(() => {
    if (endsAt === undefined) return;
    const read = () => {
      setNow({ endsAt, left: secondsTo(endsAt, clock) });
    };
    read();
    const timer = setInterval(read, 1000);
    document.addEventListener('visibilitychange', read);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', read);
    };
  }, [endsAt, clock]);
  if (endsAt === undefined) return null;
  return now?.endsAt === endsAt ? now.left : secondsTo(endsAt, clock);
}

const count = (left: number) =>
  `${String(Math.floor(left / MINUTE))}:${String(left % MINUTE).padStart(2, '0')}`;

export function BookingSummary({
  title,
  detail,
  endsAt,
  endsAtTime,
  onPhase,
  onChange,
  changeLabel,
  now = Date.now,
  className,
}: BookingSummaryProps) {
  const words = WORDS[useDirection()];
  const left = useSecondsLeft(endsAt, now);
  const phase = left === null ? null : phaseOf(left);
  const tell = useEffectEvent((next: BookingHoldPhase) => onPhase?.(next));
  useEffect(() => {
    if (phase !== null) tell(phase);
  }, [phase, endsAt]);
  const [five] = useState(() => left !== null && left > FIVE.from && left <= FIVE.to);
  const heard =
    phase === 'ended' ? words.over : phase === 'soon' ? words.one : five ? words.five : '';
  const soon = phase === 'soon';
  return (
    <div
      data-slot="booking-summary"
      data-phase={phase ?? undefined}
      className={cn(
        'flex items-center gap-x-4 gap-y-2 rounded-control bg-selection-subtle px-4 py-3 font-ui text-data leading-body text-text-default',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="font-semibold break-words">{title}</b>
        {detail !== undefined && (
          <small className="text-caption leading-body text-text-muted">{detail}</small>
        )}
        {left !== null && phase !== 'ended' && (
          <span
            aria-hidden="true"
            data-slot="booking-hold"
            className={cn(
              'mt-1 inline-flex items-center gap-1 text-caption leading-body tabular-nums',
              soon && 'font-semibold text-status-warning-fg',
            )}
          >
            <Icon name="clock" size="sm" />
            {soon ? words.left : endsAtTime === undefined ? words.held : words.until}{' '}
            <bdi dir="ltr">{!soon && endsAtTime !== undefined ? endsAtTime : count(left)}</bdi>
          </span>
        )}
        {left !== null && (
          <span role="status" className="sr-only">
            {heard}
          </span>
        )}
      </div>
      {onChange !== undefined && (
        <Button variant="ghost" size="sm" onClick={onChange} aria-label={changeLabel}>
          {words.change}
        </Button>
      )}
    </div>
  );
}
