// What free time and booking (A-04-04; the appointments module) read of the scheduling setup,
// through the module's public surface: a branch's zone, a type as a booking sees it (offered by the
// doctor or not; its active rooms in the branch, in the rooms' order), the doctor's overbooking cap
// in the branch (criterion 26; the default without a schedule), the names of types and rooms for
// an appointment's card, and the doctor's lock (a doctor's writes one at a time). Read in the
// caller's transaction (RLS).
import { SCHEDULE_RULES } from '@shifa/contracts';
import {
  appointmentType,
  appointmentTypeDoctor,
  appointmentTypeRoom,
  room,
  type Tx,
} from '@shifa/db';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { activeSchedule, findBranchRow, lockDoctor } from './schedule-store.ts';

export { lockDoctor };

/** An active branch of the clinic with its zone, or null. */
export async function bookingBranch(
  tx: Tx,
  branchId: string,
): Promise<{ id: string; timeZone: string } | null> {
  const row = await findBranchRow(tx, branchId);
  if (!row) return null;
  return row.archivedAt === null ? { id: row.id, timeZone: row.timeZone } : null;
}

/**
 * A branch of the clinic (archived too) as an appointment's detail names it: its zone and its phone
 * (the WhatsApp message's clinic phone, A-04-05), or null.
 */
export async function appointmentBranch(
  tx: Tx,
  branchId: string,
): Promise<{ name: string; timeZone: string; phone: string | null } | null> {
  const row = await findBranchRow(tx, branchId);
  return row ? { name: row.name, timeZone: row.timeZone, phone: row.phone } : null;
}

export interface BookingType {
  id: string;
  name: string;
  durationMinutes: number;
  bufferMinutes: number;
  colour: string;
  /** The doctor offers it (all doctors, or named) and it is not archived. */
  offered: boolean;
  /** Its active rooms in the branch, in the rooms' order; empty: no room needed. */
  roomIds: string[];
}

/** The type `typeId` as a booking of `doctorId` in `branchId` sees it, or null when not found. */
export async function bookingType(
  tx: Tx,
  typeId: string,
  doctorId: string,
  branchId: string,
): Promise<BookingType | null> {
  const [row] = await tx.select().from(appointmentType).where(eq(appointmentType.id, typeId));
  if (!row) return null;
  let offered = row.archivedAt === null;
  if (offered && !row.allDoctors) {
    const [link] = await tx
      .select({ id: appointmentTypeDoctor.id })
      .from(appointmentTypeDoctor)
      .where(
        and(eq(appointmentTypeDoctor.typeId, typeId), eq(appointmentTypeDoctor.memberId, doctorId)),
      );
    offered = link !== undefined;
  }
  const rooms = await tx
    .select({ id: room.id })
    .from(appointmentTypeRoom)
    .innerJoin(room, eq(room.id, appointmentTypeRoom.roomId))
    .where(
      and(
        eq(appointmentTypeRoom.typeId, typeId),
        eq(room.branchId, branchId),
        isNull(room.archivedAt),
      ),
    )
    .orderBy(asc(room.position), asc(room.id));
  return {
    id: row.id,
    name: row.name,
    durationMinutes: row.durationMinutes,
    bufferMinutes: row.bufferMinutes,
    colour: row.colour,
    offered,
    roomIds: rooms.map((r) => r.id),
  };
}

/**
 * Whether the type lists any room at all (in any branch, archived or not): a type that lists rooms
 * none of which is usable in this branch has no free room here, rather than needing none.
 */
export async function typeListsRooms(tx: Tx, typeId: string): Promise<boolean> {
  const [link] = await tx
    .select({ id: appointmentTypeRoom.id })
    .from(appointmentTypeRoom)
    .where(eq(appointmentTypeRoom.typeId, typeId))
    .limit(1);
  return link !== undefined;
}

/** The doctor's overbookings per shift occurrence in the branch (0–10). */
export async function overbookLimitOf(tx: Tx, memberId: string, branchId: string): Promise<number> {
  return (
    (await activeSchedule(tx, memberId, branchId))?.overbookLimit ?? SCHEDULE_RULES.defaultOverbook
  );
}

/** Types by id as an appointment names them (archived ones too). */
export async function typeRefs(
  tx: Tx,
  ids: readonly string[],
): Promise<Map<string, { id: string; name: string; durationMinutes: number; colour: string }>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({
      id: appointmentType.id,
      name: appointmentType.name,
      durationMinutes: appointmentType.durationMinutes,
      colour: appointmentType.colour,
    })
    .from(appointmentType)
    .where(inArray(appointmentType.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r]));
}

/** The clinic's active types, by name (A-05-08: what a reception device books walk-ins with). */
export async function activeTypes(
  tx: Tx,
): Promise<{ id: string; name: string; durationMinutes: number }[]> {
  return tx
    .select({
      id: appointmentType.id,
      name: appointmentType.name,
      durationMinutes: appointmentType.durationMinutes,
    })
    .from(appointmentType)
    .where(isNull(appointmentType.archivedAt))
    .orderBy(asc(appointmentType.name), asc(appointmentType.id));
}

/** Rooms by id as an appointment names them (archived ones too). */
export async function roomRefs(
  tx: Tx,
  ids: readonly string[],
): Promise<Map<string, { id: string; name: string }>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: room.id, name: room.name })
    .from(room)
    .where(inArray(room.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r]));
}
