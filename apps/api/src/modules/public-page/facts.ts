// Everything the public page depends on, read once in a clinic's own transaction (A-11a-02): the
// page's row, active branches, the doctors with their verification, agreement and week, and the
// price list. The owner's page, the doctor's appearance, the online rules and the published copy
// all read it, so none of them can say something else of the same doctor.
import {
  branch,
  city,
  doctorListing,
  doctorProfile,
  membership,
  publicPage,
  roleAssignment,
  type Tx,
  tenant,
} from '@shifa/db';
import { and, asc, eq } from 'drizzle-orm';
import { type ShownPrice, shownPrices } from '../billing/index.ts';
import {
  type DoctorWeek,
  doctorWeeks,
  type OfferedType,
  offeredTypes,
} from '../scheduling/index.ts';
import { stateOf } from '../verification/index.ts';
import { type Rule, ruleOf, rulesOf } from './rule-store.ts';

export type PageRow = typeof publicPage.$inferSelect;
export type ListingRow = typeof doctorListing.$inferSelect;
export type ProfileRow = typeof doctorProfile.$inferSelect;

export interface BranchFacts {
  id: string;
  /** `b-<n>` by the order the clinic added them, archived ones counted: it never changes. */
  slug: string;
  name: string;
  address: string | null;
  landmark: string | null;
  publicPhone: string | null;
  pin: { lat: number; lng: number } | null;
  timeZone: string;
  city: string | null;
}

export interface DoctorFacts {
  memberId: string;
  userId: string;
  /** As the clinic typed it: for its own pages, never the public one. */
  name: string;
  profile: ProfileRow | null;
  verification: ReturnType<typeof stateOf>;
  row: ListingRow | null;
  /** In active branches, oldest first. */
  weeks: DoctorWeek[];
}

export interface ClinicFacts {
  name: string;
  suspended: boolean;
  entitled: boolean;
  page: PageRow | null;
  branches: BranchFacts[];
  doctors: DoctorFacts[];
  prices: Map<string, ShownPrice>;
  /** By schedule. */
  rules: Map<string, Rule>;
  offered: (memberId: string) => OfferedType[];
}

async function branchesOf(tx: Tx): Promise<BranchFacts[]> {
  const rows = await tx
    .select({ row: branch, city: city.name })
    .from(branch)
    .leftJoin(city, eq(city.id, branch.cityId))
    .orderBy(asc(branch.createdAt), asc(branch.id));
  // Archived ones keep their number, so a branch's link never comes to mean another.
  return rows.flatMap(({ row, city: town }, i) => {
    if (row.archivedAt !== null) return [];
    const { id, name, address, landmark, publicPhone, pinLat, pinLng, timeZone } = row;
    const pin = pinLat === null || pinLng === null ? null : { lat: pinLat, lng: pinLng };
    const slug = `b-${String(i + 1)}`;
    return [{ id, slug, name, address, landmark, publicPhone, pin, timeZone, city: town }];
  });
}

/** The clinic of the transaction; `entitled`: what `public.booking` says now. */
export async function clinicFacts(tx: Tx, now: Date, entitled: boolean): Promise<ClinicFacts> {
  const [clinic] = await tx.select({ name: tenant.name, status: tenant.status }).from(tenant);
  const [page] = await tx.select().from(publicPage);
  const members = await tx
    .selectDistinct({
      memberId: membership.id,
      userId: membership.userId,
      name: membership.displayName,
      createdAt: membership.createdAt,
    })
    .from(membership)
    .innerJoin(
      roleAssignment,
      and(
        eq(roleAssignment.tenantId, membership.tenantId),
        eq(roleAssignment.membershipId, membership.id),
        eq(roleAssignment.role, 'doctor'),
      ),
    )
    .where(eq(membership.status, 'active'))
    .orderBy(asc(membership.createdAt), asc(membership.id));
  // Row security shows the profiles of this clinic's active members only.
  const profiles = new Map((await tx.select().from(doctorProfile)).map((p) => [p.userId, p]));
  const rows = new Map((await tx.select().from(doctorListing)).map((r) => [r.memberId, r]));
  const weeks = await doctorWeeks(tx, now);
  const offered = await offeredTypes(tx);
  const ruleRows = await rulesOf(
    tx,
    weeks.map((w) => w.scheduleId),
  );
  return {
    rules: new Map(
      weeks.map(({ scheduleId, memberId }) => [
        scheduleId,
        ruleOf(ruleRows.get(scheduleId), offered(memberId)),
      ]),
    ),
    offered,
    name: clinic?.name ?? '',
    suspended: clinic?.status === 'suspended',
    entitled,
    page: page ?? null,
    branches: await branchesOf(tx),
    doctors: members.flatMap(({ memberId, userId, name }) => {
      if (userId === null) return [];
      const profile = profiles.get(userId) ?? null;
      return [
        {
          memberId,
          userId,
          name,
          profile,
          verification: stateOf(profile),
          row: rows.get(memberId) ?? null,
          weeks: weeks.filter((w) => w.memberId === memberId),
        },
      ];
    }),
    prices: await shownPrices(tx),
  };
}

/** The phone patients call: the first branch's that has one. */
export const clinicPhone = ({ branches }: ClinicFacts): string | null =>
  branches.find((b) => b.publicPhone !== null)?.publicPhone ?? null;
