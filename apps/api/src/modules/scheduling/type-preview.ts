// The answer of a type's limits preview (spec A-04 criterion 24, gap 31; slice A-04-05 part 2):
// the bookings that would no longer fit, by doctor (a doctor no longer offering the type) and by
// room (a room the type no longer uses), each named as the clinic typed it.
import type { AppointmentTypePreview, TypePreviewRequest } from '@shifa/contracts';
import { membership, room, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import type { MovingBooking } from './bookings-port.ts';

const tally = (keys: readonly string[]) => {
  const out = new Map<string, number>();
  for (const k of keys) out.set(k, (out.get(k) ?? 0) + 1);
  return out;
};

export async function typePreview(
  tx: Tx,
  moved: readonly MovingBooking[],
  input: TypePreviewRequest,
): Promise<AppointmentTypePreview> {
  const offDoctor = (b: MovingBooking) =>
    input.doctorIds !== null && !input.doctorIds.includes(b.memberId);
  const doctors = tally(moved.filter(offDoctor).map((b) => b.memberId));
  const rooms = tally(
    moved.filter((b) => !offDoctor(b) && b.roomId !== null).map((b) => b.roomId ?? ''),
  );
  const doctorNames =
    doctors.size === 0
      ? []
      : await tx
          .select({ id: membership.id, name: membership.displayName })
          .from(membership)
          .where(inArray(membership.id, [...doctors.keys()]));
  const roomNames =
    rooms.size === 0
      ? []
      : await tx
          .select({ id: room.id, name: room.name })
          .from(room)
          .where(inArray(room.id, [...rooms.keys()]));
  const name = (rows: readonly { id: string; name: string }[], id: string) =>
    rows.find((r) => r.id === id)?.name ?? '';
  return {
    affectedCount: moved.length,
    byDoctor: [...doctors].map(([memberId, count]) => ({
      memberId,
      name: name(doctorNames, memberId),
      count,
    })),
    byRoom: [...rooms].map(([roomId, count]) => ({
      roomId,
      name: name(roomNames, roomId),
      count,
    })),
  };
}
