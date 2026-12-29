// ChartMark and ToothSign (slice B-01-04), from the dental chart's drawings the owner approved on
// 2026-12-28 (design/screens/dental-chart): one small mark for each kind of record, the same on the
// mouth, on a surface of the tooth card and in the legend. Each has a shape of its own, so none is
// told by its colour alone. They are pictures only: the word stands beside them, or is in the name
// of the control they lie on.
import type { ReactNode } from 'react';
import { useId } from 'react';
import { cn } from '../lib/cn.ts';

export type ChartMarkTone =
  | 'caries'
  | 'fill'
  | 'crown'
  | 'canal'
  | 'implant'
  | 'implantPlan'
  | 'extracted'
  | 'missing'
  | 'planned'
  | 'out';

const SCREW = 'M7 5h6M8 7.6l4-1M7.8 10.2l4.4-1M8.2 12.8l3.6-1M10 15.4V6';
const CROSS = 'm4 4 12 12M16 4 4 16';

const screw = (stroke: string) => (
  <>
    <circle cx="10" cy="10" r="9" className="fill-bg-surface" />
    <path d={SCREW} strokeWidth="1.8" className={stroke} />
  </>
);
const MARKS: Readonly<Record<ChartMarkTone, (stripes: string) => ReactNode>> = {
  // A cavity: a round spot with a darker middle.
  caries: () => (
    <>
      <circle
        cx="10"
        cy="10"
        r="5.2"
        strokeWidth="2"
        className="fill-clinical-finding stroke-bg-surface"
      />
      <circle cx="10" cy="10" r="1.8" className="fill-text-default" />
    </>
  ),
  fill: () => (
    <rect
      x="4.2"
      y="4.2"
      width="11.6"
      height="11.6"
      rx="4.2"
      strokeWidth="2"
      className="fill-clinical-existing stroke-bg-surface"
    />
  ),
  crown: () => (
    <path
      d="M4 15.5v-10l3 2.5 3-3.5 3 3.5 3-2.5v10Z"
      strokeWidth="1.8"
      className="fill-clinical-bg-crown stroke-clinical-existing"
    />
  ),
  canal: () => (
    <circle
      cx="10"
      cy="10"
      r="5"
      strokeWidth="3.5"
      className="fill-bg-surface stroke-clinical-existing"
    />
  ),
  implant: () => screw('stroke-clinical-existing'),
  implantPlan: () => (
    <>
      {screw('stroke-clinical-planned')}
      <circle
        cx="10"
        cy="10"
        r="9"
        strokeWidth="1.2"
        strokeDasharray="3 2.6"
        className="stroke-clinical-planned"
      />
    </>
  ),
  extracted: () => <path d={CROSS} strokeWidth="2.8" className="stroke-text-default" />,
  missing: () => (
    <circle
      cx="10"
      cy="10"
      r="7.6"
      strokeWidth="2"
      strokeDasharray="3.4 2.6"
      className="stroke-text-muted"
    />
  ),
  planned: (stripes) => (
    <>
      <pattern
        id={stripes}
        width="5"
        height="5"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="5" height="5" className="fill-bg-surface" />
        <rect width="3" height="5" className="fill-clinical-planned" />
      </pattern>
      <rect
        x="4.2"
        y="4.2"
        width="11.6"
        height="11.6"
        rx="4.2"
        strokeWidth="1"
        fill={`url(#${stripes})`}
        className="stroke-clinical-planned"
      />
    </>
  ),
  // The same cross as an extracted tooth's, open in the middle: it is still to be done.
  out: () => (
    <path
      d={CROSS}
      strokeWidth="2.8"
      strokeDasharray="6.4 4.2"
      className="stroke-clinical-planned"
    />
  ),
};

export interface ChartMarkProps {
  tone: ChartMarkTone;
  className?: string | undefined;
}

/** The mark of one kind of record. */
export function ChartMark({ tone, className }: ChartMarkProps) {
  const stripes = useId();
  return (
    <svg
      data-slot="chart-mark"
      data-tone={tone}
      viewBox="0 0 20 20"
      fill="none"
      strokeLinecap={tone === 'out' ? 'butt' : 'round'}
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('block size-5 shrink-0', className)}
    >
      {MARKS[tone](stripes)}
    </svg>
  );
}

/** One line drawing each, on a 16 by 16 sheet. */
const SIGN = {
  fracture: 'M9.5 2 5.5 7.5h4.5L6.5 14',
  root_remnant: 'M4 5h8M5 5l1.5 8M11 5l-1.5 8',
  periapical_lesion: 'M8 2v5M8 13.2a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Z',
  mobility: 'M2.5 8h11M5 5 2.5 8 5 11M11 5l2.5 3L11 11',
  impacted: 'M3 4h10M8 6.5v6M5.5 10 8 12.5l2.5-2.5',
  partly_erupted: 'M2.5 10.5h11M5 10.5V7a3 3 0 0 1 6 0v3.5',
  watch: 'M2 8s2.3-4 6-4 6 4 6 4-2.3 4-6 4-6-4-6-4ZM8 9.3a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6Z',
  steel_crown: 'M3.5 11.5v-7L6 7l2-3.5L10 7l2.5-2.5v7Z',
  veneer: 'M5 3c4 1.5 4 8.5 0 10M8.5 3c4 1.5 4 8.5 0 10',
  post_core: 'M8 3v10M5 3h6M6.5 6.5h3M6.5 9.5h3',
  pulpotomy: 'M4.5 4h7v3.5h-7ZM6 7.5v5M10 7.5v5',
  sealant: 'M3 6c2.5 0 2.5 4 5 4s2.5-4 5-4',
  fluoride_varnish: 'M8 2.5c2.5 3 4 4.8 4 6.8a4 4 0 0 1-8 0c0-2 1.5-3.8 4-6.8Z',
  space_maintainer: 'M3 12V5h10v7',
  note: 'M4 2.5h8v11H4ZM6 6h4M6 9h4',
} as const;
export type ToothSignName = keyof typeof SIGN;

export interface ToothSignProps {
  sign: ToothSignName;
  /** Still to be done: dashed, in the plan's colour. */
  planned?: boolean | undefined;
  /** `mark` beside a number and in the legend; `tile` in the item picker. */
  size?: 'mark' | 'tile' | undefined;
  className?: string | undefined;
}

/** The sign of a record that is not painted on the tooth itself. */
export function ToothSign({ sign, planned = false, size = 'mark', className }: ToothSignProps) {
  return (
    <svg
      data-slot="tooth-sign"
      data-sign={sign}
      data-planned={planned ? '' : undefined}
      viewBox="0 0 20 20"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn(
        'block shrink-0',
        planned ? 'stroke-clinical-planned' : 'stroke-text-default',
        size === 'tile' ? 'size-8' : 'size-5',
        className,
      )}
    >
      <rect
        x="0.6"
        y="0.6"
        width="18.8"
        height="18.8"
        rx="5.5"
        strokeWidth="1.2"
        {...(planned ? { strokeDasharray: '3 2.4' } : {})}
        className="fill-bg-surface"
      />
      <path d={SIGN[sign]} strokeWidth="1.6" transform="translate(2 2)" />
    </svg>
  );
}
