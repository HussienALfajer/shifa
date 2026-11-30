// An appointment type's doctors and rooms (spec A-04 criterion 3; slice A-04-02): all doctors
// (`null`, no link rows) or chosen doctor members, and the rooms it may use. A doctor or room the
// type already names may stay after it leaves (deactivated, archived); a newly named one must be
// active (400 on `body.doctorIds` / `body.roomIds`). Links are replaced by delete and add.
import type { appointmentType } from '@shifa/db';
import {
  appointmentTypeDoctor,
  appointmentTypeRoom,
  branch,
  membership,
  roleAssignment,
  room,
  type Tx,
} from '@shifa/db';
import { and, eq, exists, inArray, isNull } from 'drizzle-orm';
import { RequestValidationError } from '../../platform/contract/index.ts';

export interface Links {
  doctorIds: string[] | null;
  roomIds: string[];
}

/** The member holds the doctor role clinic-wide or in a branch that is not archived. */
const holdsDoctor = (tx: Tx) =>
  exists(
    tx
      .select({ id: roleAssignment.id })
      .from(roleAssignment)
      .leftJoin(branch, eq(branch.id, roleAssignment.branchId))
      .where(
        and(
          eq(roleAssignment.membershipId, membership.id),
          eq(roleAssignment.role, 'doctor'),
          isNull(branch.archivedAt),
        ),
      ),
  );

/** The links a write leaves, checked against what the type named `before`. */
export async function checkedLinks(tx: Tx, before: Links, wanted: Links): Promise<Links> {
  const doctorIds = wanted.doctorIds === null ? null : [...new Set(wanted.doctorIds)];
  const roomIds = [...new Set(wanted.roomIds)];
  const newDoctors = (doctorIds ?? []).filter((d) => !(before.doctorIds ?? []).includes(d));
  if (newDoctors.length > 0) {
    const found = await tx
      .select({ id: membership.id })
      .from(membership)
      .where(
        and(inArray(membership.id, newDoctors), eq(membership.status, 'active'), holdsDoctor(tx)),
      );
    if (found.length !== newDoctors.length) {
      throw new RequestValidationError([{ path: 'body.doctorIds', code: 'invalid_value' }]);
    }
  }
  const newRooms = roomIds.filter((r) => !before.roomIds.includes(r));
  if (newRooms.length > 0) {
    const found = await tx
      .select({ id: room.id })
      .from(room)
      .where(and(inArray(room.id, newRooms), isNull(room.archivedAt)));
    if (found.length !== newRooms.length) {
      throw new RequestValidationError([{ path: 'body.roomIds', code: 'invalid_value' }]);
    }
  }
  return { doctorIds, roomIds };
}

/** What a type names now. */
export async function linksOf(tx: Tx, row: typeof appointmentType.$inferSelect): Promise<Links> {
  const rooms = await tx
    .select({ id: appointmentTypeRoom.roomId })
    .from(appointmentTypeRoom)
    .where(eq(appointmentTypeRoom.typeId, row.id));
  if (row.allDoctors) return { doctorIds: null, roomIds: rooms.map((r) => r.id) };
  const doctors = await tx
    .select({ id: appointmentTypeDoctor.memberId })
    .from(appointmentTypeDoctor)
    .where(eq(appointmentTypeDoctor.typeId, row.id));
  return { doctorIds: doctors.map((d) => d.id), roomIds: rooms.map((r) => r.id) };
}

/** Deletes the links `after` drops and adds the ones it names anew. */
export async function writeLinks(
  tx: Tx,
  tenantId: string,
  typeId: string,
  before: Links,
  after: Links,
): Promise<void> {
  const oldDoctors = before.doctorIds ?? [];
  const newDoctors = after.doctorIds ?? [];
  const dropDoctors = oldDoctors.filter((d) => !newDoctors.includes(d));
  const addDoctors = newDoctors.filter((d) => !oldDoctors.includes(d));
  if (dropDoctors.length > 0) {
    await tx
      .delete(appointmentTypeDoctor)
      .where(
        and(
          eq(appointmentTypeDoctor.typeId, typeId),
          inArray(appointmentTypeDoctor.memberId, dropDoctors),
        ),
      );
  }
  if (addDoctors.length > 0) {
    await tx
      .insert(appointmentTypeDoctor)
      .values(addDoctors.map((memberId) => ({ tenantId, typeId, memberId })));
  }
  const dropRooms = before.roomIds.filter((r) => !after.roomIds.includes(r));
  const addRooms = after.roomIds.filter((r) => !before.roomIds.includes(r));
  if (dropRooms.length > 0) {
    await tx
      .delete(appointmentTypeRoom)
      .where(
        and(eq(appointmentTypeRoom.typeId, typeId), inArray(appointmentTypeRoom.roomId, dropRooms)),
      );
  }
  if (addRooms.length > 0) {
    await tx
      .insert(appointmentTypeRoom)
      .values(addRooms.map((roomId) => ({ tenantId, typeId, roomId })));
  }
}

/** Two link lists name the same members or rooms (`null`: all doctors). */
export const sameSet = (a: readonly string[] | null, b: readonly string[] | null): boolean => {
  if (a === null || b === null) return a === b;
  return a.length === b.length && a.every((x) => b.includes(x));
};
