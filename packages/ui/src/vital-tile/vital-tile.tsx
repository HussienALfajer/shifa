// VitalTile (slice A-07-10), as the owner approved the sheet on 2026-12-16 ("Shifa Screens · Clinic
// web", page "Proposals", A07SheetAlertChip): one vital sign of a visit. The value left to right
// with its unit; out of the usual range an amber border and a badge with the word and an arrow,
// never the colour alone; «—» when not measured; the last values as a small line whose numbers a
// screen reader hears. Values are decimal text, shown as the server sent them (OD-214).
import { useId } from 'react';
import { Badge } from '../badge/badge.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';

export type VitalMark = 'normal' | 'high' | 'low' | 'unclassified' | 'not_measured';

const WORDS: Record<
  Direction,
  {
    high: string;
    low: string;
    unclassified: string;
    notMeasured: string;
    usual: string;
    last: (values: readonly string[]) => string;
  }
> = {
  rtl: {
    high: 'مرتفع',
    low: 'منخفض',
    unclassified: 'بلا مجال معتمد',
    notMeasured: 'لم تُقَس',
    usual: 'المعتاد',
    last: (values) =>
      `${values.length === 2 ? 'آخر قيمتين' : `آخر ${String(values.length)} قيم`}: ${values.join('، ')}`,
  },
  ltr: {
    high: 'High',
    low: 'Low',
    unclassified: 'No agreed range',
    notMeasured: 'Not measured',
    usual: 'Usual',
    last: (values) => `Last ${String(values.length)} values: ${values.join(', ')}`,
  },
};

/** The most values the line shows. */
const POINTS = 5;

export interface SparklineProps {
  /** Decimal texts, oldest first; the last five are drawn, and nothing with fewer than two. */
  values: readonly string[];
  /** What a screen reader hears; the values by default («آخر 5 قيم: 76، 80…»). */
  'aria-label'?: string | undefined;
  className?: string | undefined;
}

/** The last values of a vital sign as a line, the newest marked. Time runs left to right. */
export function Sparkline({ values, 'aria-label': label, className }: SparklineProps) {
  const words = WORDS[useDirection()];
  const shown = values.slice(-POINTS);
  // Only the drawing goes through a number; of a pair («130/85») the first is drawn.
  const heights = shown.map((value) => Number.parseFloat(value));
  if (shown.length < 2 || heights.some((height) => !Number.isFinite(height))) return null;
  const low = Math.min(...heights);
  const high = Math.max(...heights);
  // A change under a twentieth of the value stays a gentle slope: 36.8 to 37.0 is no climb.
  const span = Math.max(high - low, Math.abs(high) / 20) || 1;
  const points = heights.map((height, index) => ({
    x: 2 + (index * 60) / (heights.length - 1),
    y: 9 - ((height - (low + high) / 2) / span) * 14,
  }));
  const last = points.at(-1);
  return (
    <svg
      data-slot="sparkline"
      viewBox="0 0 64 18"
      role="img"
      aria-label={label ?? words.last(shown)}
      className={cn('h-5 w-16 shrink-0', className)}
    >
      <polyline
        points={points.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
        fill="none"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-text-muted"
      />
      {last !== undefined && (
        <circle cx={last.x} cy={last.y} r="2" className="fill-brand-primary" />
      )}
    </svg>
  );
}

export interface VitalTileProps {
  /** The vital sign («ضغط الدم»). */
  label: string;
  /** Decimal text («37.9») or a pair («130/85»); null when not measured. */
  value: string | null;
  unit?: string | undefined;
  /** Against the range of the patient's age; `unclassified` when none is agreed. */
  mark: VitalMark;
  /** The usual range («36.1–37.2»). */
  range?: string | undefined;
  /** The last values, oldest first. */
  trend?: readonly string[] | undefined;
  /** What the line covers («آخر 5 زيارات», «أول قياس»). */
  meta?: string | undefined;
  className?: string | undefined;
}

export function VitalTile({
  label,
  value,
  unit,
  mark,
  range,
  trend = [],
  meta,
  className,
}: VitalTileProps) {
  const words = WORDS[useDirection()];
  const labelId = useId();
  const missing = value === null || mark === 'not_measured';
  const out = !missing && (mark === 'high' || mark === 'low');
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className={cn(
        'flex min-w-0 flex-col gap-1 rounded-input border border-border-default bg-bg-surface px-3 py-2 font-ui text-text-default',
        out && 'border-status-warning-border',
        className,
      )}
    >
      <span id={labelId} className="text-caption leading-heading text-text-muted">
        {label}
      </span>
      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {missing ? (
          <span className="text-heading-sm font-bold leading-heading text-text-muted">
            <span aria-hidden="true">—</span>
            <span className="sr-only">{words.notMeasured}</span>
          </span>
        ) : (
          <bdi dir="ltr" className="inline-flex items-baseline gap-1">
            <span className="text-heading-sm font-bold leading-heading tabular-nums">{value}</span>
            {unit !== undefined && (
              <span className="text-caption leading-heading text-text-muted">{unit}</span>
            )}
          </bdi>
        )}
        {out && (
          <Badge tone="warning">
            {words[mark]}
            <span aria-hidden="true">{mark === 'high' ? ' ↑' : ' ↓'}</span>
          </Badge>
        )}
        {!missing && mark === 'unclassified' && <Badge>{words.unclassified}</Badge>}
      </span>
      {range !== undefined && (
        <span className="text-caption leading-heading text-text-muted">
          {words.usual} <bdi dir="ltr">{range}</bdi>
        </span>
      )}
      {(trend.length > 1 || meta !== undefined) && (
        <span className="flex flex-wrap items-center gap-2 text-caption leading-heading text-text-muted">
          <Sparkline values={trend} />
          {meta}
        </span>
      )}
    </div>
  );
}
