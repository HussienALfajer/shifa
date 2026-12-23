// «الإعدادات السريرية»'s draft (slice A-07-15; spec A-07 criteria 9, 21, 56), pure: what the owner
// changed against what was read, why a cell keeps the page from saving, the save body with only what
// changed, the sample tile's value and what a new platform version changes here. Values stay decimal
// text (OD-214); the server checks them again.
import { PUBLISHED_VITAL_RANGES } from '@shifa/clinical-templates/vital-ranges';
import {
  markOf,
  tenths,
  VITAL_BANDS,
  VITAL_RULES,
  type VitalBand,
  type VitalMark,
} from '@shifa/clinical-templates/vitals';
import { CLINICAL_SETTING_RULES } from '@shifa/contracts';
import { acceptedDecimal } from '@shifa/ui';
import type { ClinicalRange, ClinicalSettings, RangedVital, UpdateSettings } from './data.ts';

export const cellKey = (vital: RangedVital, band: VitalBand) => `${vital}:${band}`;

export interface CellDraft {
  low: string;
  high: string;
  /** «استعد الافتراضي»: the platform's range again once saved. */
  restored: boolean;
}

export interface SetupDraft {
  /** Only the cells the owner touched, by `vital:band`. */
  cells: Readonly<Record<string, CellDraft>>;
  /** The hours as typed; undefined until touched. */
  hours: string | undefined;
}

export const EMPTY_DRAFT: SetupDraft = { cells: {}, hours: undefined };

export const HOURS_RULES = {
  scale: 0,
  min: String(CLINICAL_SETTING_RULES.unsignedHoursMin),
  max: String(CLINICAL_SETTING_RULES.unsignedHoursMax),
} as const;

/** `one`: a bound is missing; `refused`: the field itself says why. */
export type CellProblem = 'crossed' | 'one' | 'refused';

export interface CellState {
  low: string;
  high: string;
  changed: boolean;
  restored: boolean;
  problem: CellProblem | null;
  /** The range typed, once both bounds are numbers in order («64.» is `64`). */
  bounds: { low: string; high: string } | null;
}

/** The platform's own range of a published version; null: none for this age, or not known here. */
export function platformRange(version: string, vital: RangedVital, band: VitalBand) {
  const set = PUBLISHED_VITAL_RANGES.find((v) => v.version === version);
  return set?.ranges[band][vital] ?? null;
}

const same = (a: string, b: string | null) => b !== null && tenths(a) === tenths(b);

export function cellOf(range: ClinicalRange, draft: SetupDraft): CellState {
  const cell = draft.cells[cellKey(range.vital, range.band)];
  const { low, high } = cell ?? { low: range.low ?? '', high: range.high ?? '' };
  const state = { low, high, changed: false, restored: false, problem: null, bounds: null };
  if (cell === undefined) return state;
  if (cell.restored) return { ...state, changed: true, restored: true };
  if (low === '' && high === '' && range.low === null) return state;
  if (low === '' || high === '') return { ...state, changed: true, problem: 'one' };
  const rules = VITAL_RULES[range.vital];
  const from = acceptedDecimal(low, rules);
  const to = acceptedDecimal(high, rules);
  if (from === null || to === null) return { ...state, changed: true, problem: 'refused' };
  if ((tenths(from) ?? 0n) > (tenths(to) ?? 0n))
    return { ...state, changed: true, problem: 'crossed' };
  return {
    ...state,
    changed: !same(from, range.low) || !same(to, range.high),
    bounds: { low: from, high: to },
  };
}

export interface SetupChanges {
  /** Null while something is refused or nothing changed. */
  body: Omit<UpdateSettings, 'expectVersion' | 'clinicId'> | null;
  count: number;
  /** What keeps it from being saved, in the page's order: cells by key, then `HOURS_KEY`. */
  errors: string[];
}

export const HOURS_KEY = 'hours';

export function changesOf(read: ClinicalSettings, draft: SetupDraft): SetupChanges {
  const ranges: NonNullable<UpdateSettings['ranges']> = [];
  const errors: string[] = [];
  for (const range of read.ranges) {
    const { vital, band } = range;
    const cell = cellOf(range, draft);
    if (cell.problem !== null) errors.push(cellKey(vital, band));
    else if (cell.changed) {
      const rules = VITAL_RULES[vital];
      ranges.push({
        vital,
        band,
        low: cell.restored ? null : acceptedDecimal(cell.low, rules),
        high: cell.restored ? null : acceptedDecimal(cell.high, rules),
      });
    }
  }
  const typed = draft.hours ?? String(read.unsignedAfterHours);
  const hours = acceptedDecimal(typed, HOURS_RULES);
  const refused = hours === null || hours === '';
  if (refused) errors.push(HOURS_KEY);
  const moved = !refused && Number(hours) !== read.unsignedAfterHours;
  const count = ranges.length + (moved ? 1 : 0);
  const body = {
    ...(ranges.length > 0 ? { ranges } : {}),
    ...(moved ? { unsignedAfterHours: Number(hours) } : {}),
  };
  return { body: errors.length === 0 && count > 0 ? body : null, count, errors };
}

/** What «استعد الافتراضي» brings back: nothing while the platform hides its ranges. */
export const restoredRange = (
  { platform }: ClinicalSettings,
  vital: RangedVital,
  band: VitalBand,
) => (platform.hidden ? null : platformRange(platform.version, vital, band));

const textOf = (value: bigint, scale: number) =>
  scale === 0 ? String(value / 10n) : `${String(value / 10n)}.${String(value % 10n)}`;

export interface Sample {
  vital: RangedVital;
  value: string;
  mark: VitalMark;
}

/** A value just outside the range as edited, marked as a doctor would see it (improvement 21). */
export function sampleOf(vital: RangedVital, range: { low: string; high: string }): Sample {
  const { scale, max } = VITAL_RULES[vital];
  const step = scale === 0 ? 10n : 5n;
  const above = (tenths(range.high) ?? 0n) + step;
  const below = (tenths(range.low) ?? 0n) - step;
  const value = textOf(above <= (tenths(max) ?? 0n) ? above : below, scale);
  return { vital, value, mark: markOf(value, range) };
}

export interface VersionChange {
  key: string;
  before: { low: string; high: string } | null;
  after: { low: string; high: string } | null;
}

/**
 * What the waiting version changes in this clinic: its own ranges stay, so they are not listed.
 * Null when this page's code is older than that version.
 */
export function versionChanges(read: ClinicalSettings): VersionChange[] | null {
  const next = read.platform.newVersion;
  if (next === null || !PUBLISHED_VITAL_RANGES.some((v) => v.version === next)) return null;
  return read.ranges.flatMap(({ vital, band, low, high, source }) => {
    if (source === 'clinic' || source === 'not_classified') return [];
    const before = low === null || high === null ? null : { low, high };
    const after = platformRange(next, vital, band);
    const equal =
      before === null || after === null
        ? before === after
        : same(before.low, after.low) && same(before.high, after.high);
    return equal ? [] : [{ key: cellKey(vital, band), before, after }];
  });
}

export const BANDS = VITAL_BANDS;
