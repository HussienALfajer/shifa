// The rooms' bodies and order (slice A-04-08 part 2; `A04Rooms` rows "Add, rename" and "Order";
// criterion 2; gaps 34, 35): the add's body (trimmed), the rename's (only what changed, with the
// stamp the form read), and a room moved one place up or down among the branch's active rooms,
// sent whole (`order_changed` when the set changed meanwhile).
import type { Schemas } from '@shifa/api-client-ts';

export type Room = Schemas['Room'];
export type RoomKind = Schemas['RoomKind'];

export function createRoomBody(
  branchId: string,
  name: string,
  kind: RoomKind,
): Schemas['CreateRoomRequest'] {
  return { branchId, name: name.trim(), kind };
}

export function updateRoomBody(
  room: Room,
  name: string,
  kind: RoomKind,
): Schemas['UpdateRoomRequest'] {
  const trimmed = name.trim();
  return {
    ...(trimmed !== room.name ? { name: trimmed } : {}),
    ...(kind !== room.kind ? { kind } : {}),
    expectedUpdatedAt: room.updatedAt,
  };
}

/** `ids` with `id` moved one place (`-1` up, `1` down); unchanged at either end. */
export function moveRoom(ids: readonly string[], id: string, by: -1 | 1): string[] {
  const next = [...ids];
  const at = next.indexOf(id);
  const to = at + by;
  if (at < 0 || to < 0 || to >= next.length) return next;
  next.splice(at, 1);
  next.splice(to, 0, id);
  return next;
}

export function orderBody(branchId: string, ids: readonly string[]): Schemas['RoomOrderRequest'] {
  return { branchId, ids: [...ids] };
}
