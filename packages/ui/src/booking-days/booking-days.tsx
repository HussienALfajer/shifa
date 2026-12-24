// BookingDays (slice A-11a-03), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A11SheetComponents; its place is A11Book): the days a patient may book, in a
// row of seven, or a strip that scrolls sideways on a phone. Each day has its name, its number and
// how many times are free; a holiday and a full day cannot be chosen and say why. Behaviour from UI
// SDK's Radio group: one Tab stop, the arrows move and choose in reading order.
import { Radio as BaseRadio, RadioGroup as BaseRadioGroup } from '@ui-sdk/react/radio';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';

export interface BookingDay {
  /** "YYYY-MM-DD". */
  date: string;
  /** «الخميس». */
  weekday: string;
  /** «24». */
  day: string;
  /** How many times are free, in words: «9 أوقات». */
  free?: string | undefined;
  /** Not to be chosen: a holiday, or no time left. */
  closed?: 'holiday' | 'full' | undefined;
}

export interface BookingDaysProps {
  days: readonly BookingDay[];
  /** The chosen date. */
  value?: string | null | undefined;
  defaultValue?: string | null | undefined;
  onValueChange?: ((date: string) => void) | undefined;
  /** Names the group («الأيام»). */
  label?: string | undefined;
  className?: string | undefined;
}

const WORDS: Record<Direction, { days: string; holiday: string; full: string; chosen: string }> = {
  rtl: { days: 'الأيام', holiday: 'عطلة', full: 'ممتلئ', chosen: 'مختار' },
  ltr: { days: 'Days', holiday: 'Closed', full: 'Full', chosen: 'Chosen' },
};

export function BookingDays({
  days,
  value,
  defaultValue,
  onValueChange,
  label,
  className,
}: BookingDaysProps) {
  const words = WORDS[useDirection()];
  return (
    <BaseRadioGroup
      aria-label={label ?? words.days}
      {...(value === undefined ? {} : { value })}
      {...(defaultValue === undefined ? {} : { defaultValue })}
      onValueChange={(next: string | null) => {
        if (next !== null) onValueChange?.(next);
      }}
      data-slot="booking-days"
      className={cn(
        // The strip keeps room for the focus ring that the scroll box would cut.
        'flex gap-2 overflow-x-auto p-1 font-ui sm:grid sm:grid-cols-7 sm:overflow-visible',
        className,
      )}
    >
      {days.map((day) => (
        <BaseRadio
          key={day.date}
          value={day.date}
          disabled={day.closed !== undefined}
          className={cn(
            'group/day flex shrink-0 basis-(--shifa-width-19) cursor-pointer flex-col items-center gap-0.5 rounded-control border border-border-default bg-bg-surface px-1 py-2',
            'text-caption leading-heading text-text-default hover:bg-selection-subtle',
            'data-checked:border-brand-primary data-checked:bg-selection-strong',
            'data-disabled:cursor-not-allowed data-disabled:bg-bg-surface-raised data-disabled:text-text-muted',
            'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
          )}
        >
          <span>{day.weekday}</span>
          <b className="text-body leading-heading font-semibold tabular-nums">{day.day}</b>
          <span className="text-text-muted group-data-checked/day:hidden">
            {day.closed === undefined ? day.free : words[day.closed]}
          </span>
          <span className="hidden group-data-checked/day:inline">{words.chosen}</span>
        </BaseRadio>
      ))}
    </BaseRadioGroup>
  );
}
