// Who sets hours and exceptions where (spec A-04 criterion 7, Permissions; slice A-04-03). The
// routes carry `appointments.manage` (one key per route); the handlers read where the member
// holds `schedules.manage` (every doctor of a branch, and its closures) and
// `schedules.manage_own` (their own week, leave and extra shifts) and decide per branch: `all`,
// `own`, or 403 (`branch_not_held` when a key is held in other branches only, else `forbidden`).
import { ApiError } from '../../platform/errors.ts';

/** Whose hours and exceptions the member sets in a branch. */
export type ScheduleReach = 'all' | 'own';

/** Where the member holds each key: null in every branch (a clinic-wide role). */
export interface ScheduleAccess {
  all: ReadonlySet<string> | null;
  own: ReadonlySet<string> | null;
}

const holds = (held: ReadonlySet<string> | null, branchId: string): boolean =>
  held === null || held.has(branchId);

/** The reach in `branchId`, or null when the member holds neither key there. */
export function reachOrNull(access: ScheduleAccess, branchId: string): ScheduleReach | null {
  if (holds(access.all, branchId)) return 'all';
  if (holds(access.own, branchId)) return 'own';
  return null;
}

/** The reach in `branchId`, or the 403 the member gets there. */
export function reachIn(access: ScheduleAccess, branchId: string): ScheduleReach {
  const reach = reachOrNull(access, branchId);
  if (reach) return reach;
  const elsewhere = (access.all?.size ?? 0) + (access.own?.size ?? 0) > 0;
  throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
}

/** Whether the member holds `schedules.manage` in any of `branchIds`. */
export const managesAny = (access: ScheduleAccess, branchIds: readonly string[]): boolean =>
  access.all === null || branchIds.some((b) => access.all?.has(b) === true);

/** Whether the member holds `schedules.manage_own` anywhere. */
export const ownsAnywhere = (access: ScheduleAccess): boolean =>
  access.own === null || access.own.size > 0;
