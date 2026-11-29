// "My patients only" (spec A-03 criterion 11, OD-140; slice A-03-07): the one visibility rule of
// the patients module. With `patients.my_patients_only` on, a member whose roles in the scope
// grant doctor but not owner sees only the charts whose treating doctors list their membership;
// everyone else (an owner who is also a doctor, a support session's synthesised owner, every other
// role) sees every chart of the clinic. Read per request in the caller's transaction (RLS), so a
// doctor added to a chart, or the owner's change of the setting, applies on the next request.
// Every path that finds charts applies it: the summary and every write that loads a chart (404),
// search, the count, family lists and sizes, duplicate candidates (hidden shape) and the recent
// list.
import { membership, patient, patientTreatingDoctor, type Tx } from '@shifa/db';
import { and, eq, inArray, type SQL, sql } from 'drizzle-orm';
import { myPatientsOnlyInClinic } from '../settings/index.ts';

/** Who looks at charts in this request. */
export interface Viewer {
  /** True when "my patients only" limits this member now. */
  readonly limited: boolean;
  /** Their membership in the clinic (null when not limited, or no membership). */
  readonly memberId: string | null;
}

/** Sees every chart: no lookup needed (the owner's own routes, tests of other rules). */
export const SEES_ALL: Viewer = Object.freeze({ limited: false, memberId: null });

/** True when roles in the scope grant doctor but not owner (criterion 11). */
export const doctorNotOwner = (roles: readonly string[]) =>
  roles.includes('doctor') && !roles.includes('owner');

/** The viewer behind `userId` with `roles` in the scope of `tx`'s clinic. */
export async function viewerOf(
  tx: Tx,
  tenantId: string,
  userId: string,
  roles: readonly string[],
): Promise<Viewer> {
  if (!doctorNotOwner(roles)) return SEES_ALL;
  if (!(await myPatientsOnlyInClinic(tx, tenantId))) return SEES_ALL;
  const [row] = await tx
    .select({ id: membership.id })
    .from(membership)
    .where(eq(membership.userId, userId));
  return { limited: true, memberId: row?.id ?? null };
}

/**
 * The condition a `patient` row must meet for `viewer` (undefined: none), for queries on the
 * `patient` table.
 */
export function visibleChart(viewer: Viewer): SQL | undefined {
  if (!viewer.limited) return undefined;
  if (viewer.memberId === null) return sql`false`;
  return sql`exists (select 1 from ${patientTreatingDoctor}
    where ${patientTreatingDoctor.patientId} = ${patient.id}
      and ${patientTreatingDoctor.memberId} = ${viewer.memberId})`;
}

/** The ids among `ids` that `viewer` may see. */
export async function visibleIds(
  tx: Tx,
  viewer: Viewer,
  ids: readonly string[],
): Promise<Set<string>> {
  const distinct = [...new Set(ids)];
  if (!viewer.limited || distinct.length === 0) return new Set(distinct);
  if (viewer.memberId === null) return new Set();
  const rows = await tx
    .select({ id: patientTreatingDoctor.patientId })
    .from(patientTreatingDoctor)
    .where(
      and(
        eq(patientTreatingDoctor.memberId, viewer.memberId),
        inArray(patientTreatingDoctor.patientId, distinct),
      ),
    );
  return new Set(rows.map((r) => r.id));
}

/** `rows` that `viewer` may see, in their order. */
export async function onlyVisible<T extends { id: string }>(
  tx: Tx,
  viewer: Viewer,
  rows: readonly T[],
): Promise<T[]> {
  if (!viewer.limited) return [...rows];
  const ids = await visibleIds(
    tx,
    viewer,
    rows.map((r) => r.id),
  );
  return rows.filter((r) => ids.has(r.id));
}
