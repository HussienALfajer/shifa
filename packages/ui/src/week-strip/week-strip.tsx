// WeekStrip «الأسبوع في لمحة» (A-04-01, improvement 22), as the owner approved the sheet on
// 2026-11-30 ("Shifa Screens · Clinic web", page "Proposals", A04SheetWeekStrip): a doctor's
// week on one axis of the branch's hours (08–24 by default), seven lanes from Saturday. A shift by
// time in the brand colour, a shift by queue number dashed, the doctor's hours in another branch
// hatched (read only), a conflict in the danger colour. A legend (by time and by queue always, the other two when present) and the
// week's days and hours below. In Arabic the axis starts at the right.
//
// Read only: nothing inside takes focus. Each lane is an image with its whole day in words
// («الثلاثاء: بالوقت 09:00–13:00، فرع آخر 17:00–20:00»); the axis and legend are for the eye.
// A tick every 2 hours, every 4 when compact or narrower than 480 px.
import type { CSSProperties } from 'react';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';
import { SkeletonText } from '../skeleton/skeleton.tsx';
import { WEEK_WORDS } from './words.ts';

export type WeekStripKind = 'slot' | 'queue' | 'other' | 'conflict';

export interface WeekStripSegment {
  /** "HH:mm" in the branch's zone. */
  from: string;
  /** "HH:mm"; "24:00" for midnight. */
  to: string;
  kind: WeekStripKind;
}

export interface WeekStripProps {
  /** Seven days from Saturday, each with its segments. */
  days: readonly (readonly WeekStripSegment[])[];
  /** The title shown above and the group's name (default «الأسبوع في لمحة»). */
  label?: string | undefined;
  /** Hide the visible title (the group keeps its name). */
  hideTitle?: boolean | undefined;
  /** The axis, in whole hours (08–24 by default). */
  from?: number | undefined;
  to?: number | undefined;
  /** The other branch in the legend («فرع الجميلية (للعلم)»). */
  otherLabel?: string | undefined;
  /** Replaces the week's days and hours («لا ساعات بعد»); an empty string hides it. */
  summary?: string | undefined;
  loading?: boolean | undefined;
  className?: string | undefined;
}

const hours = (time: string) => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h + m / 60;
};

const KIND = {
  slot: 'border-brand-primary bg-brand-primary-soft',
  queue: 'border-dashed border-status-info-border bg-status-info-bg',
  other: 'border-border-strong',
  conflict: 'border-status-danger-border bg-status-danger-bg',
} as const satisfies Record<WeekStripKind, string>;

/** Another branch's hours: hatched, so they read as "not here" without colour. */
const HATCH: CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(135deg, var(--shifa-color-bg-surface) 0 var(--shifa-space-1), var(--shifa-color-status-neutral-bg) var(--shifa-space-1) var(--shifa-space-2))',
};

const SWATCH = 'inline-block h-3 w-4 rounded-mark border';
/** The day names, then the lanes. */
const COLUMNS: CSSProperties = { gridTemplateColumns: 'var(--shifa-width-20) minmax(0, 1fr)' };

export function WeekStrip({
  days,
  label,
  hideTitle = false,
  from = 8,
  to = 24,
  otherLabel,
  summary,
  loading = false,
  className,
}: WeekStripProps) {
  const words = WEEK_WORDS[useDirection()];
  const name = label ?? words.title;
  const span = Math.max(1, to - from);
  const pct = (h: number) => `${String(((h - from) / span) * 100)}%`;
  /** A segment drawn within the axis (an other branch's hours may start before it); its words keep its own times. */
  const drawn = (s: WeekStripSegment) => {
    const start = Math.max(from, hours(s.from));
    const end = Math.min(to, hours(s.to));
    return end > start ? { start, end } : undefined;
  };

  let minutes = 0;
  let working = 0;
  const present = new Set<WeekStripKind>();
  const lanes = words.days.map((day, i) => {
    const segs = [...(days[i] ?? [])].sort(
      (a, b) => Number(a.kind === 'conflict') - Number(b.kind === 'conflict'),
    );
    for (const s of segs) {
      present.add(s.kind);
      if (s.kind !== 'other') minutes += (hours(s.to) - hours(s.from)) * 60;
    }
    if (segs.some((s) => s.kind !== 'other')) working += 1;
    const said = segs.map((s) => `${words.kind[s.kind]} ${s.from}–${s.to}`).join(words.comma);
    return { day, segs, aria: `${day}: ${said === '' ? words.off : said}` };
  });

  const ticks: number[] = [];
  for (let h = from; h <= to; h += 2) ticks.push(h);
  const sum = summary ?? words.sum(working, Math.round(minutes / 60));

  return (
    <div
      role="group"
      aria-label={name}
      aria-busy={loading || undefined}
      className={cn('@container flex flex-col gap-2 font-ui text-text-default', className)}
    >
      {!hideTitle && <div className="text-data font-semibold leading-heading">{name}</div>}
      {loading ? (
        <>
          <span className="sr-only">{words.loading}</span>
          <SkeletonText lines={7} />
        </>
      ) : (
        <>
          <div
            style={COLUMNS}
            className="grid items-center gap-x-3 gap-y-1 text-caption leading-heading in-data-[density=compact]:gap-y-0.5"
          >
            <span />
            <div aria-hidden="true" className="relative h-4 text-text-muted">
              {ticks.map((h) => (
                <span
                  key={h}
                  data-slot="week-strip-tick"
                  style={{ insetInlineStart: pct(h) }}
                  className={cn(
                    'absolute top-0 tabular-nums',
                    // Centred on its hour; the first and last stay inside the axis.
                    h === to
                      ? '-translate-x-full rtl:translate-x-full'
                      : h !== from && '-translate-x-1/2 rtl:translate-x-1/2',
                    (h - from) % 4 !== 0 &&
                      'in-data-[density=compact]:hidden @max-week-strip-wide:hidden',
                  )}
                >
                  {String(h).padStart(2, '0')}
                </span>
              ))}
            </div>
            {lanes.map((lane) => (
              <div key={lane.day} className="contents">
                <span aria-hidden="true">{lane.day}</span>
                <div
                  role="img"
                  aria-label={lane.aria}
                  className="relative h-5 rounded-mark bg-bg-app in-data-[density=compact]:h-3"
                >
                  {lane.segs.map((s) => {
                    const at = drawn(s);
                    if (at === undefined) return null;
                    return (
                      <span
                        key={`${s.kind}${s.from}`}
                        style={{
                          insetInlineStart: pct(at.start),
                          width: `${String(((at.end - at.start) / span) * 100)}%`,
                          ...(s.kind === 'other' ? HATCH : {}),
                        }}
                        className={cn('absolute inset-y-0 rounded-mark border', KIND[s.kind])}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-4 text-caption leading-heading text-text-muted">
            <span className="inline-flex items-center gap-1">
              <i className={cn(SWATCH, KIND.slot)} />
              {words.legend.slot}
            </span>
            <span className="inline-flex items-center gap-1">
              <i className={cn(SWATCH, KIND.queue)} />
              {words.legend.queue}
            </span>
            {present.has('other') && (
              <span className="inline-flex items-center gap-1">
                <i className={cn(SWATCH, KIND.other)} style={HATCH} />
                {otherLabel ?? words.legend.other}
              </span>
            )}
            {present.has('conflict') && (
              <span className="inline-flex items-center gap-1">
                <i className={cn(SWATCH, KIND.conflict)} />
                {words.legend.conflict}
              </span>
            )}
            {sum !== '' && <span className="text-text-default">{sum}</span>}
          </div>
        </>
      )}
    </div>
  );
}
