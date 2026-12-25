// One column of CalendarGrid's time view (A-04-01, sheet A04SheetCalendarGrid): its working bands,
// leave and closure shades, appointment blocks and queue blocks, laid on the hour rows. Every
// focusable item carries `data-cal-item`, its column and its start, for the grid's arrow keys;
// they are written in time order, so Tab follows time within a column.
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { Icon } from '../icons/icon.tsx';
import { HUE_CLASSES, HUE_STRONG_BORDER } from '../lib/booking-hues.ts';
import { cn } from '../lib/cn.ts';
import type { CalendarBlock, CalendarBookRequest, CalendarColumn, CalendarQueue } from './types.ts';
import { type CalendarWords, hoursOf, rows } from './words.ts';

export interface CalendarColumnProps {
  column: CalendarColumn;
  index: number;
  /** The first hour of the grid. */
  start: number;
  words: CalendarWords;
  readOnly: boolean;
  /** How tall an hour is drawn (64 px, 48 compact): a block's lines follow its drawn height. */
  hourPx: number;
  onBook?: ((request: CalendarBookRequest) => void) | undefined;
  onOpen?: ((id: string, event?: MouseEvent<HTMLAnchorElement>) => void) | undefined;
}

const FOCUS = cn(
  'focus-visible:z-3 focus-visible:shadow-focus focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-border-focus focus-visible:transition-none',
);

/** Half-hour lines on a working band, lined up with the grid's hours. */
const bandLines = (from: string): CSSProperties => ({
  backgroundImage:
    'repeating-linear-gradient(to bottom, var(--shifa-color-border-default) 0 var(--shifa-border-width-thin), transparent var(--shifa-border-width-thin) calc(var(--cal-hour) / 2))',
  backgroundPosition: `0 calc(${rows(hoursOf(from) % 0.5)} * -1)`,
});

/** Leave and closure: hatched, so they read as "no booking here" without colour. */
export const HATCH: CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(135deg, var(--shifa-color-border-default) 0 var(--shifa-border-width-thin), var(--shifa-color-bg-surface-raised) var(--shifa-border-width-thin) var(--shifa-space-2))',
};

const LANE: Record<0 | 1 | 2, CSSProperties> = {
  0: { insetInlineStart: 'var(--shifa-space-1)', insetInlineEnd: '50%' },
  1: { insetInlineStart: '50%', insetInlineEnd: 'var(--shifa-space-1)' },
  2: { insetInlineStart: 'var(--shifa-space-1)', insetInlineEnd: 'var(--shifa-space-1)' },
};

const two = (n: number) => String(n).padStart(2, '0');

/**
 * The time a band was pressed at: under the pointer, in whole minutes, for a pointer press; the
 * band's start for a key (a click from Enter or Space has `detail` 0 and no place in the band).
 */
function pressedAt(event: MouseEvent<HTMLButtonElement>, band: { from: string; to: string }) {
  if (event.detail === 0) return band.from;
  const rect = event.currentTarget.getBoundingClientRect();
  const share = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0;
  const from = Math.round(hoursOf(band.from) * 60);
  const to = Math.round(hoursOf(band.to) * 60);
  const at = Math.min(
    to - 1,
    Math.max(from, from + Math.floor(Math.min(1, Math.max(0, share)) * (to - from))),
  );
  return `${two(Math.floor(at / 60))}:${two(at % 60)}`;
}

/** A block or queue: a link with `href`, else a button that calls `onOpen`. */
function Opener({
  id,
  href,
  label,
  className,
  style,
  slot,
  data,
  onOpen,
  children,
}: {
  id: string;
  href: string | undefined;
  label: string;
  className: string;
  style: CSSProperties;
  slot: string;
  data: Record<string, string>;
  onOpen: CalendarColumnProps['onOpen'];
  children: ReactNode;
}) {
  const common = { 'aria-label': label, 'data-slot': slot, style, className, ...data };
  // The name says it all in reading order; the drawn pieces (time, «إضافي», the check) are for
  // the eye.
  const shown = (
    <span aria-hidden="true" className="contents">
      {children}
    </span>
  );
  if (href !== undefined) {
    return (
      <a
        {...common}
        href={href}
        onClick={(event) => {
          onOpen?.(id, event);
        }}
      >
        {shown}
      </a>
    );
  }
  return (
    <button
      type="button"
      {...common}
      onClick={() => {
        onOpen?.(id);
      }}
    >
      {shown}
    </button>
  );
}

export function CalendarGridColumn({
  column,
  index,
  start,
  words,
  readOnly,
  hourPx,
  onBook,
  onOpen,
}: CalendarColumnProps) {
  const top = (time: string) => rows(hoursOf(time) - start);
  const span = (from: string, to: string) => rows(hoursOf(to) - hoursOf(from));
  const data = (time: string) => ({
    'data-cal-item': '',
    'data-col': String(index),
    'data-start': String(Math.round(hoursOf(time) * 60)),
  });
  const bookable = !readOnly && onBook !== undefined;

  const block = (b: CalendarBlock) => {
    // Lines by the height drawn (the sheet's 45 and 60 minutes at 64 px an hour): one under
    // 48 px, two under 64, three from 64; so a compact hour (48 px) shows two.
    const drawn = (hoursOf(b.to) - hoursOf(b.from)) * hourPx;
    const lines = drawn < 48 ? 1 : drawn < 64 ? 2 : 3;
    const short = lines === 1;
    const hue = b.hue ?? 'teal';
    const label = [
      `${b.from} ${b.title}`,
      b.sub,
      b.extra === true ? words.extraName : undefined,
      b.confirmed === true ? words.confirmed : undefined,
      b.awaiting === true ? words.awaiting : undefined,
    ]
      .filter((part) => part !== undefined && part !== '')
      .join(words.comma);
    const marks = (
      <>
        {b.extra === true && (
          <span
            aria-hidden="true"
            data-mark={words.extra}
            className="rounded-pill border border-border-strong bg-bg-surface px-1 whitespace-nowrap text-text-default before:content-mark"
          />
        )}
        {b.confirmed === true && <Icon name="check-circle" />}
        {b.awaiting === true && <Icon name="clock" />}
      </>
    );
    return (
      <Opener
        key={`b${b.id}`}
        id={b.id}
        href={b.href}
        label={label}
        slot="calendar-block"
        data={data(b.from)}
        onOpen={onOpen}
        style={{ top: top(b.from), height: span(b.from, b.to), ...LANE[b.lane ?? 2] }}
        className={cn(
          // At least 24 px, so a 15-minute block is still a target (axe target-size).
          'absolute z-2 flex min-h-6 cursor-pointer flex-col gap-0.5 overflow-hidden rounded-input border px-2 py-1',
          'text-start font-ui text-caption leading-heading no-underline hover:shadow-dropdown',
          HUE_CLASSES[hue],
          b.extra === true && cn('border-2 border-dashed', HUE_STRONG_BORDER[hue]),
          short && 'flex-row items-center gap-2 py-0',
          lines === 2 && 'gap-0',
          // A tall block's lines keep their height and the block clips them, as drawn.
          !short && '*:shrink-0',
          FOCUS,
        )}
      >
        {/* Text: the time and the name only, the start of the block's name (WCAG 2.5.3); the
            type and the «إضافي» mark are drawn from data attributes (`content-sub`,
            `content-mark` in variants.css), the mark also kept as hidden text. A tall block:
            time, mark and check on the first line, the name, then the type; a short one: one
            line, its type left out as drawn. */}
        <span className="flex min-w-0 shrink-0 items-center gap-1">
          <bdi dir="ltr" className="font-semibold tabular-nums">
            {b.from}
          </bdi>
          {!short && <span className="flex-1" />}
          {!short && marks}
        </span>
        <span
          className={cn(
            'min-w-0 truncate font-semibold',
            lines === 3 ? 'text-data' : 'text-caption',
          )}
        >
          {` ${b.title}`}
        </span>
        {b.sub !== undefined && lines === 3 && (
          <span aria-hidden="true" data-sub={b.sub} className="truncate before:content-sub" />
        )}
        {b.extra === true && <span className="sr-only">{` ${words.extra}`}</span>}
        {short && <span className="ms-auto flex shrink-0 items-center gap-1">{marks}</span>}
      </Opener>
    );
  };

  const queue = (q: CalendarQueue) => {
    const full = q.taken >= q.capacity;
    const label = words.queueName(q.from, q.to, q.taken, q.capacity);
    // A group named by the count; its numbers are drawn inside, and a press anywhere opens it
    // through the button laid over it (whose name is the group's, with no text of its own).
    return (
      <div
        key={`q${q.id}`}
        role="group"
        aria-label={label}
        data-slot="calendar-queue"
        style={{ top: top(q.from), height: span(q.from, q.to), ...LANE[2] }}
        className={cn(
          // Whole lines: the block clips the numbers that do not fit.
          'absolute z-2 flex flex-col gap-1 overflow-hidden rounded-input border border-dashed border-border-strong bg-selection-subtle p-2 *:shrink-0',
          'text-start font-ui text-caption leading-heading text-text-default',
        )}
      >
        <Opener
          id={q.id}
          href={q.href}
          label={label}
          slot="calendar-queue-open"
          data={data(q.from)}
          onOpen={onOpen}
          style={{}}
          className={cn('absolute inset-0 z-1 cursor-pointer border-0 bg-transparent p-0', FOCUS)}
        >
          {null}
        </Opener>
        <span className="flex items-center gap-2 text-text-muted">
          <bdi dir="ltr">{`${q.from}–${q.to}`}</bdi>
          <span className="flex-1" />
          <span>{q.label ?? words.queue}</span>
        </span>
        <span
          data-slot="calendar-queue-count"
          className={cn(
            'text-heading-sm font-bold leading-heading tabular-nums',
            full && 'text-status-warning-fg',
          )}
        >
          {q.taken}{' '}
          <small className="text-data font-medium text-text-muted">
            {words.of} {q.capacity}
          </small>
        </span>
        {(q.rows ?? []).map((r) => (
          <span key={r.n} className="flex min-w-0 items-baseline gap-2">
            <span
              className={cn(
                'min-w-5 text-center font-semibold tabular-nums',
                r.extra === true && 'text-status-warning-fg',
              )}
            >
              {r.n}
            </span>
            <span className="truncate">{r.name}</span>
          </span>
        ))}
        {q.more !== undefined && <span className="text-text-muted">{q.more}</span>}
      </div>
    );
  };

  const items: { at: number; node: ReactNode }[] = [
    ...(column.work ?? []).map((w) => ({
      at: hoursOf(w.from),
      node: bookable ? (
        <button
          key={`w${w.from}`}
          type="button"
          aria-label={words.book(column.title, w.from, w.to)}
          {...data(w.from)}
          onClick={(event) => {
            onBook({ columnId: column.id, from: w.from, to: w.to, at: pressedAt(event, w) });
          }}
          style={{ top: top(w.from), height: span(w.from, w.to), ...bandLines(w.from) }}
          className={cn(
            'absolute inset-x-0 block cursor-pointer border-0 bg-bg-surface p-0 hover:bg-selection-subtle',
            FOCUS,
          )}
        />
      ) : (
        <span
          key={`w${w.from}`}
          aria-hidden="true"
          style={{ top: top(w.from), height: span(w.from, w.to), ...bandLines(w.from) }}
          className="absolute inset-x-0 block bg-bg-surface"
        />
      ),
    })),
    ...(column.blocks ?? []).map((b) => ({ at: hoursOf(b.from), node: block(b) })),
    ...(column.queues ?? []).map((q) => ({ at: hoursOf(q.from), node: queue(q) })),
  ];
  items.sort((a, b) => a.at - b.at);

  return (
    <div
      role="group"
      aria-label={column.title}
      className="relative min-w-(--shifa-width-37-5) flex-1 basis-0 border-s border-border-default bg-bg-surface-raised"
      style={{
        backgroundImage:
          'repeating-linear-gradient(to bottom, var(--shifa-color-border-default) 0 var(--shifa-border-width-thin), transparent var(--shifa-border-width-thin) var(--cal-hour))',
      }}
    >
      {items.map((item) => item.node)}
      {(column.shades ?? []).map((s) => (
        <div
          key={`s${s.from}`}
          data-slot="calendar-shade"
          style={{ top: top(s.from), height: span(s.from, s.to), ...HATCH }}
          className="absolute inset-x-0 z-1 flex items-start justify-center p-2"
        >
          <span className="inline-flex items-center gap-1 rounded-pill border border-border-strong bg-bg-surface px-2 py-0.5 text-center text-caption leading-heading text-text-default">
            <Icon name={s.icon ?? 'calendar'} />
            {s.label}
          </span>
        </div>
      ))}
      {column.offLabel !== undefined && (
        <div className="absolute inset-0 z-1 flex items-start justify-center pt-6">
          <span className="inline-flex items-center gap-1 rounded-pill border border-border-strong bg-bg-surface px-2 py-0.5 text-caption leading-heading text-text-default">
            <Icon name="calendar" />
            {column.offLabel}
          </span>
        </div>
      )}
    </div>
  );
}
