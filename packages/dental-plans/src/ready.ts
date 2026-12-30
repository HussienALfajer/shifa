// Shifa's ready list whole (ready-kinds.ts says what it is), and one of it by its key.
import type { ReadyTreatment } from './ready-kinds.ts';
import { OTHERS } from './ready-others.ts';
import { REPAIRS } from './ready-repairs.ts';
import { fitsRecords, type PlannedUnit } from './treatments.ts';

export { READY_GROUPS, type ReadyGroup, type ReadyTreatment } from './ready-kinds.ts';

export const READY: readonly ReadyTreatment[] = [...REPAIRS, ...OTHERS];
const BY_KEY = new Map(READY.map((r) => [r.key, r]));
export const readyTreatment = (key: string): ReadyTreatment | undefined => BY_KEY.get(key);

/** What work of the chart is called when no treatment of the clinic fits it: the ready one's name; of
 * several, the words they share («قلع»), so nothing is said that the dentist did not. */
export function readyNameOf(units: readonly PlannedUnit[]): string | null {
  const names = READY.filter((t) => fitsRecords(t, units)).map((t) => ` ${t.name} `);
  const words = names[0]?.trim().split(' ') ?? [];
  for (let size = words.length; size > 0; size -= 1)
    for (let at = 0; at + size <= words.length; at += 1) {
      const run = words.slice(at, at + size).join(' ');
      if (names.every((n) => n.includes(` ${run} `))) return run.replace(/،$/, '');
    }
  return null;
}
