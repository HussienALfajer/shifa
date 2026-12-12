// The clinic's appointment types (spec A-04 criteria 3, 20, 24; slice A-04-02; contract rows of
// `A04Types`). Every call runs in the scope the guard checked (TenantDb); writes one at a time per
// clinic (lockSetup) with their audit row in the same transaction. A name is unique among the
// active types after folding. Doctors: all (`null`) or chosen doctor members; rooms: none or
// chosen rooms of any branch. A doctor or room the type already names may stay after it leaves
// (deactivated, archived); a newly named one must be active (400). Archived, never deleted; booked
// appointments keep their type. The use counts, the edit's `futureCount` and the limits preview
// are A-04-05's.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AppointmentType,
  AppointmentTypeList,
  AppointmentTypePreview,
  CreateAppointmentTypeRequest,
  StarterSet,
  TypePreviewRequest,
  UpdateAppointmentTypeRequest,
} from '@shifa/contracts';
import {
  appointmentType,
  appointmentTypeDoctor,
  appointmentTypeRoom,
  membership,
  room,
  type Tx,
} from '@shifa/db';
import { and, eq, inArray, isNull, ne } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { added, BOOKINGS_PORT, type BookingsPort, dryRun } from './bookings-port.ts';
import {
  assertFresh,
  auditSetup,
  byName,
  checkedKey,
  cleanName,
  lockSetup,
  nameKeyOf,
  nextStamp,
} from './setup-store.ts';
import { STARTER_TYPES } from './starter-sets.ts';
import { checkedLinks, linksOf, sameSet, writeLinks } from './type-links.ts';
import { typePreview } from './type-preview.ts';

type TypeRow = typeof appointmentType.$inferSelect;

/** The fields an edit compares, in the order an audit row names them. */
const FIELDS = [
  'name',
  'durationMinutes',
  'bufferMinutes',
  'colour',
  'doctorIds',
  'roomIds',
] as const;

@Injectable()
export class AppointmentTypesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(BOOKINGS_PORT) private readonly bookings: BookingsPort,
  ) {}

  /**
   * What removing doctors or rooms from a type would send to «مواعيد تحتاج نقلاً» (A-04-05, gap
   * 31): the links replaced in a savepoint rolled back; nothing is stored.
   */
  preview(
    scope: RequestScope,
    id: string,
    input: TypePreviewRequest,
  ): Promise<AppointmentTypePreview> {
    return this.tenants.run(scope, async (tx) => {
      const current = await findType(tx, id);
      const all = { branchId: null, memberId: null };
      const before = await this.bookings.needsMoving(tx, all);
      const after = await dryRun(tx, async (sp) => {
        const links = await linksOf(sp, current);
        const next = await checkedLinks(sp, links, {
          doctorIds: input.doctorIds,
          roomIds: input.roomIds,
        });
        await sp
          .update(appointmentType)
          .set({ allDoctors: next.doctorIds === null, updatedAt: new Date() })
          .where(eq(appointmentType.id, id));
        await writeLinks(sp, scope.tenantId, id, links, next);
        return this.bookings.needsMoving(sp, all);
      });
      const moved = added(before, after).filter((b) => b.causeRef === id);
      return typePreview(tx, moved, input);
    });
  }

  list(scope: RequestScope, setup: boolean, archived: boolean): Promise<AppointmentTypeList> {
    if (archived && !setup) throw new ApiError(403, 'forbidden');
    return this.tenants.run(scope, (tx) => typeList(this.bookings, tx, archived));
  }

  create(
    scope: RequestScope,
    input: CreateAppointmentTypeRequest,
    requestId: string,
  ): Promise<AppointmentType> {
    const name = cleanName(input.name);
    const key = checkedKey(name);
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      await assertNameFree(tx, key, null);
      const links = await checkedLinks(tx, { doctorIds: null, roomIds: [] }, input);
      const row = await insertType(tx, scope, this.clock.now(), {
        name,
        durationMinutes: input.durationMinutes,
        bufferMinutes: input.bufferMinutes,
        colour: input.colour,
        allDoctors: links.doctorIds === null,
      });
      await writeLinks(tx, scope.tenantId, row.id, { doctorIds: null, roomIds: [] }, links);
      await auditSetup(tx, scope, 'scheduling.type.created', row.id, requestId, {
        allDoctors: links.doctorIds === null,
        roomCount: links.roomIds.length,
      });
      return typeView(this.bookings, tx, row);
    });
  }

  /** Improvement 32: a specialty's set, only while the clinic has no type at all. */
  starter(scope: RequestScope, set: StarterSet, requestId: string): Promise<AppointmentTypeList> {
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      const [any] = await tx.select({ id: appointmentType.id }).from(appointmentType).limit(1);
      if (any) throw new ApiError(409, 'types_exist');
      const at = this.clock.now();
      for (const starter of STARTER_TYPES[set]) {
        const row = await insertType(tx, scope, at, { ...starter, allDoctors: true });
        await auditSetup(tx, scope, 'scheduling.type.created', row.id, requestId, {
          allDoctors: true,
          roomCount: 0,
          starter: set,
        });
      }
      return typeList(this.bookings, tx, false);
    });
  }

  update(
    scope: RequestScope,
    id: string,
    input: UpdateAppointmentTypeRequest,
    requestId: string,
  ): Promise<AppointmentType> {
    const name = input.name === undefined ? undefined : cleanName(input.name);
    const key = name === undefined ? undefined : checkedKey(name);
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      const current = await findType(tx, id);
      await assertFresh(tx, current, input.expectedUpdatedAt);
      const before = await linksOf(tx, current);
      const after = await checkedLinks(tx, before, {
        doctorIds: input.doctorIds === undefined ? before.doctorIds : input.doctorIds,
        roomIds: input.roomIds ?? before.roomIds,
      });
      const next = {
        name: name ?? current.name,
        durationMinutes: input.durationMinutes ?? current.durationMinutes,
        bufferMinutes: input.bufferMinutes ?? current.bufferMinutes,
        colour: input.colour ?? current.colour,
      };
      const changed = FIELDS.filter((field) => {
        if (field === 'doctorIds') return !sameSet(before.doctorIds, after.doctorIds);
        if (field === 'roomIds') return !sameSet(before.roomIds, after.roomIds);
        return next[field] !== current[field];
      });
      if (changed.length === 0) return typeView(this.bookings, tx, current);
      if (key !== undefined && key !== current.nameKey && current.archivedAt === null) {
        await assertNameFree(tx, key, current.id);
      }
      const [row] = await tx
        .update(appointmentType)
        .set({
          ...next,
          nameKey: key ?? current.nameKey,
          allDoctors: after.doctorIds === null,
          updatedBy: scope.userId,
          updatedAt: nextStamp(this.clock.now(), current.updatedAt),
        })
        .where(eq(appointmentType.id, id))
        .returning();
      if (!row) throw new NotFoundException();
      await writeLinks(tx, scope.tenantId, row.id, before, after);
      await auditSetup(tx, scope, 'scheduling.type.edited', row.id, requestId, {
        changed: [...changed],
      });
      return typeView(this.bookings, tx, row);
    });
  }

  archive(
    scope: RequestScope,
    id: string,
    expected: string,
    requestId: string,
  ): Promise<AppointmentType> {
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      const current = await findType(tx, id);
      if (current.archivedAt) throw new ApiError(409, 'already_archived');
      await assertFresh(tx, current, expected);
      const at = nextStamp(this.clock.now(), current.updatedAt);
      const [row] = await tx
        .update(appointmentType)
        .set({ archivedAt: at, updatedBy: scope.userId, updatedAt: at })
        .where(eq(appointmentType.id, id))
        .returning();
      if (!row) throw new NotFoundException();
      await auditSetup(tx, scope, 'scheduling.type.archived', row.id, requestId);
      return typeView(this.bookings, tx, row);
    });
  }

  restore(
    scope: RequestScope,
    id: string,
    expected: string,
    requestId: string,
  ): Promise<AppointmentType> {
    return this.tenants.run(scope, async (tx) => {
      await lockSetup(tx, scope.tenantId);
      const current = await findType(tx, id);
      if (!current.archivedAt) throw new ApiError(409, 'not_archived');
      await assertFresh(tx, current, expected);
      await assertNameFree(tx, current.nameKey, current.id);
      const [row] = await tx
        .update(appointmentType)
        .set({
          archivedAt: null,
          updatedBy: scope.userId,
          updatedAt: nextStamp(this.clock.now(), current.updatedAt),
        })
        .where(eq(appointmentType.id, id))
        .returning();
      if (!row) throw new NotFoundException();
      await auditSetup(tx, scope, 'scheduling.type.restored', row.id, requestId);
      return typeView(this.bookings, tx, row);
    });
  }
}

async function insertType(
  tx: Tx,
  scope: RequestScope,
  at: Date,
  fields: Pick<TypeRow, 'name' | 'durationMinutes' | 'bufferMinutes' | 'colour' | 'allDoctors'>,
): Promise<TypeRow> {
  const [row] = await tx
    .insert(appointmentType)
    .values({
      tenantId: scope.tenantId,
      ...fields,
      nameKey: nameKeyOf(fields.name),
      createdBy: scope.userId,
      updatedBy: scope.userId,
      createdAt: at,
      updatedAt: at,
    })
    .returning();
  if (!row) throw new Error('type not written');
  return row;
}

async function findType(tx: Tx, id: string): Promise<TypeRow> {
  const [row] = await tx
    .select()
    .from(appointmentType)
    .where(eq(appointmentType.id, id))
    .for('update');
  if (!row) throw new NotFoundException();
  return row;
}

async function assertNameFree(tx: Tx, key: string, self: string | null): Promise<void> {
  const [holder] = await tx
    .select({ name: appointmentType.name })
    .from(appointmentType)
    .where(
      and(
        eq(appointmentType.nameKey, key),
        isNull(appointmentType.archivedAt),
        self ? ne(appointmentType.id, self) : undefined,
      ),
    );
  if (holder) throw ApiError.nameTaken(holder.name);
}

/** The answers of `rows`, with their doctors and rooms named and their use (A-04-05). */
async function typeViews(
  bookings: BookingsPort,
  tx: Tx,
  rows: readonly TypeRow[],
): Promise<AppointmentType[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const use = await bookings.typeUse(tx, ids);
  const doctors = await tx
    .select({
      typeId: appointmentTypeDoctor.typeId,
      id: appointmentTypeDoctor.memberId,
      name: membership.displayName,
    })
    .from(appointmentTypeDoctor)
    .innerJoin(
      membership,
      and(
        eq(membership.tenantId, appointmentTypeDoctor.tenantId),
        eq(membership.id, appointmentTypeDoctor.memberId),
      ),
    )
    .where(inArray(appointmentTypeDoctor.typeId, ids));
  const rooms = await tx
    .select({
      typeId: appointmentTypeRoom.typeId,
      id: room.id,
      name: room.name,
      branchId: room.branchId,
    })
    .from(appointmentTypeRoom)
    .innerJoin(
      room,
      and(eq(room.tenantId, appointmentTypeRoom.tenantId), eq(room.id, appointmentTypeRoom.roomId)),
    )
    .where(inArray(appointmentTypeRoom.typeId, ids));
  return rows.map((row) => {
    const own = doctors
      .filter((d) => d.typeId === row.id)
      .sort((a, b) => byName(a.name, b.name) || a.id.localeCompare(b.id));
    const ownRooms = rooms
      .filter((r) => r.typeId === row.id)
      .sort((a, b) => byName(a.name, b.name) || a.id.localeCompare(b.id));
    return {
      id: row.id,
      name: row.name,
      durationMinutes: row.durationMinutes,
      bufferMinutes: row.bufferMinutes,
      colour: row.colour,
      doctorIds: row.allDoctors ? null : own.map((d) => d.id),
      doctorNames: row.allDoctors ? [] : own.map((d) => d.name),
      roomIds: ownRooms.map((r) => r.id),
      roomNames: ownRooms.map((r) => r.name),
      roomBranchIds: ownRooms.map((r) => r.branchId),
      usedCount: use.get(row.id)?.usedCount ?? 0,
      lastUsedAt: use.get(row.id)?.lastUsedAt?.toISOString() ?? null,
      futureCount: use.get(row.id)?.futureCount ?? 0,
      archivedAt: row.archivedAt?.toISOString() ?? null,
      updatedAt: row.updatedAt.toISOString(),
      defaultServiceId: row.defaultServiceId,
    };
  });
}

async function typeView(bookings: BookingsPort, tx: Tx, row: TypeRow): Promise<AppointmentType> {
  const [view] = await typeViews(bookings, tx, [row]);
  if (!view) throw new Error('type view missing');
  return view;
}

/** Active types by name, then (when asked) archived ones by name; the clinic's counts. */
async function typeList(
  bookings: BookingsPort,
  tx: Tx,
  archived: boolean,
): Promise<AppointmentTypeList> {
  const rows = await tx.select().from(appointmentType);
  const sorted = (list: TypeRow[]) =>
    list.sort((a, b) => byName(a.name, b.name) || a.id.localeCompare(b.id));
  const active = sorted(rows.filter((r) => r.archivedAt === null));
  const gone = sorted(rows.filter((r) => r.archivedAt !== null));
  return {
    items: await typeViews(bookings, tx, archived ? [...active, ...gone] : active),
    counts: { active: active.length, archived: gone.length },
  };
}
