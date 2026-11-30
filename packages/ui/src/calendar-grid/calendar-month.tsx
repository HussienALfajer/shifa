// CalendarGrid's month view (A-04-01 improvement 9, sheet A04SheetCalendarGrid): a grid of weeks
// from Saturday, each day with its count, leave and closure marks and a queue's fill; a press
// opens that day. One Tab stop (today, else the first day of the month); the arrows of the reading
// direction move a day, Up and Down a week, Home and End the week's ends; Enter or Space picks.
import { type KeyboardEvent, useRef, useState } from 'react';
import { cn } from '../lib/cn.ts';
import type { Direction } from '../providers/direction-provider.tsx';
import { HATCH } from './calendar-column.tsx';
import type { CalendarMonthDay } from './types.ts';
import type { CalendarWords } from './words.ts';

export interface CalendarMonthProps {
  label: string;
  weeks: readonly (readonly CalendarMonthDay[])[];
  weekdays?: readonly string[] | undefined;
  words: CalendarWords;
  dir: Direction;
  onPickDay?: ((date: string) => void) | undefined;
}

const MARK = {
  leave: 'bg-status-warning-bg text-status-warning-fg',
  closure: 'bg-status-info-bg text-status-info-fg',
  none: 'bg-status-neutral-bg text-status-neutral-fg',
} as const;

export function CalendarMonth({
  label,
  weeks,
  weekdays,
  words,
  dir,
  onPickDay,
}: CalendarMonthProps) {
  const days = weeks.flat();
  const first = days.find((d) => d.today === true) ?? days.find((d) => d.outside !== true);
  const [active, setActive] = useState(first?.date);
  const cells = useRef(new Map<string, HTMLElement>());
  const stop = days.some((d) => d.date === active) ? active : first?.date;

  function onKeyDown(event: KeyboardEvent<HTMLElement>, day: CalendarMonthDay) {
    const i = days.indexOf(day);
    const column = i % 7;
    const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const backward = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    let target: CalendarMonthDay | undefined;
    if (event.key === forward) target = days[i + 1];
    else if (event.key === backward) target = days[i - 1];
    else if (event.key === 'ArrowDown') target = days[i + 7];
    else if (event.key === 'ArrowUp') target = days[i - 7];
    else if (event.key === 'Home') target = days[i - column];
    else if (event.key === 'End') target = days[i - column + 6];
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onPickDay?.(day.date);
      return;
    } else return;
    event.preventDefault();
    if (target === undefined) return;
    setActive(target.date);
    cells.current.get(target.date)?.focus();
  }

  return (
    <div role="grid" aria-label={label} className="flex flex-col">
      <div
        role="row"
        className="grid grid-cols-7 border-b border-border-default bg-bg-surface-raised"
      >
        {(weekdays ?? words.weekdays).map((w) => (
          <span
            key={w}
            role="columnheader"
            className="p-2 text-center text-caption font-medium leading-heading text-text-muted"
          >
            {w}
          </span>
        ))}
      </div>
      {weeks.map((week, r) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: weeks have no id of their own
          key={r}
          role="row"
          className="grid grid-cols-7 border-border-default not-first-of-type:border-t"
        >
          {week.map((day) => {
            return (
              <div
                key={day.date}
                ref={(el) => {
                  if (el === null) cells.current.delete(day.date);
                  else cells.current.set(day.date, el);
                }}
                role="gridcell"
                {...(day.ariaLabel === undefined ? {} : { 'aria-label': day.ariaLabel })}
                {...(day.today === true ? { 'aria-current': 'date' as const } : {})}
                data-date={day.date}
                tabIndex={day.date === stop ? 0 : -1}
                onFocus={() => {
                  setActive(day.date);
                }}
                onKeyDown={(event) => {
                  onKeyDown(event, day);
                }}
                onClick={() => {
                  onPickDay?.(day.date);
                }}
                style={day.closed === true ? HATCH : undefined}
                className={cn(
                  'flex min-h-(--shifa-size-target-min) min-w-0 cursor-pointer flex-col gap-1 border-s border-border-default p-2 first:border-s-0',
                  'bg-bg-surface text-start text-text-default hover:bg-selection-subtle',
                  'in-data-[density=compact]:p-1',
                  (day.outside === true || day.off === true) && 'bg-bg-surface-raised',
                  day.outside === true && 'text-text-muted',
                  'focus-visible:relative focus-visible:z-1 focus-visible:shadow-focus focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-border-focus focus-visible:transition-none',
                )}
              >
                <span className="flex items-center gap-2">
                  <span
                    data-slot="calendar-day-number"
                    className={cn(
                      'inline-flex size-7 items-center justify-center rounded-pill font-semibold tabular-nums',
                      day.today === true && 'bg-brand-primary text-brand-on-primary',
                    )}
                  >
                    {day.label}
                  </span>
                  {day.count !== undefined && (
                    <span className="truncate text-caption leading-heading text-text-muted tabular-nums">
                      {day.count}
                    </span>
                  )}
                </span>
                {(day.marks ?? []).map((m) => (
                  <span
                    key={m.text}
                    className={cn(
                      'block truncate rounded-mark px-1 text-caption leading-heading',
                      MARK[m.kind ?? 'none'],
                    )}
                  >
                    {m.text}
                  </span>
                ))}
                {day.fill !== undefined && (
                  <span aria-hidden="true" className="h-1 overflow-hidden rounded-pill bg-bg-app">
                    <span
                      style={{ width: `${String(Math.round(Math.min(1, day.fill) * 100))}%` }}
                      className="block h-full bg-brand-primary"
                    />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
