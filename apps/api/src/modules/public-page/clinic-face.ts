// A clinic as a patient who booked there reads it (spec A-11a criteria 16, 27; slice A-11a-04): its
// name, the branch with its place and phone, and the doctor. An appointment outlives the page: what
// the published copy no longer shows is read from the clinic itself, without an address to open.
import type { BookingBranch, BookingClinic, MyDoctor } from '@shifa/contracts';
import { branch, membership, type Tx, tenant } from '@shifa/db';
import { asc, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { doctorWeeks } from '../scheduling/index.ts';
import type { FoundClinic } from './copies.service.ts';
import { rulesOf } from './rule-store.ts';

type Clinic = z.infer<typeof BookingClinic>;
type Branch = z.infer<typeof BookingBranch>;
type Doctor = z.infer<typeof MyDoctor>;

export interface ClinicFace {
  /** The clinic is suspended or left: nothing of it can be changed online (A-11b-04). */
  unavailable: boolean;
  clinic: Clinic;
  branch: (id: string) => Branch;
  doctor: (memberId: string) => Doctor;
}

const isSuspended = (own: Pick<typeof tenant.$inferSelect, 'status'> | undefined): boolean =>
  own?.status === 'suspended';

/** `ClinicFace.unavailable` alone, for a change of an appointment. */
export async function isUnavailable(tx: Tx): Promise<boolean> {
  const [own] = await tx.select({ status: tenant.status }).from(tenant);
  return isSuspended(own);
}

/** `found`: the clinic's page, or null for one without. Read in the clinic's transaction. */
export async function clinicFace(tx: Tx, found: FoundClinic | null): Promise<ClinicFace> {
  const copy = found?.copy.state === 'published' ? found.copy : null;
  const [own] = await tx.select({ name: tenant.name, status: tenant.status }).from(tenant);
  const rows = await tx.select().from(branch).orderBy(asc(branch.createdAt), asc(branch.id));
  const members = await tx
    .select({ id: membership.id, name: membership.displayName })
    .from(membership);
  const branches = new Map(rows.map((r) => [r.id, r]));
  const names = new Map(members.map((m) => [m.id, m.name]));
  // The phone patients call, else the one the clinic's messages carry.
  const phoneOf = (r: (typeof rows)[number]) => r.publicPhone ?? r.phone;
  return {
    unavailable: isSuspended(own),
    clinic: {
      name: copy?.name ?? own?.name ?? '',
      address: copy === null ? null : (found?.address ?? null),
      phone: copy?.phone ?? rows.flatMap((r) => phoneOf(r) ?? [])[0] ?? null,
    },
    branch: (id) => {
      const row = branches.get(id);
      if (!row) throw new Error('an appointment without its branch');
      const { name, address, landmark, pinLat, pinLng, timeZone } = row;
      return {
        slug: copy?.branches.find((b) => b.id === id)?.slug ?? null,
        name,
        address,
        landmark,
        phone: phoneOf(row),
        pin: pinLat === null || pinLng === null ? null : { lat: pinLat, lng: pinLng },
        timeZone,
      };
    },
    doctor: (memberId) => {
      const listed = copy?.doctors.find((d) => d.memberId === memberId);
      return {
        slug: listed?.slug ?? null,
        name: listed?.name ?? names.get(memberId) ?? '',
        specialty: listed?.specialty ?? null,
      };
    },
  };
}

/** The phone a patient is asked to call about a branch. */
export async function phoneToCall(tx: Tx, branchId: string): Promise<string | null> {
  const [row] = await tx
    .select({ publicPhone: branch.publicPhone, phone: branch.phone })
    .from(branch)
    .where(eq(branch.id, branchId));
  return row?.publicPhone ?? row?.phone ?? null;
}

/** Until how many hours before a time each doctor's patients change it online, as the rules say now. */
export async function deadlineHoursOf(
  tx: Tx,
  now: Date,
): Promise<(memberId: string, branchId: string) => number | undefined> {
  const weeks = await doctorWeeks(tx, now);
  const rules = await rulesOf(
    tx,
    weeks.map((w) => w.scheduleId),
  );
  return (memberId, branchId) => {
    const week = weeks.find((w) => w.memberId === memberId && w.branchId === branchId);
    return week && rules.get(week.scheduleId)?.deadlineHours;
  };
}

/** Whether a doctor of the branch approves what is booked online (criterion 41). */
export async function approvesIn(tx: Tx, branchId: string, now: Date): Promise<boolean> {
  const weeks = await doctorWeeks(tx, now, branchId);
  const rules = await rulesOf(
    tx,
    weeks.map((w) => w.scheduleId),
  );
  return [...rules.values()].some((r) => r.enabled && r.approval);
}
