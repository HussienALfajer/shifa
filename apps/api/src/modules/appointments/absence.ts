// Bookings whose time passed while the clinic was the one absent (spec A-04 criterion 16, spec A-05
// criterion 4; recommended, waiting for the owner): a leave of the doctor or a closure of the branch
// covered them and nobody moved them. The automatic no-show leaves them alone, and «مواعيد تحتاج
// نقلاً» keeps them as long as that sweep looks back. The other causes (a room, a type, the hours) do
// not keep a patient from coming. Read in the caller's transaction (RLS).
import type { Tx } from '@shifa/db';
import { exceptionsFor } from '../scheduling/index.ts';
import type { AppointmentRow } from './appointment-store.ts';
import { absenceOf, type Cause, wallSpan } from './needs-moving.ts';

/** How far back the automatic no-show and «مواعيد تحتاج نقلاً» look (A-05-02 review B1). */
export const LOOK_BACK_MS = 30 * 86_400_000;

/** The leave or closure that covered each of the rows, by id; none for a row without one. */
export async function absences(
  tx: Tx,
  rows: readonly AppointmentRow[],
  zoneOf: (branchId: string) => string,
): Promise<Map<string, Cause>> {
  const groups = new Map<string, AppointmentRow[]>();
  for (const r of rows) {
    const key = `${r.memberId} ${r.branchId}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const out = new Map<string, Cause>();
  for (const group of groups.values()) {
    const [first] = group;
    if (!first) continue;
    const zone = zoneOf(first.branchId);
    const dates = group.map((r) => wallSpan(r, zone).date).sort();
    const [from = '', to = from] = [dates[0], dates.at(-1)];
    const found = await exceptionsFor(tx, first.memberId, first.branchId, from, to);
    const away = {
      leaves: found.filter((e) => e.kind === 'leave'),
      closures: found.filter((e) => e.kind === 'closure'),
    };
    for (const r of group) {
      const cause = absenceOf(r, away, zone);
      if (cause) out.set(r.id, cause);
    }
  }
  return out;
}
