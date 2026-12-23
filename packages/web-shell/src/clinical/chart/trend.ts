// «اتجاه العلامات» (slice A-07-13; `A07Chart`; spec A-07 criterion 47, improvement 14), pure: which
// vitals have a trend to choose from, and where each reading and each limit stands on the drawing.
// Values stay decimal text; only the drawing goes through a number. Time runs left to right.
import type { ClinicalKey } from '@shifa/i18n';
import { DEFAULT_ZONE } from '../../appointments/book/use-booking.ts';
import { dayIn, dayMonth } from '../../appointments/time.ts';
import type { VitalTrend } from './data.ts';

export type TrendChoice = Exclude<VitalTrend['vital'], 'systolic' | 'diastolic'> | 'pressure';

/** In the order the switcher offers them. */
const CHOICES: readonly TrendChoice[] = [
  'pressure',
  'temperature',
  'pulse',
  'weight',
  'spo2',
  'height',
  'bmi',
];

export const CHOICE_WORD: Readonly<Record<TrendChoice, ClinicalKey>> = {
  pressure: 'vitalPressure',
  temperature: 'vitalTemperature',
  pulse: 'vitalPulse',
  weight: 'vitalWeight',
  spo2: 'vitalSpo2',
  height: 'vitalHeight',
  bmi: 'vitalBmi',
};

export const CHOICE_UNIT: Readonly<Record<TrendChoice, string>> = {
  pressure: 'mmHg',
  temperature: '°C',
  pulse: '/min',
  weight: 'kg',
  spo2: '%',
  height: 'cm',
  bmi: 'kg/m²',
};

const VITALS_OF = (choice: TrendChoice): readonly VitalTrend['vital'][] =>
  choice === 'pressure' ? ['systolic', 'diastolic'] : [choice];

/** The lines of a choice: two for the pressure, one for the rest; none never taken. */
export const linesOf = (trends: readonly VitalTrend[], choice: TrendChoice): VitalTrend[] =>
  VITALS_OF(choice).flatMap(
    (vital) => trends.find((t) => t.vital === vital && t.points.length > 0) ?? [],
  );

/** The vitals ever taken. */
export const choicesOf = (trends: readonly VitalTrend[]): TrendChoice[] =>
  CHOICES.filter((choice) => linesOf(trends, choice).length > 0);

export interface Reading {
  takenAt: string;
  /** «130/85», «130/—», «37.9». */
  value: string;
  off: boolean;
}

const isOff = (mark: string | null) => mark === 'high' || mark === 'low';

/** Each moment's reading as one text, oldest first. */
export function readingsOf(lines: readonly VitalTrend[]): Reading[] {
  const moments = [...new Set(lines.flatMap((l) => l.points.map((p) => p.takenAt)))].sort();
  return moments.map((takenAt) => {
    const at = lines.map((l) => l.points.find((p) => p.takenAt === takenAt));
    return {
      takenAt,
      value: at.map((p) => p?.value ?? '—').join('/'),
      off: at.some((p) => isOff(p?.mark ?? null)),
    };
  });
}

/** About the width of the narrow column, so its text keeps the caption's size there. */
export const BOX = { width: 264, height: 104 } as const;
const PAD = { start: 20, end: 20, top: 8, bottom: 26 } as const;

export interface Dot {
  key: string;
  x: number;
  y: number;
  off: boolean;
  title: string;
}

export interface Plot {
  lines: { vital: VitalTrend['vital']; dots: Dot[] }[];
  /** The limits of the patient's range now. */
  limits: { key: string; y: number }[];
  labels: { key: string; x: number; words: string }[];
}

/** «16/12», or «12/26» once the readings span more than eleven months. */
function labelsOf(moments: readonly string[]): string[] {
  const days = moments.map((at) => dayIn(at, DEFAULT_ZONE));
  const [first = '', last = ''] = [days[0], days.at(-1)];
  const months = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
  const long = months(last) - months(first) > 11;
  return days.map((day) => (long ? `${day.slice(5, 7)}/${day.slice(2, 4)}` : dayMonth(day)));
}

/** Which limits of a line are drawn: of the pressure, the highest normal only. */
const limitsOf = (line: VitalTrend): { key: string; value: string }[] => [
  ...(line.high === null ? [] : [{ key: `${line.vital}-high`, value: line.high }]),
  ...(line.low === null || line.vital === 'systolic' || line.vital === 'diastolic'
    ? []
    : [{ key: `${line.vital}-low`, value: line.low }]),
];

/** Null with fewer than two readings: a point is no trend. */
export function plotOf(lines: readonly VitalTrend[]): Plot | null {
  const moments = readingsOf(lines).map((r) => r.takenAt);
  if (moments.length < 2) return null;
  const limits = lines.flatMap(limitsOf);
  const numbers = [
    ...lines.flatMap((l) => l.points.map((p) => p.value)),
    ...limits.map((l) => l.value),
  ].map(Number.parseFloat);
  const [low, high] = [Math.min(...numbers), Math.max(...numbers)];
  // A change under a tenth of the value stays a gentle slope.
  const span = Math.max(high - low, Math.abs(high) / 10, 1);
  const middle = (low + high) / 2;
  const room = BOX.height - PAD.top - PAD.bottom;
  const y = (value: string) =>
    PAD.top + room / 2 - ((Number.parseFloat(value) - middle) / span) * room;
  const step = (BOX.width - PAD.start - PAD.end) / (moments.length - 1);
  const x = (takenAt: string) => PAD.start + moments.indexOf(takenAt) * step;
  const words = labelsOf(moments);
  // Every second label from the newest back once they would touch.
  const every = moments.length > 6 ? 2 : 1;
  return {
    lines: lines.map(({ vital, points }) => ({
      vital,
      dots: points.map((p) => ({
        key: `${vital}-${p.takenAt}`,
        x: x(p.takenAt),
        y: y(p.value),
        off: isOff(p.mark),
        title: `${p.value} · ${words[moments.indexOf(p.takenAt)] ?? ''}`,
      })),
    })),
    limits: limits.map(({ key, value }) => ({ key, y: y(value) })),
    labels: moments.flatMap((takenAt, i) =>
      (moments.length - 1 - i) % every === 0
        ? [{ key: takenAt, x: x(takenAt), words: words[i] ?? '' }]
        : [],
    ),
  };
}
