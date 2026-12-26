// Bookings whose time passed while the clinic was the one absent (spec A-04 criterion 16, spec A-05
// criterion 4; OD-313): a leave of the doctor or a closure of the branch
// covered them and nobody moved them. The automatic no-show leaves them alone, and «مواعيد تحتاج
// نقلاً» keeps them as long as that sweep looks back. The other causes (a room, a type, the hours) do
// not keep a patient from coming. Read in the caller's transaction (RLS).
import type { Tx } from '@shifa/db';
import { type ExceptionRow, exceptionsFor, wallClockOf } from '../scheduling/index.ts';
import type { AppointmentRow } from './appointment-store.ts';
import { absenceOf, type Cause, wallSpan } from './needs-moving.ts';

/** How far back the automatic no-show and «مواعيد تحتاج نقلاً» look (A-05-02 review B1). */
export const LOOK_BACK_MS = 30 * 86_400_000;

/**
 * A number of a queue shift as the minute its patient was told to come at. It holds the whole shift,
 * and a leave of one hour is no reason not to have come at another.
 */
function asExpected(row: AppointmentRow): AppointmentRow {
  const { queueExpectedAt: startsAt } = row;
  if (startsAt === null) return row;
  const end = new Date(startsAt.getTime() + 60_000);
  return { ...row, queueDate: null, startsAt, endsAt: end, bufferUntil: end };
}

/**
 * The leave or closure that covered each of the rows, by id; none for a row without one. One removed
 * since still covered the days before that day; of the day itself, it was a mistake corrected.
 */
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
    const found = await exceptionsFor(tx, first.memberId, first.branchId, from, to, true);
    const stood = (e: ExceptionRow, date: string) =>
      e.removedAt === null || date < wallClockOf(e.removedAt, zone).date;
    for (const r of group) {
      const { date } = wallSpan(r, zone);
      const then = found.filter((e) => stood(e, date));
      const away = {
        leaves: then.filter((e) => e.kind === 'leave'),
        closures: then.filter((e) => e.kind === 'closure'),
      };
      const cause = absenceOf(asExpected(r), away, zone);
      if (cause) out.set(r.id, cause);
    }
  }
  return out;
}
