// The Arabic line that tells a patient how to take a drug, composed from the dose's fields (spec A-08
// criteria 6, 39, 42; slice A-08-03): one pure function for the server, the screen and the paper, in
// the wording of the approved drawings. Also what a line still lacks before it is issued, and the
// quantity of what is counted. Numbers follow Arabic: one, two, 3 to 10, and from 11 on.

export type DoseUnitKey =
  | 'tablet'
  | 'capsule'
  | 'ml'
  | 'drop'
  | 'puff'
  | 'spray'
  | 'sachet'
  | 'suppository'
  | 'application'
  | 'injection'
  | 'mg'
  | 'iu';

/** A dose as a draft holds it: any field may still be null. */
export interface InstructionDose {
  /** A decimal, as text. */
  readonly amount: string | null;
  readonly unit: DoseUnitKey | null;
  readonly frequency: {
    readonly kind: 'perDay' | 'everyHours' | 'once';
    readonly value: number | null;
  } | null;
  readonly asNeeded: boolean;
  readonly timing: 'before' | 'with' | 'after' | 'bedtime' | 'none' | null;
  readonly duration: {
    readonly unit: 'day' | 'week' | 'month' | 'ongoing';
    readonly count: number | null;
  } | null;
}

interface Noun {
  readonly one: string;
  readonly two: string;
  /** 3 to 10. */
  readonly few: string;
  /** 11 and more. */
  readonly many: string;
  readonly masculine?: true;
}

const noun = (one: string, two: string, few: string, many: string, masculine?: true): Noun => ({
  one,
  two,
  few,
  many,
  ...(masculine ? { masculine } : {}),
});

/** What a dose counts; millilitres, milligrams and units are measured, a layer is spread. */
const COUNTED: Partial<Record<DoseUnitKey, Noun>> = {
  tablet: noun('حبة', 'حبتان', 'حبات', 'حبة'),
  capsule: noun('كبسولة', 'كبسولتان', 'كبسولات', 'كبسولة'),
  drop: noun('نقطة', 'نقطتان', 'نقط', 'نقطة'),
  puff: noun('بخة', 'بختان', 'بخات', 'بخة'),
  spray: noun('بخة', 'بختان', 'بخات', 'بخة'),
  sachet: noun('كيس', 'كيسان', 'أكياس', 'كيسًا', true),
  suppository: noun('تحميلة', 'تحميلتان', 'تحاميل', 'تحميلة'),
  injection: noun('حقنة', 'حقنتان', 'حقن', 'حقنة'),
};
const LOZENGE = noun('قرص', 'قرصان', 'أقراص', 'قرصًا', true);
const PATCH = noun('لصاقة', 'لصاقتان', 'لصاقات', 'لصاقة');
const LAYER = 'طبقة رقيقة';
const MEASURED: Partial<Record<DoseUnitKey, string>> = { ml: 'مل', mg: 'ملغ', iu: 'وحدة دولية' };

/** The form of `n` things: 101 and 102 count as one hundred of them. */
function plural(n: number, { few, many }: Pick<Noun, 'few' | 'many'>): string {
  const rest = n % 100;
  return Number.isInteger(n) && rest >= 3 && rest <= 10 ? few : many;
}

/** «حبة واحدة», «نصف حبة», «حبتان», «3 حبات», «5 مل», «طبقة رقيقة»; null while open. */
export function doseText(
  { amount, unit }: Pick<InstructionDose, 'amount' | 'unit'>,
  form?: string,
): string | null {
  if (unit === null) return null;
  // Applied too, but a patch is one thing stuck on, never a layer spread.
  const patch = unit === 'application' && form === 'patch';
  const n = amount === null ? null : Number(amount);
  if (unit === 'application' && !patch && (n === null || n === 1)) return LAYER;
  if (n === null) return null;
  const measured = MEASURED[unit];
  if (measured !== undefined) return `${String(n)} ${measured}`;
  if (unit === 'application' && !patch) return `${LAYER} × ${String(n)}`;
  const own = patch ? PATCH : unit === 'tablet' && form === 'lozenge' ? LOZENGE : null;
  const thing = own ?? COUNTED[unit];
  if (!thing) return null;
  const half = 'ونصف';
  switch (n) {
    case 0.25:
      return `ربع ${thing.one}`;
    case 0.5:
      return `نصف ${thing.one}`;
    case 1:
      return `${thing.one} ${thing.masculine ? 'واحد' : 'واحدة'}`;
    case 1.5:
      return `${thing.one} ${half}`;
    case 2:
      return thing.two;
    case 2.5:
      return `${thing.two} ${half}`;
    default:
      return `${String(n)} ${Number.isInteger(n) ? plural(n, thing) : thing.one}`;
  }
}

/** «مرتين يوميًا», «كل 8 ساعات», «عند اللزوم، حتى 3 مرات يوميًا»; null while open. */
export function frequencyText({
  frequency,
  asNeeded,
}: Pick<InstructionDose, 'frequency' | 'asNeeded'>): string | null {
  if (frequency === null) return null;
  const { kind, value } = frequency;
  const when = 'عند اللزوم';
  if (kind === 'once') return asNeeded ? `جرعة واحدة فقط ${when}` : 'جرعة واحدة فقط';
  if (value === null) return null;
  if (kind === 'everyHours') {
    const hours =
      value === 1
        ? 'ساعة'
        : value === 2
          ? 'ساعتين'
          : `${String(value)} ${plural(value, { few: 'ساعات', many: 'ساعة' })}`;
    return asNeeded ? `كل ${hours} ${when}` : `كل ${hours}`;
  }
  const times =
    value === 1
      ? asNeeded
        ? 'مرة واحدة'
        : 'مرة'
      : value === 2
        ? 'مرتين'
        : `${String(value)} ${plural(value, { few: 'مرات', many: 'مرة' })}`;
  return asNeeded ? `${when}، حتى ${times} يوميًا` : `${times} يوميًا`;
}

const TIMING = {
  before: 'قبل الطعام',
  with: 'مع الطعام',
  after: 'بعد الطعام',
  bedtime: 'عند النوم',
  none: null,
} as const;

const SPANS = {
  day: { one: 'يوم واحد', two: 'يومين', few: 'أيام', many: 'يومًا' },
  week: { one: 'أسبوع واحد', two: 'أسبوعين', few: 'أسابيع', many: 'أسبوعًا' },
  month: { one: 'شهر واحد', two: 'شهرين', few: 'أشهر', many: 'شهرًا' },
} as const;

/** «لمدة 5 أيام», «باستمرار حتى المراجعة»; null while open. */
export function durationText({ duration }: Pick<InstructionDose, 'duration'>): string | null {
  if (duration === null) return null;
  const { unit, count } = duration;
  if (unit === 'ongoing') return 'باستمرار حتى المراجعة';
  if (count === null) return null;
  const span = SPANS[unit];
  if (count === 1) return `لمدة ${span.one}`;
  if (count === 2) return `لمدة ${span.two}`;
  // «100 يوم»: a whole hundred takes the noun alone, without the accusative.
  const whole = count % 100 <= 2 ? { ...span, many: span.one.split(' ')[0] ?? '' } : span;
  return `لمدة ${String(count)} ${plural(count, whole)}`;
}

/** The whole line; what is still open is left out. A single dose has no duration. */
export function instructionOf(dose: InstructionDose, form?: string): string {
  const once = dose.frequency?.kind === 'once';
  return [
    doseText(dose, form),
    frequencyText(dose),
    dose.timing === null ? null : TIMING[dose.timing],
    once ? null : durationText(dose),
  ]
    .filter((part) => part !== null)
    .join(' · ');
}

export type MissingPart = 'amount' | 'frequency' | 'duration';

/** What a line needs before it is issued (criterion 39): dose, frequency and duration. */
export function missingParts(dose: InstructionDose, form?: string): MissingPart[] {
  const missing: MissingPart[] = [];
  // A layer needs no number; patches are counted.
  const layer = dose.unit === 'application' && form !== 'patch';
  if (dose.unit === null || (dose.amount === null && !layer)) {
    missing.push('amount');
  }
  if (dose.frequency === null) missing.push('frequency');
  if (dose.duration === null && dose.frequency?.kind !== 'once') missing.push('duration');
  return missing;
}

/** The units whose quantity is a number of pieces; the rest come in bottles and tubes. */
const PIECES: ReadonlySet<DoseUnitKey> = new Set([
  'tablet',
  'capsule',
  'sachet',
  'suppository',
  'injection',
]);
export const isCountable = (unit: DoseUnitKey | null): boolean => unit !== null && PIECES.has(unit);

const DAYS = { day: 1, week: 7, month: 30 } as const;

/** The most pieces a quantity says. */
export const QUANTITY_MAX = 9_999;

/**
 * The pieces the dose needs over its duration (criterion 42), rounded up; null when the unit is not
 * counted, the use goes on, or a field is open. A dose «عند اللزوم» counts as if always taken.
 */
export function quantityOf(dose: InstructionDose): number | null {
  const { amount, unit, frequency, duration } = dose;
  if (amount === null || frequency === null || !isCountable(unit)) return null;
  // In thousandths: a dose is an exact decimal of three places.
  const thousandths = Math.round(Number(amount) * 1000);
  if (frequency.kind === 'once') return capped(Math.ceil(thousandths / 1000));
  if (frequency.value === null || duration === null) return null;
  if (duration.unit === 'ongoing' || duration.count === null) return null;
  const days = duration.count * DAYS[duration.unit];
  const total =
    frequency.kind === 'perDay'
      ? (thousandths * frequency.value * days) / 1000
      : (thousandths * 24 * days) / (frequency.value * 1000);
  return capped(Math.ceil(total));
}

const capped = (pieces: number): number | null => (pieces > QUANTITY_MAX ? null : pieces);
