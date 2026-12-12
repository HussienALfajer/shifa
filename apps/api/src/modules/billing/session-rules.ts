// The pure rules of cash sessions (spec A-06 criteria 23, 24, 46, 49; slice A-06-05), exact in
// bigint minor units:
// * the expected balance of a currency is its float plus its cash movements; non-cash lines
//   (transfers, wallets) stay outside the drawer (gaps 18, 32);
// * the threshold is the clinic's units times the currency's cash unit; a difference is over it
//   only when its absolute value is above it (criterion 24: exactly at it is not);
// * a count by notes is the sum of note × quantity, each note one the currency has, once;
// * a session is past its day once the branch's date in its zone is later than the date it opened
//   (gap 41). Exported for A-06-06 (`session_past_day`, `drawerShort[]`).
import { type Currency, majorToMinor, NOTES } from '@shifa/money';
import { todayIn } from '../scheduling/index.ts';

/** A note the currency does not have (or the same note twice): 400 `note_value`. */
export class NoteValueError extends Error {
  override name = 'NoteValueError';
}

export function expectedOf(
  float: bigint,
  movements: readonly { amountMinor: bigint; nonCash: boolean }[],
): bigint {
  let total = float;
  for (const m of movements) if (!m.nonCash) total += m.amountMinor;
  return total;
}

/** `units` cash units of `cashUnit` (major units, a decimal string) in minor units. */
export function thresholdMinor(currency: Currency, units: number, cashUnit: string): bigint {
  return BigInt(units) * majorToMinor(currency, cashUnit);
}

export function isOverThreshold(difference: bigint, threshold: bigint): boolean {
  return (difference < 0n ? -difference : difference) > threshold;
}

export function notesTotal(
  currency: Currency,
  notes: readonly { note: string; quantity: number }[],
): bigint {
  const seen = new Set<string>();
  let total = 0n;
  for (const { note, quantity } of notes) {
    if (!NOTES[currency].includes(note) || seen.has(note)) throw new NoteValueError();
    seen.add(note);
    total += majorToMinor(currency, note) * BigInt(quantity);
  }
  return total;
}

export function isPastBranchDay(branchDay: string, now: Date, zone: string): boolean {
  return todayIn(zone, { now: () => now }) > branchDay;
}
