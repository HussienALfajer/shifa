// One field of the vitals dialog (slice A-07-12; `A07Vitals`): the number, «مرتفع» or «منخفض» in
// words with the range, «هل تقصد 37.9؟» for a forgotten decimal point, and the previous value with
// the line of the last ones.
import { VITAL_RULES, type Vital } from '@shifa/clinical-templates/vitals';
import { Badge, Button, DecimalField, Sparkline } from '@shifa/ui';
import { type ClinicalText, useClinicalText } from '../text.ts';
import {
  offOf,
  pastLimit,
  plain,
  type Range,
  slipOf,
  UNIT,
  VITAL_WORD,
  type VitalsSet,
  valueOf,
} from './model.ts';

/** Why the text is refused, once more typing cannot mend it; the field says the rest itself. */
export function limitError(text: ClinicalText, vital: Vital, typed: string): string | undefined {
  if (!pastLimit(vital, typed)) return undefined;
  const { min, max } = VITAL_RULES[vital];
  return text('vitalImplausible', {
    name: text(VITAL_WORD[vital]),
    low: plain(min),
    high: plain(max),
  });
}

/** «مرتفع ↑», as the visit's tiles write it. */
export function OffBadge({ off, children }: { off: 'high' | 'low'; children: string }) {
  return (
    <Badge tone="warning">
      {children}
      <span aria-hidden="true">{off === 'high' ? ' ↑' : ' ↓'}</span>
    </Badge>
  );
}

/** What of a set is out of its range, in words: «الحرارة مرتفع ↑». */
export function OffMarks({ marks }: { marks: VitalsSet['marks'] }) {
  const text = useClinicalText();
  return (Object.keys(marks) as (keyof typeof marks)[]).map((vital) => {
    const mark = marks[vital];
    if (mark !== 'high' && mark !== 'low') return null;
    return (
      <OffBadge key={vital} off={mark}>
        {`${text(vital === 'bmi' ? 'vitalBmi' : VITAL_WORD[vital])} ${text(
          mark === 'high' ? 'vitalHigh' : 'vitalLow',
        )}`}
      </OffBadge>
    );
  });
}

/** «مرتفع ↑ · المجال 60–100»; nothing for a value inside its range or without one. */
export function RangeMark({
  value,
  range,
  name,
}: {
  value: string | null;
  range: Range | null;
  /** Said before the word when two values share a line («الانقباضي»). */
  name?: string;
}) {
  const text = useClinicalText();
  const off = offOf(value, range);
  if (off === null || range === null) return null;
  const word = text(off === 'high' ? 'vitalHigh' : 'vitalLow');
  return (
    <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
      <OffBadge off={off}>{name === undefined ? word : `${name} ${word}`}</OffBadge>
      <span>{text('vitalRange', { low: plain(range.low), high: plain(range.high) })}</span>
    </span>
  );
}

/** The previous values, oldest first; `last` as it reads («126/80») with its day. */
export interface Trend {
  values: string[];
  last: string;
  date: string;
}

export function TrendLine({ trend }: { trend: Trend | null }) {
  const text = useClinicalText();
  if (trend === null) return null;
  return (
    <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
      <Sparkline values={trend.values} />
      <span>{text('vitalPrevious', { value: trend.last, date: trend.date })}</span>
    </span>
  );
}

export function VitalField({
  vital,
  label,
  typed,
  range,
  trend,
  disabled,
  onChange,
}: {
  vital: Vital;
  label: string;
  typed: string;
  range: Range | null;
  trend: Trend | null;
  disabled: boolean;
  onChange: (text: string) => void;
}) {
  const text = useClinicalText();
  const { scale, min, max } = VITAL_RULES[vital];
  const meant = slipOf(vital, typed);
  const error = limitError(text, vital, typed);
  return (
    <div data-testid={`vital-${vital}`} className="flex min-w-0 flex-col gap-2">
      <DecimalField
        label={label}
        value={typed}
        scale={scale}
        min={min}
        max={max}
        unit={UNIT[vital]}
        disabled={disabled}
        onValueChange={onChange}
        {...(error === undefined ? {} : { error })}
      />
      {meant !== null && (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          disabled={disabled}
          onClick={() => {
            onChange(meant);
          }}
        >
          {text('vitalSlipFix', { value: meant })}
        </Button>
      )}
      <RangeMark value={valueOf(vital, typed)} range={range} />
      <TrendLine trend={trend} />
    </div>
  );
}
