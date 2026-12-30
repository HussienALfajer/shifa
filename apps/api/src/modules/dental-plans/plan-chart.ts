// What a dental plan reads of the chart (spec B-02a criteria 3, 5, 6, 15): the planned records it
// carries out, whether they were ended without it, and which of them a plan can still take.
import { type Mouth, type ToothHeld, unitsWith } from '@shifa/dental-chart';
import { keysOf, worksIn } from '@shifa/dental-plans';

/** A planned record of the chart, or the units of a planned bridge. */
export interface PlannedPlace {
  readonly recordIds: readonly string[];
  readonly units: readonly ToothHeld[];
}

type Records = Pick<Mouth, 'records'>;
const isPlanned = ({ values }: ToothHeld) => values.status === 'planned';

/** The planned records that stand, a bridge as one, but none that is sent elsewhere («يُحال»). */
export function plannedPlaces({ records }: Records): PlannedPlace[] {
  const seen = new Set<string>();
  return records.flatMap((r) => {
    if (r.ended !== null || !isPlanned(r) || r.values.referred || seen.has(r.id)) return [];
    const units = unitsWith(records, r).filter((u) => u.ended === null);
    for (const u of units) seen.add(u.id);
    return units.every((u) => isPlanned(u) && !u.values.referred)
      ? [{ recordIds: units.map((u) => u.id), units }]
      : [];
  });
}

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));
/** The one place these records are, all of it; null when they are not planned any more. */
export const placeOf = (
  places: readonly PlannedPlace[],
  recordIds: readonly string[],
): PlannedPlace | null => places.find((p) => sameIds(p.recordIds, recordIds)) ?? null;

/** In the order of `recordIds`; one the chart never had is left out. */
export function unitsOf({ records }: Records, recordIds: readonly string[]) {
  return recordIds.flatMap((id) => records.find((r) => r.id === id) ?? []);
}
export const teethOf = (units: readonly ToothHeld[]): number[] =>
  units.flatMap((u) => (u.tooth === null ? [] : [u.tooth]));

/**
 * Whether one of the records ended otherwise than by being carried out here (criterion 15): its tooth
 * was extracted, the plan was taken back or was a mistake, or it was done in another clinic. One done
 * and replaced years later was done.
 */
export function recordEnded(mouth: Records, recordIds: readonly string[]): boolean {
  const units = unitsOf(mouth, recordIds);
  if (units.length < recordIds.length) return true;
  return units.some((unit) => {
    if (unit.ended === null) return unit.values.status === 'elsewhere';
    if (unit.ended.how === 'done') {
      const by = mouth.records.find((r) => r.id === unit.ended?.byRecordId);
      return by?.values.status === 'elsewhere';
    }
    return unit.ended.how !== 'replaced' || isPlanned(unit);
  });
}

/**
 * Whether one of the records was carried out here. For a treatment that is not done itself, by other
 * work: of another plan, or charged as something else.
 */
export function carriedOut(mouth: Records, recordIds: readonly string[]): boolean {
  if (recordIds.length === 0) return false;
  const done = new Set([...worksIn(mouth).values()].flatMap(keysOf));
  return recordIds.some((id) => done.has(id));
}
