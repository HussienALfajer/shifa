// Rooms, chairs and devices of a branch (spec A-04 criteria 2, 20, 23; slice A-04-02; contract
// rows of `A04Rooms`). Every call runs in the scope the guard checked (TenantDb); writes one at a
// time per clinic (lockSetup) with their audit row in the same transaction. A name is unique among
// the branch's active rooms after folding; the order is each room's rank by `position` (active
// ones first), a new or restored room comes last, and the whole order of the active rooms is put
// at once. Archived, never deleted. `todayCount` and the archive preview are A-04-05's.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CreateRoomRequest,
  Room,
  RoomArchivePreview,
  RoomList,
  RoomOrderRequest,
  UpdateRoomRequest,
} from '@shifa/contracts';
import { appointmentType, appointmentTypeRoom, branch, room, type Tx } from '@shifa/db';
import { and, asc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { added, BOOKINGS_PORT, type BookingsPort } from './bookings-port.ts';
import {
  assertFresh,
  auditSetup,
  byName,
  checkedKey,
  cleanName,
  lockSetup,
  nextStamp,
} from './setup-store.ts';
import { dayBounds, todayIn } from './zone.ts';

type RoomRow = typeof room.$inferSelect;

/** Who reads the list: the owner's view (archived ones too) or a booking role's. */
export interface RoomReader {
  /** Holds `scheduling.setup.manage`: any branch, archived rooms too. */
  setup: boolean;
  /** The branch ids the member holds a role in; null: every branch (a clinic-wide role). */
  branches: ReadonlySet<string> | null;
}

@Injectable()
export class RoomsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(BOOKINGS_PORT) private readonly bookings: BookingsPort,
  ) {}

  /** Each room's bookings today (the branch's zone) and in the future (A-04-05). */
  readonly #use: RoomUseOf = async (tx, branchId, ids) => {
    const zone = (await findBranch(tx, branchId)).timeZone;
    const today = dayBounds(todayIn(zone, this.clock), zone);
    return this.bookings.roomUse(tx, ids, { from: today.start, to: today.end });
  };

  /** Before an archive (A-04-05, gap 33): its future bookings and the types that use it. */
  archivePreview(scope: RequestScope, id: string): Promise<RoomArchivePreview> {
    return this.tenants.run(scope, async (tx) => {
      // A read (a support session's transaction is read-only): no row lock.
      const [row] = await tx.select().from(room).where(eq(room.id, id));
      if (!row) throw new NotFoundException();
      const use = await this.#use(tx, row.branchId, [id]);
      return {
        futureCount: use.get(id)?.futureCount ?? 0,
        typeNames: (await typeNamesOf(tx, [id])).get(id) ?? [],
      };
    });
  }

  list(
    scope: RequestScope,
    reader: RoomReader,
    branchId: string,
    archived: boolean,
  ): Promise<RoomList> {
    if (archived && !reader.setup) throw new ApiError(403, 'forbidden');
    // Checked before the lookup, so a scoped member cannot tell the clinic's branch ids apart.
    const held = reader.setup ? null : reader.branches;
    if (held !== null && !held.has(branchId)) throw new ApiError(403, 'branch_not_held');
    return this.tenants.run(scope, async (tx) => {
      await findBranch(tx, branchId);
      return roomList(this.#use, tx, branchId, archived, held);
    });
  }

  create(scope: RequestScope, input: CreateRoomRequest, requestId: string): Promise<Room> {
    const name = cleanName(input.name);
    const key = checkedKey(name);
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      const home = await findBranch(tx, input.branchId);
      if (home.archivedAt) throw new ApiError(409, 'branch_archived');
      await assertNameFree(tx, input.branchId, key, null);
      const at = this.clock.now();
      const [row] = await tx
        .insert(room)
        .values({
          tenantId: scope.tenantId,
          branchId: input.branchId,
          name,
          nameKey: key,
          kind: input.kind,
          position: await nextPosition(tx, input.branchId),
          createdBy: scope.userId,
          updatedBy: scope.userId,
          createdAt: at,
          updatedAt: at,
        })
        .returning();
      if (!row) throw new Error('room not written');
      await auditSetup(tx, scope, 'scheduling.room.created', row.id, requestId, {
        branchId: row.branchId,
        kind: row.kind,
      });
      return roomView(this.#use, tx, row);
    });
  }

  update(
    scope: RequestScope,
    id: string,
    input: UpdateRoomRequest,
    requestId: string,
  ): Promise<Room> {
    const name = input.name === undefined ? undefined : cleanName(input.name);
    const key = name === undefined ? undefined : checkedKey(name);
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      const current = await findRoom(tx, id);
      await assertFresh(tx, current, input.expectedUpdatedAt);
      const changed: string[] = [];
      if (name !== undefined && name !== current.name) changed.push('name');
      if (input.kind !== undefined && input.kind !== current.kind) changed.push('kind');
      if (changed.length === 0) return roomView(this.#use, tx, current);
      if (key !== undefined && key !== current.nameKey && current.archivedAt === null) {
        await assertNameFree(tx, current.branchId, key, current.id);
      }
      const [row] = await tx
        .update(room)
        .set({
          ...(changed.includes('name') && name !== undefined && key !== undefined
            ? { name, nameKey: key }
            : {}),
          ...(changed.includes('kind') && input.kind ? { kind: input.kind } : {}),
          updatedBy: scope.userId,
          updatedAt: nextStamp(this.clock.now(), current.updatedAt),
        })
        .where(eq(room.id, id))
        .returning();
      if (!row) throw new NotFoundException();
      await auditSetup(tx, scope, 'scheduling.room.edited', row.id, requestId, { changed });
      return roomView(this.#use, tx, row);
    });
  }

  order(scope: RequestScope, input: RoomOrderRequest, requestId: string): Promise<RoomList> {
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      await findBranch(tx, input.branchId);
      const active = await tx
        .select()
        .from(room)
        .where(and(eq(room.branchId, input.branchId), isNull(room.archivedAt)));
      const ids = new Set(active.map((r) => r.id));
      if (
        new Set(input.ids).size !== input.ids.length ||
        input.ids.length !== ids.size ||
        input.ids.some((rid) => !ids.has(rid))
      ) {
        throw new ApiError(409, 'order_changed');
      }
      const byId = new Map(active.map((r) => [r.id, r]));
      let moved = 0;
      for (const [position, rid] of input.ids.entries()) {
        const row = byId.get(rid);
        if (!row || row.position === position) continue;
        await tx
          .update(room)
          .set({
            position,
            updatedBy: scope.userId,
            updatedAt: nextStamp(this.clock.now(), row.updatedAt),
          })
          .where(eq(room.id, rid));
        moved += 1;
      }
      if (moved > 0) {
        await auditSetup(tx, scope, 'scheduling.rooms.ordered', input.branchId, requestId, {
          moved,
        });
      }
      return roomList(this.#use, tx, input.branchId, false);
    });
  }

  archive(scope: RequestScope, id: string, expected: string, requestId: string): Promise<Room> {
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      const current = await findRoom(tx, id);
      if (current.archivedAt) throw new ApiError(409, 'already_archived');
      await assertFresh(tx, current, expected);
      const moving = { branchId: current.branchId, memberId: null };
      const before = await this.bookings.needsMoving(tx, moving);
      const at = nextStamp(this.clock.now(), current.updatedAt);
      const [row] = await tx
        .update(room)
        .set({ archivedAt: at, updatedBy: scope.userId, updatedAt: at })
        .where(eq(room.id, id))
        .returning();
      if (!row) throw new NotFoundException();
      await auditSetup(tx, scope, 'scheduling.room.archived', row.id, requestId, {
        branchId: row.branchId,
      });
      const after = await this.bookings.needsMoving(tx, moving);
      return {
        ...(await roomView(this.#use, tx, row)),
        movedToNeedsMoving: added(before, after).length,
      };
    });
  }

  restore(scope: RequestScope, id: string, expected: string, requestId: string): Promise<Room> {
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      const current = await findRoom(tx, id);
      if (!current.archivedAt) throw new ApiError(409, 'not_archived');
      await assertFresh(tx, current, expected);
      const home = await findBranch(tx, current.branchId);
      if (home.archivedAt) throw new ApiError(409, 'branch_archived');
      await assertNameFree(tx, current.branchId, current.nameKey, current.id);
      const [row] = await tx
        .update(room)
        .set({
          archivedAt: null,
          position: await nextPosition(tx, current.branchId),
          updatedBy: scope.userId,
          updatedAt: nextStamp(this.clock.now(), current.updatedAt),
        })
        .where(eq(room.id, id))
        .returning();
      if (!row) throw new NotFoundException();
      await auditSetup(tx, scope, 'scheduling.room.restored', row.id, requestId, {
        branchId: row.branchId,
      });
      return roomView(this.#use, tx, row);
    });
  }
}

async function findBranch(tx: Tx, id: string): Promise<typeof branch.$inferSelect> {
  const [row] = await tx.select().from(branch).where(eq(branch.id, id));
  if (!row) throw new NotFoundException();
  return row;
}

async function findRoom(tx: Tx, id: string): Promise<RoomRow> {
  const [row] = await tx.select().from(room).where(eq(room.id, id)).for('update');
  if (!row) throw new NotFoundException();
  return row;
}

/** 409 `name_taken` (with the holder's name) when an active room of the branch has the key. */
async function assertNameFree(
  tx: Tx,
  branchId: string,
  key: string,
  self: string | null,
): Promise<void> {
  const [holder] = await tx
    .select({ name: room.name })
    .from(room)
    .where(
      and(
        eq(room.branchId, branchId),
        eq(room.nameKey, key),
        isNull(room.archivedAt),
        self ? ne(room.id, self) : undefined,
      ),
    );
  if (holder) throw ApiError.nameTaken(holder.name);
}

/** After the branch's active rooms. */
async function nextPosition(tx: Tx, branchId: string): Promise<number> {
  const [row] = await tx
    .select({ next: sql<number>`coalesce(max(${room.position}) + 1, 0)::int` })
    .from(room)
    .where(and(eq(room.branchId, branchId), isNull(room.archivedAt)));
  return row?.next ?? 0;
}

/** The active types that use each of `roomIds`, by name. */
async function typeNamesOf(tx: Tx, roomIds: readonly string[]): Promise<Map<string, string[]>> {
  const names = new Map<string, string[]>();
  if (roomIds.length === 0) return names;
  const rows = await tx
    .select({ roomId: appointmentTypeRoom.roomId, name: appointmentType.name })
    .from(appointmentTypeRoom)
    .innerJoin(
      appointmentType,
      and(
        eq(appointmentType.tenantId, appointmentTypeRoom.tenantId),
        eq(appointmentType.id, appointmentTypeRoom.typeId),
      ),
    )
    .where(
      and(inArray(appointmentTypeRoom.roomId, [...roomIds]), isNull(appointmentType.archivedAt)),
    );
  for (const r of rows) names.set(r.roomId, [...(names.get(r.roomId) ?? []), r.name]);
  for (const list of names.values()) list.sort(byName);
  return names;
}

/** A branch's rooms in order: active ones by position, then archived ones by position. */
async function branchRooms(tx: Tx, branchId: string): Promise<RoomRow[]> {
  const rows = await tx
    .select()
    .from(room)
    .where(eq(room.branchId, branchId))
    .orderBy(asc(room.position), asc(room.createdAt), asc(room.id));
  return [...rows.filter((r) => r.archivedAt === null), ...rows.filter((r) => r.archivedAt)];
}

type RoomUse = Map<string, { todayCount: number; futureCount: number }>;
type RoomUseOf = (tx: Tx, branchId: string, ids: readonly string[]) => Promise<RoomUse>;

function toRoom(row: RoomRow, order: number, typeNames: string[], use: RoomUse): Room {
  return {
    id: row.id,
    branchId: row.branchId,
    name: row.name,
    kind: row.kind,
    order,
    typeNames,
    todayCount: use.get(row.id)?.todayCount ?? 0,
    futureCount: use.get(row.id)?.futureCount ?? 0,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** `held`: the branches a scoped booking role reads (their counts only); null: every branch. */
async function roomList(
  useOf: RoomUseOf,
  tx: Tx,
  branchId: string,
  archived: boolean,
  held: ReadonlySet<string> | null = null,
): Promise<RoomList> {
  const all = await branchRooms(tx, branchId);
  const shown = all.filter((r) => archived || r.archivedAt === null);
  const typeNames = await typeNamesOf(
    tx,
    shown.map((r) => r.id),
  );
  const use = await useOf(
    tx,
    branchId,
    shown.map((r) => r.id),
  );
  const counts = await tx
    .select({
      branchId: room.branchId,
      active: sql<number>`count(*) filter (where ${room.archivedAt} is null)::int`,
      archived: sql<number>`count(*) filter (where ${room.archivedAt} is not null)::int`,
    })
    .from(room)
    .groupBy(room.branchId)
    .orderBy(asc(room.branchId));
  return {
    items: shown.map((r) => toRoom(r, all.indexOf(r), typeNames.get(r.id) ?? [], use)),
    countsByBranch: held === null ? counts : counts.filter((c) => held.has(c.branchId)),
  };
}

/** One room as the lists show it (its rank among its branch's rooms). */
async function roomView(useOf: RoomUseOf, tx: Tx, row: RoomRow): Promise<Room> {
  const all = await branchRooms(tx, row.branchId);
  const order = all.findIndex((r) => r.id === row.id);
  const typeNames = await typeNamesOf(tx, [row.id]);
  const use = await useOf(tx, row.branchId, [row.id]);
  return toRoom(row, Math.max(order, 0), typeNames.get(row.id) ?? [], use);
}
