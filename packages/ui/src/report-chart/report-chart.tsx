// Report chart (A-12-05), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A12SheetComponents). One hue: of two series the first is outlined and the
// last filled, so it reads in black and white and by colour-blind eyes. `bars` compares groups,
// each with its figures written beside it; `time` puts days or months from left to right in both
// directions, reads the one under the pointer or the keyboard above the plot, and opens its rows.
// Amounts only set lengths; every written figure comes from the screen, ready to read.
// No charting library.
import { type KeyboardEvent, useRef, useState } from 'react';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';

export interface ReportChartValue {
  /** The bar's length only; below zero it is drawn as nothing. */
  amount: number;
  /** The figure as it is read: «3,060.67 دولار». */
  text: string;
  /** Whether it has rows to open. */
  rows?: boolean | undefined;
}

export interface ReportChartItem {
  key: string;
  /** The group, or the day as it is read: «16/11». */
  label: string;
  /** One per series, in their order. */
  values: readonly ReportChartValue[];
}

export interface ReportChartProps {
  /** What the chart shows: «الإيراد والتحصيل حسب الطبيب». */
  'aria-label': string;
  kind: 'bars' | 'time';
  /** One or two names: the first of two is outlined, the last is filled. */
  series: readonly string[];
  items: readonly ReportChartItem[];
  /** time: the longest bar's figure, written at the top line. */
  topLabel?: string | undefined;
  /** time: the line above the plot until a column is read. */
  hint?: string | undefined;
  /** Opens the rows of one value. */
  onOpen?: ((key: string, series: number) => void) | undefined;
  className?: string | undefined;
}

const FOCUS =
  'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus';
const CAPTION = 'text-caption leading-body text-text-muted tabular-nums';
const FILLED = 'bg-brand-primary';
const OUTLINED = 'border-2 border-brand-primary bg-bg-surface';

const length = (amount: number, top: number) =>
  `${String(top <= 0 ? 0 : (Math.max(amount, 0) / top) * 100)}%`;

const outlined = (at: number, count: number) => count > 1 && at === 0;

export function ReportChart({ className, ...props }: ReportChartProps) {
  const { series, items } = props;
  const top = Math.max(0, ...items.flatMap((item) => item.values.map((v) => v.amount)));
  return (
    <div
      role="group"
      aria-label={props['aria-label']}
      data-slot="report-chart"
      className={cn('flex min-w-0 flex-col gap-3 font-ui text-text-default', className)}
    >
      {series.length > 1 && (
        <div className={cn('flex flex-wrap gap-4', CAPTION)}>
          {series.map((name, at) => (
            <span key={name} className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className={cn(
                  'inline-block size-3 rounded-mark',
                  outlined(at, series.length) ? OUTLINED : FILLED,
                )}
              />
              {name}
            </span>
          ))}
        </div>
      )}
      {props.kind === 'bars' ? <Bars {...props} top={top} /> : <Time {...props} top={top} />}
    </div>
  );
}

function Bars({ series, items, onOpen, top }: ReportChartProps & { top: number }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-4 p-0 text-data leading-body max-md:gap-3">
      {items.map((item) => (
        <li
          key={item.key}
          data-slot="report-bars"
          className="flex min-w-0 items-center gap-4 max-md:flex-col max-md:items-stretch max-md:gap-1"
        >
          <span className="w-(--shifa-width-37-5) shrink-0 font-medium wrap-break-word max-md:w-full">
            {item.label}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            {item.values.map((value, at) => {
              const name = series[at] ?? '';
              const inside = (
                <>
                  <span className="flex min-w-0 flex-1">
                    <span
                      data-slot="report-fill"
                      className={cn(
                        'block h-4 min-w-0.5 rounded-se-mark rounded-ee-mark',
                        outlined(at, series.length) ? OUTLINED : FILLED,
                      )}
                      style={{ width: length(value.amount, top) }}
                    />
                  </span>
                  <span className="w-(--shifa-width-37-5) shrink-0 whitespace-nowrap tabular-nums">
                    {value.text}
                  </span>
                </>
              );
              const row =
                'flex min-h-6 w-full min-w-0 items-center gap-2 text-start max-lg:min-h-7';
              return value.rows === true && onOpen !== undefined ? (
                <button
                  key={name}
                  type="button"
                  aria-label={`${item.label}، ${name}: ${value.text}`}
                  onClick={() => {
                    onOpen(item.key, at);
                  }}
                  className={cn(
                    row,
                    'cursor-pointer rounded-mark hover:bg-selection-subtle',
                    FOCUS,
                  )}
                >
                  {inside}
                </button>
              ) : (
                <span key={name} className={row}>
                  <span className="sr-only">{`${name}: `}</span>
                  {inside}
                </span>
              );
            })}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The last series with rows: of two, the filled one first. */
const opens = (item: ReportChartItem) => item.values.findLastIndex((value) => value.rows === true);

function Time({ series, items, topLabel, hint, onOpen, top }: ReportChartProps & { top: number }) {
  const dir = useDirection();
  const last = items.length - 1;
  // The Tab stop: the newest until another is reached. `read`: the one under pointer or focus.
  const [stop, setStop] = useState<number | null>(null);
  const [read, setRead] = useState<number | null>(null);
  const columns = useRef<(HTMLButtonElement | null)[]>([]);
  const at = Math.min(stop ?? last, last);

  const lineOf = (item: ReportChartItem) =>
    `${item.label}: ${item.values.map((v, i) => `${series[i] ?? ''} ${v.text}`).join(' · ')}`;

  const move = (event: KeyboardEvent) => {
    const next = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    columns.current[Math.min(Math.max(next, 0), last)]?.focus();
  };

  const shown = read === null ? undefined : items[read];
  return (
    <>
      <p data-slot="report-read" className="m-0 min-h-6 text-data leading-body tabular-nums">
        {shown === undefined ? hint : lineOf(shown)}
      </p>
      <div>
        <div
          dir="ltr"
          data-slot="report-plot"
          className="relative flex h-(--shifa-width-37-5) items-end gap-0.5 border-b border-border-strong"
          onKeyDown={move}
          onPointerLeave={() => {
            setRead(null);
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-1/2 border-t border-border-default"
          />
          {items.map((item, i) => (
            <button
              key={item.key}
              ref={(node) => {
                columns.current[i] = node;
              }}
              type="button"
              aria-label={lineOf(item)}
              tabIndex={i === at ? 0 : -1}
              onFocus={() => {
                setStop(i);
                setRead(i);
              }}
              onBlur={() => {
                setRead(null);
              }}
              onPointerEnter={() => {
                setRead(i);
              }}
              onClick={() => {
                const series = opens(item);
                if (series >= 0) onOpen?.(item.key, series);
              }}
              className={cn(
                'relative flex h-full min-w-0 flex-1 items-end justify-center rounded-mark hover:bg-selection-subtle focus-visible:bg-selection-subtle',
                opens(item) >= 0 && onOpen !== undefined ? 'cursor-pointer' : 'cursor-default',
                FOCUS,
              )}
            >
              {item.values.map((value, n) => (
                <span
                  key={series[n]}
                  data-slot="report-fill"
                  className={cn(
                    'block min-h-0.5 max-w-4 min-w-0 flex-1 rounded-ss-mark rounded-se-mark',
                    outlined(n, series.length) ? cn(OUTLINED, 'border-b-0 max-md:border') : FILLED,
                  )}
                  style={{ height: length(value.amount, top) }}
                />
              ))}
            </button>
          ))}
          {topLabel !== undefined && (
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute top-0 start-0 bg-bg-surface px-1',
                CAPTION,
              )}
            >
              <span dir={dir}>{topLabel}</span>
            </span>
          )}
        </div>
        <Axis items={items} />
      </div>
    </>
  );
}

/** The first, the last and about five between, each under its column. */
function Axis({ items }: { items: readonly ReportChartItem[] }) {
  const count = items.length;
  const step = count > 6 ? Math.ceil(count / 5) : 1;
  const marks = items
    .map((item, i) => ({ i, key: item.key, text: item.label }))
    .filter(
      ({ i }) => i === count - 1 || (i % step === 0 && (count <= 6 || count - 1 - i >= step)),
    );
  return (
    <div dir="ltr" aria-hidden="true" className={cn('relative h-6', CAPTION)}>
      {marks.map(({ i, key, text }) => (
        <span
          key={key}
          className={cn(
            'absolute top-0 whitespace-nowrap',
            count > 1 && i === count - 1
              ? '-translate-x-full'
              : i === 0
                ? 'translate-x-0'
                : '-translate-x-1/2',
          )}
          style={{
            insetInlineStart:
              count > 1 && i === count - 1
                ? '100%'
                : i === 0
                  ? 0
                  : `${String(((i + 0.5) / count) * 100)}%`,
          }}
        >
          {text}
        </span>
      ))}
    </div>
  );
}
