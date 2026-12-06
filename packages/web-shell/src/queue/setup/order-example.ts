// The live example of the order under a walk-in rule (slice A-05-15; improvement 18 [RN-06 §3]):
// seven places of a queue where walk-ins wait, one walk-in after every N booked patients
// («محجوز، محجوز، بدون موعد، …»); «حسب الوصول» has no pattern, everyone by arrival. Computed on
// the client from the rule being chosen, before it is saved. The weekdays of a doctor's shifts
// read as a range from Saturday («السبت–الخميس») or a list.
import type { WalkInRule } from './setup-data.ts';

export type Place = 'booked' | 'walk_in';

export const EXAMPLE_LENGTH = 7;

export function orderExample(rule: WalkInRule, n: number): Place[] | null {
  if (rule === 'arrival') return null;
  const out: Place[] = [];
  let booked = 0;
  while (out.length < EXAMPLE_LENGTH) {
    if (n > 0 && booked === n) {
      out.push('walk_in');
      booked = 0;
    } else {
      out.push('booked');
      booked += 1;
    }
  }
  return out;
}

/** 0 Sunday … 6 Saturday → its place in a week that starts on Saturday. */
export const fromSaturday = (weekday: number) => (weekday + 1) % 7;

/**
 * The weekdays as places from Saturday, with `range` true when they run without a gap (three or
 * more read «first–last»).
 */
export function weekSpan(weekdays: readonly number[]): { places: number[]; range: boolean } {
  const places = [...new Set(weekdays.map(fromSaturday))].sort((a, b) => a - b);
  const first = places[0] ?? 0;
  const range = places.length >= 3 && places.every((p, i) => p === first + i);
  return { places, range };
}
