// What else stands beside a release (spec A-11b criteria 23, 53, OD-293; slice A-11b-04): the names of
// who decided, whether the chart's file is open in an account of the app, when the patient opened it,
// and whose papers the clinic's owner may take back because their doctor cannot any more.
import type { PatientAppAccount } from '@shifa/contracts';
import { membership, permissionOverride, releaseOpening, roleAssignment, type Tx } from '@shifa/db';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { namesByUser } from '../appointments/index.ts';
import { linksOfChart } from '../patients/index.ts';
import type { ReleaseRow } from './release-store.ts';
import type { ClinicalWho } from './visit-access.ts';

export interface Seen {
  names: ReadonlyMap<string, string>;
  account: PatientAppAccount;
  /** By the release, the first opening of each version, the first first. */
  openings: ReadonlyMap<string, readonly { version: number; at: Date }[]>;
}

/** Whether an account of the app sees the chart's file: until then, what is shown waits. */
export async function accountOf(tx: Tx, chartId: string): Promise<PatientAppAccount> {
  const links = await linksOfChart(tx, chartId);
  return links.some((l) => l.access === 'file') ? 'linked' : 'none';
}

/** Of releases of one chart. */
export async function seenOf(
  tx: Tx,
  chartId: string,
  releases: readonly (ReleaseRow | undefined)[],
): Promise<Seen> {
  const rows = releases.flatMap((r) => (r ? [r] : []));
  const openings = new Map<string, { version: number; at: Date }[]>();
  if (rows.length > 0) {
    const { releaseId, version, openedAt } = releaseOpening;
    const opened = await tx
      .select({ releaseId, version, at: openedAt })
      .from(releaseOpening)
      .where(
        inArray(
          releaseId,
          rows.map((r) => r.id),
        ),
      )
      .orderBy(asc(openedAt));
    for (const { releaseId: id, ...of } of opened) {
      const own = openings.get(id) ?? [];
      if (!own.some((o) => o.version === of.version)) openings.set(id, [...own, of]);
    }
  }
  return {
    names: await namesByUser(
      tx,
      rows.map((r) => r.by),
    ),
    account: await accountOf(tx, chartId),
    openings,
  };
}

/** The clinic's owner, for all its branches (never in a support session). */
export const isOwner = ({ principal }: ClinicalWho): boolean =>
  principal.support === undefined &&
  principal.roles.some(
    (r) => r.role === 'owner' && r.tenantId === principal.tenantId && r.branchId === null,
  );

/**
 * Of these doctors, those who can no longer take back what they showed (OD-293): they left the
 * clinic, are no doctor there any more, or `clinical.release` was switched off for them.
 */
export async function withoutRelease(
  tx: Tx,
  memberIds: readonly string[],
): Promise<ReadonlySet<string>> {
  const ids = [...new Set(memberIds)];
  if (ids.length === 0) return new Set();
  const able = await tx
    .selectDistinct({ id: membership.id })
    .from(membership)
    .innerJoin(
      roleAssignment,
      and(eq(roleAssignment.membershipId, membership.id), eq(roleAssignment.role, 'doctor')),
    )
    .where(and(inArray(membership.id, ids), eq(membership.status, 'active')));
  const off = await tx
    .select({ id: permissionOverride.membershipId })
    .from(permissionOverride)
    .where(
      and(
        inArray(permissionOverride.membershipId, ids),
        eq(permissionOverride.key, 'clinical.release'),
        eq(permissionOverride.granted, false),
      ),
    );
  return new Set(
    ids.filter((id) => !able.some((m) => m.id === id) || off.some((m) => m.id === id)),
  );
}

/** Whether the member, the clinic's owner, takes back papers of `doctorMemberId` in their stead. */
export const standsInFor = async (
  tx: Tx,
  who: ClinicalWho,
  doctorMemberId: string,
): Promise<boolean> =>
  isOwner(who) && (await withoutRelease(tx, [doctorMemberId])).has(doctorMemberId);
