// Rounding to a currency's cash unit (BIL-04; spec A-06 criteria 2, 16): to the nearest unit, a
// tie resolved in the patient's favour. Money the patient receives (change, a refund) rounds a tie
// up; money the patient pays rounds a tie down. Cutting to a whole number of minor units (a stored
// equivalent) is half-even, so repeated cuts carry no bias.
import {
  type Decimal,
  dec,
  ROUND_CEIL,
  ROUND_FLOOR,
  ROUND_HALF_EVEN,
  toBigInt,
} from './decimal.ts';

/** Who receives the amount being rounded: decides a tie. */
export type RoundingSide = 'to_patient' | 'from_patient';

function assertUnit(unit: bigint): void {
  if (unit <= 0n) throw new RangeError('a cash unit must be positive');
}

/** `minor` (exact) rounded to the nearest multiple of `unit`, a tie in the patient's favour. */
export function roundToUnit(minor: Decimal, unit: bigint, side: RoundingSide): bigint {
  assertUnit(unit);
  const units = minor.dividedBy(unit.toString());
  const lower = toBigInt(units, ROUND_FLOOR);
  const fraction = units.minus(lower.toString());
  const half = dec('0.5');
  let pick: bigint;
  if (fraction.greaterThan(half)) pick = lower + 1n;
  else if (fraction.lessThan(half)) pick = lower;
  else pick = side === 'to_patient' ? lower + 1n : lower;
  return pick * unit;
}

/** The largest multiple of `unit` not above `minor`. */
export function floorToUnit(minor: Decimal, unit: bigint): bigint {
  assertUnit(unit);
  return toBigInt(minor.dividedBy(unit.toString()), ROUND_FLOOR) * unit;
}

/** The smallest multiple of `unit` not below `minor` («كاملًا»: what covers the amount). */
export function ceilToUnit(minor: Decimal, unit: bigint): bigint {
  assertUnit(unit);
  return toBigInt(minor.dividedBy(unit.toString()), ROUND_CEIL) * unit;
}

/** An exact amount cut to whole minor units, half-even (stored equivalents). */
export function toMinor(minor: Decimal): bigint {
  return toBigInt(minor, ROUND_HALF_EVEN);
}

/** An exact amount raised to whole minor units (what is still owed, so paying it covers it). */
export function ceilMinor(minor: Decimal): bigint {
  return toBigInt(minor, ROUND_CEIL);
}
