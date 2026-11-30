// CalendarGrid «شبكة التقويم» (A-04-01), as the owner approved the sheet on 2026-11-30 ("Shifa
// Screens · Clinic web", page "Proposals", A04SheetCalendarGrid): hours in rows and a column per
// doctor (a day), per day (a week) or per room. Working hours are white and open «موعد جديد»
// (unless read only); outside them the grid is darker. An appointment is a block in its type's
// booking colour with its time, name and type; «حجز إضافي» dashed with «إضافي»; a check when
// confirmed; two at once side by side. A queue shift is one block «12 من 30» with its numbers,
// the count in the warning colour when full. Leave and closures are hatched with a word; a day
// off says so; the now line is green; today's column is marked. 64 px an hour, 48 compact.
// Columns keep 150 px and the grid scrolls sideways when they do not fit. `view="month"`: weeks
// of days from Saturday (improvement 9). Times are the branch's, written left to right.
//
// Behaviour: a region named by `aria-label`; each column a group named by its title; each block
// a link (with `href`) or a button named «10:15 name، type، حجز إضافي، مؤكد». Tab follows time
// within a column; Up and Down move within a column, the reading direction's arrows to the
// nearest item in time of the neighbour column. Loading is busy; empty shows its next step.
import { type KeyboardEvent, type MouseEvent, useRef } from 'react';
import { Avatar } from '../avatar/avatar.tsx';
import { Button } from '../button/button.tsx';
import { useDensity } from '../density/density-provider.tsx';
import { EmptyState } from '../empty-state/empty-state.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';
import { SkeletonText } from '../skeleton/skeleton.tsx';
import { CalendarGridColumn } from './calendar-column.tsx';
import { CalendarMonth } from './calendar-month.tsx';
import type { CalendarBookRequest, CalendarColumn, CalendarMonthDay } from './types.ts';
import { CALENDAR_WORDS, hoursOf, rows } from './words.ts';

export type {
  CalendarBlock,
  CalendarBookRequest,
  CalendarColumn,
  CalendarMonthDay,
  CalendarQueue,
  CalendarQueueRow,
  CalendarShade,
} from './types.ts';

export interface CalendarGridProps {
  /** Names the calendar («التقويم», «كانون الأول 2026»). */
  'aria-label': string;
  /** time (default): hours and columns; month: weeks of days. */
  view?: 'time' | 'month' | undefined;
  columns?: readonly CalendarColumn[] | undefined;
  /** The first and last hour shown (8 and 14 by default). */
  from?: number | undefined;
  to?: number | undefined;
  /** The branch's time now ("HH:mm"): the now line, when within the hours. */
  now?: string | undefined;
  /** Working bands do not book (accounting, a support session). */
  readOnly?: boolean | undefined;
  loading?: boolean | undefined;
  /** Shown instead of the grid. */
  empty?:
    | {
        title: string;
        description?: string | undefined;
        action?: { label: string; onClick: () => void } | undefined;
      }
    | undefined;
  /** A working band was pressed: book with that column in those hours. */
  onBook?: ((request: CalendarBookRequest) => void) | undefined;
  /**
   * A block or queue was opened. For a link (`href`) the click event comes too; call
   * `event.preventDefault()` to navigate in the app.
   */
  onOpen?: ((id: string, event?: MouseEvent<HTMLAnchorElement>) => void) | undefined;
  /** The month view's weeks, seven days each from Saturday. */
  weeks?: readonly (readonly CalendarMonthDay[])[] | undefined;
  /** The month view's weekday names (default: the reading language's, Saturday first). */
  weekdays?: readonly string[] | undefined;
  onPickDay?: ((date: string) => void) | undefined;
  className?: string | undefined;
}

/** The next item along a column, or the nearest in time in the neighbour column. */
function nextItem(root: HTMLElement, current: HTMLElement, key: string, forward: string) {
  const items = [...root.querySelectorAll<HTMLElement>('[data-cal-item]')];
  const colOf = (el: HTMLElement) => Number(el.dataset['col']);
  const startOf = (el: HTMLElement) => Number(el.dataset['start']);
  const col = colOf(current);
  const start = startOf(current);
  const inCol = (c: number) => items.filter((el) => colOf(el) === c);
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    const list = inCol(col);
    return list[list.indexOf(current) + (key === 'ArrowDown' ? 1 : -1)];
  }
  const step = key === forward ? 1 : -1;
  const last = Math.max(...items.map(colOf));
  for (let c = col + step; c >= 0 && c <= last; c += step) {
    const list = inCol(c);
    if (list.length === 0) continue;
    return list.reduce((best, el) =>
      Math.abs(startOf(el) - start) < Math.abs(startOf(best) - start) ? el : best,
    );
  }
  return undefined;
}

export function CalendarGrid({
  view = 'time',
  columns = [],
  from = 8,
  to = 14,
  now,
  readOnly = false,
  loading = false,
  empty,
  onBook,
  onOpen,
  weeks = [],
  weekdays,
  onPickDay,
  className,
  ...aria
}: CalendarGridProps) {
  const dir = useDirection();
  const density = useDensity();
  const words = CALENDAR_WORDS[dir];
  const body = useRef<HTMLDivElement>(null);
  const shown = !loading && empty === undefined;
  const nowAt = now === undefined ? undefined : hoursOf(now);
  const nowShown = nowAt !== undefined && nowAt >= from && nowAt <= to;

  const hours: number[] = [];
  for (let h = from; h < to; h++) hours.push(h);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    if (!keys.includes(event.key) || body.current === null) return;
    const current = (event.target as HTMLElement).closest<HTMLElement>('[data-cal-item]');
    if (current === null) return;
    event.preventDefault();
    const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    nextItem(body.current, current, event.key, forward)?.focus();
  }

  return (
    <section
      aria-label={aria['aria-label']}
      aria-busy={loading || undefined}
      style={{
        ['--cal-hour' as string]:
          density === 'compact' ? 'var(--shifa-space-12)' : 'var(--shifa-space-16)',
      }}
      className={cn(
        'flex min-w-0 flex-col overflow-hidden rounded-card border border-border-default bg-bg-surface font-ui text-text-default',
        className,
      )}
    >
      {loading && (
        <div className="p-5">
          <span className="sr-only">{words.loading}</span>
          <SkeletonText lines={6} />
        </div>
      )}
      {!loading && empty !== undefined && (
        <div className="p-5">
          <EmptyState
            art="jasmine"
            size="page"
            title={empty.title}
            description={empty.description}
            {...(empty.action === undefined
              ? {}
              : {
                  actions: (
                    <Button variant="primary" onClick={empty.action.onClick}>
                      {empty.action.label}
                    </Button>
                  ),
                })}
          />
        </div>
      )}
      {shown && view === 'month' && (
        <CalendarMonth
          label={aria['aria-label']}
          weeks={weeks}
          weekdays={weekdays}
          words={words}
          dir={dir}
          onPickDay={onPickDay}
        />
      )}
      {shown && view === 'time' && (
        <div data-slot="calendar-scroll" className="overflow-x-auto">
          <div className="flex min-w-max flex-col">
            <div className="sticky top-0 z-4 flex border-b border-border-default bg-bg-surface-raised">
              <span className="w-(--shifa-width-14) flex-none" />
              {columns.map((c) => (
                <div
                  key={c.id}
                  {...(c.today === true ? { 'data-today': '' } : {})}
                  className={cn(
                    'flex min-w-(--shifa-width-37-5) flex-1 basis-0 items-center gap-2 border-s border-border-default px-3 py-2',
                    c.today === true && 'bg-selection-subtle',
                  )}
                >
                  {c.dayNumber !== undefined ? (
                    <span
                      className={cn(
                        'inline-flex h-(--shifa-size-avatar-sm) min-w-(--shifa-size-avatar-sm) items-center justify-center rounded-pill font-semibold tabular-nums',
                        c.today === true && 'bg-brand-primary text-brand-on-primary',
                      )}
                    >
                      {c.dayNumber}
                    </span>
                  ) : c.icon !== undefined ? (
                    <span className="inline-flex size-(--shifa-size-avatar-sm) items-center justify-center rounded-control border border-border-default bg-selection-subtle">
                      <Icon name={c.icon} />
                    </span>
                  ) : (
                    <Avatar name={c.avatarName ?? c.title} size="sm" />
                  )}
                  <span className="flex min-w-0 flex-col">
                    <strong className="truncate text-data font-semibold leading-heading">
                      {c.title}
                    </strong>
                    {c.sub !== undefined && (
                      <span className="text-caption leading-heading whitespace-nowrap text-text-muted">
                        {c.sub}
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>
            {/* biome-ignore lint/a11y/noStaticElementInteractions: the arrows between its items */}
            <div
              ref={body}
              onKeyDown={onKeyDown}
              style={{ height: rows(to - from) }}
              className="relative flex"
            >
              <div aria-hidden="true" className="relative w-(--shifa-width-14) flex-none">
                {hours.map((h) => (
                  <span
                    key={h}
                    dir="ltr"
                    style={{ top: rows(h - from) }}
                    className={cn(
                      'absolute inset-x-0 px-2 text-center text-caption leading-heading text-text-muted tabular-nums',
                      h !== from && '-translate-y-1/2',
                    )}
                  >
                    {`${String(h).padStart(2, '0')}:00`}
                  </span>
                ))}
                {nowShown && (
                  <span
                    dir="ltr"
                    style={{ top: rows(nowAt - from) }}
                    className="absolute inset-x-1 z-3 -translate-y-1/2 rounded-pill bg-brand-primary px-1 text-center text-caption leading-heading text-brand-on-primary tabular-nums"
                  >
                    {now}
                  </span>
                )}
              </div>
              {columns.map((c, i) => (
                <CalendarGridColumn
                  key={c.id}
                  column={c}
                  index={i}
                  start={from}
                  words={words}
                  readOnly={readOnly}
                  hourPx={density === 'compact' ? 48 : 64}
                  onBook={onBook}
                  onOpen={onOpen}
                />
              ))}
              {nowShown && (
                <div
                  aria-hidden="true"
                  data-slot="calendar-now"
                  style={{ top: rows(nowAt - from), insetInlineStart: 'var(--shifa-width-14)' }}
                  className="pointer-events-none absolute end-0 z-3 h-0 border-t-2 border-brand-primary"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
