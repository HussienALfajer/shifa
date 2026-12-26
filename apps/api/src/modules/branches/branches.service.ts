// Branches (A-01b criteria 4, 9, 12; PLT-03, PLT-04). Every call runs in the scope the guard
// checked (TenantDb) and writes its audit row in the same transaction. Archiving locks the
// clinic's active branches, so two archives at once cannot leave none; members left without an
// active branch in their roles hold nothing here any more, and their sessions in this clinic end
// through identity (as deactivation does). Creating or restoring a branch stays within the
// clinic's branch limit (A-02 criterion 4, 409 `limit_reached`). A-02-06: a branch's optional city
// and area, checked by the places module (`branch.place_changed`, ids only). A-04-02: its IANA
// zone (`branch.time_zone_changed`, the zone keys), who saved it last, and the edit's optional
// `expectedUpdatedAt` (409 `stale`). A-11a-02: its place, landmark and phone for patients
// (public-place.ts).
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type ArchiveBranchPreview,
  type Branch,
  type BranchList,
  type CreateBranchRequest,
  DEFAULT_TIME_ZONE,
  normalisePhone,
  type StaleChange,
  type UpdateBranchRequest,
} from '@shifa/contracts';
import {
  type AuditEventName,
  auditEvent,
  branch,
  membership,
  roleAssignment,
  type Tx,
} from '@shifa/db';
import { and, asc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { ClinicLimits } from '../entitlements/index.ts';
import { MemberAccounts } from '../identity/index.ts';
import { branchPlaces, nextBranchPlace } from '../places/index.ts';
import { MemberConnections } from '../realtime/index.ts';
import { recordGauges } from '../usage/index.ts';
import { placeAdded, placeChanged, publicColumns, publicFields } from './public-place.ts';

type BranchRow = typeof branch.$inferSelect;

const archivedError = () => new ApiError(409, 'branch_archived');

@Injectable()
export class BranchesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(MemberAccounts) private readonly accounts: MemberAccounts,
    @Inject(ClinicLimits) private readonly limits: ClinicLimits,
    @Inject(MemberConnections) private readonly connections: MemberConnections,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  list(scope: RequestScope): Promise<BranchList> {
    return this.tenants.run(scope, async (tx) => {
      const rows = await tx.select().from(branch).orderBy(asc(branch.createdAt), asc(branch.id));
      const counts = await memberCounts(tx);
      const placeOf = await branchPlaces(tx, rows);
      const publicOf = await publicFields(tx, rows);
      const view = (row: BranchRow) =>
        toBranch(row, counts.get(row.id) ?? 0, { ...placeOf(row), ...publicOf(row) });
      return {
        active: rows.filter((r) => r.archivedAt === null).map(view),
        archived: rows.filter((r) => r.archivedAt !== null).map(view),
      };
    });
  }

  create(scope: RequestScope, input: CreateBranchRequest, requestId: string): Promise<Branch> {
    const phone = phoneOf(input.phone);
    return this.tenants.run(scope, async (tx) => {
      // A-02 criterion 4: within the branch limit, under the clinic's limits lock.
      await this.limits.lock(tx);
      await this.limits.assertRoom(tx, scope.tenantId, 'limits.branches');
      const place = await nextBranchPlace(tx, null, input);
      const [row] = await tx
        .insert(branch)
        .values({
          tenantId: scope.tenantId,
          name: input.name.trim(),
          address: input.address?.trim() ?? null,
          phone: phone ?? null,
          cityId: place?.cityId ?? null,
          areaId: place?.areaId ?? null,
          timeZone: input.timeZone ?? DEFAULT_TIME_ZONE,
          updatedBy: scope.userId,
        })
        .returning();
      if (!row) throw new Error('branch not written');
      await audit(tx, scope, 'branch.created', row.id, requestId);
      await recordGauges(tx, this.clock.now());
      if (row.cityId) await auditPlace(tx, scope, row, requestId);
      await placeAdded(tx, scope, row, this.clock.now());
      return branchView(tx, row);
    });
  }

  update(
    scope: RequestScope,
    id: string,
    input: UpdateBranchRequest,
    requestId: string,
  ): Promise<Branch> {
    const phone = phoneOf(input.phone);
    const shown = publicColumns(input, phoneOf(input.publicPhone, 'body.publicPhone'));
    return this.tenants.run(scope, async (tx) => {
      const current = await find(tx, id, { lock: true });
      if (current.archivedAt) throw archivedError();
      // A-04-02: the form's stamp (optional for earlier forms); 409 `stale` after another save.
      if (
        input.expectedUpdatedAt !== undefined &&
        current.updatedAt.getTime() !== Date.parse(input.expectedUpdatedAt)
      ) {
        throw ApiError.stale(await staleChange(tx, current));
      }
      // A-02-06: the city and area it is left with (an archived one only if it holds it already).
      const place = await nextBranchPlace(tx, current, input);
      const moved =
        place !== undefined && (place.cityId !== current.cityId || place.areaId !== current.areaId);
      // A-04-02: the zone, audited apart (keys only).
      const zoned = input.timeZone !== undefined && input.timeZone !== current.timeZone;
      // Nothing given: nothing changes and nothing is audited.
      const { name, address, pin, landmark, publicPhone } = input;
      const given = [name, address, input.phone, pin, landmark, publicPhone];
      const details = given.some((v) => v !== undefined);
      if (!details && !moved && !zoned) return branchView(tx, current);
      const [row] = await tx
        .update(branch)
        .set({
          ...(input.name === undefined ? {} : { name: input.name.trim() }),
          ...(input.address === undefined ? {} : { address: input.address?.trim() ?? null }),
          ...(phone === undefined ? {} : { phone }),
          ...shown,
          ...(moved ? { cityId: place.cityId, areaId: place.areaId } : {}),
          ...(zoned ? { timeZone: input.timeZone } : {}),
          updatedBy: scope.userId,
          updatedAt: nextStamp(this.clock.now(), current.updatedAt),
        })
        .where(eq(branch.id, id))
        .returning();
      if (!row) throw new NotFoundException();
      if (details) {
        await audit(tx, scope, 'branch.renamed', row.id, requestId, {
          name: input.name !== undefined,
          address: input.address !== undefined,
          phone: input.phone !== undefined,
          ...(pin === undefined ? {} : { pin: true }),
          ...(landmark === undefined ? {} : { landmark: true }),
          ...(publicPhone === undefined ? {} : { publicPhone: true }),
        });
      }
      await placeChanged(tx, scope, current, row, this.clock.now());
      if (moved) await auditPlace(tx, scope, row, requestId);
      if (zoned) {
        await audit(tx, scope, 'branch.time_zone_changed', row.id, requestId, {
          from: current.timeZone,
          to: row.timeZone,
        });
      }
      return branchView(tx, row);
    });
  }

  preview(scope: RequestScope, id: string): Promise<ArchiveBranchPreview> {
    return this.tenants.run(scope, async (tx) => {
      const row = await find(tx, id);
      if (row.archivedAt) throw archivedError();
      const active = await activeBranchIds(tx, { lock: false });
      const members = await strandedBy(tx, id);
      return {
        lastBranch: active.length === 1 && active[0] === id,
        members: members.map((m) => ({ id: m.id, name: m.name })),
      };
    });
  }

  /**
   * OD-105: the branch returns to switchers and role pickers, which read `archived_at`; its role
   * assignments were never deleted, so they stand again. Sessions the archive ended stay ended.
   */
  restore(scope: RequestScope, id: string, requestId: string): Promise<Branch> {
    return this.tenants.run(scope, async (tx) => {
      // The limits lock before the branch's row lock (the order every add of the clinic takes).
      await this.limits.lock(tx);
      const current = await find(tx, id, { lock: true });
      if (!current.archivedAt) throw new ApiError(409, 'branch_not_archived');
      await this.limits.assertRoom(tx, scope.tenantId, 'limits.branches');
      const [row] = await tx
        .update(branch)
        .set({
          archivedAt: null,
          updatedBy: scope.userId,
          updatedAt: nextStamp(this.clock.now(), current.updatedAt),
        })
        .where(eq(branch.id, id))
        .returning();
      if (!row) throw new NotFoundException();
      await audit(tx, scope, 'branch.restored', row.id, requestId);
      await placeAdded(tx, scope, row, this.clock.now());
      await recordGauges(tx, this.clock.now());
      return branchView(tx, row);
    });
  }

  async archive(scope: RequestScope, id: string, requestId: string): Promise<Branch> {
    const by = { actorId: scope.userId, requestId };
    const { view, left } = await this.tenants.run(scope, async (tx) => {
      // Locks every active branch of the clinic: concurrent archives wait for this one.
      const active = await activeBranchIds(tx, { lock: true });
      const current = await find(tx, id);
      if (current.archivedAt) throw archivedError();
      if (active.length === 1 && active[0] === id) throw new ApiError(409, 'last_branch');
      const stranded = await strandedBy(tx, id);
      const [row] = await tx
        .update(branch)
        .set({
          archivedAt: new Date(),
          updatedBy: scope.userId,
          updatedAt: nextStamp(this.clock.now(), current.updatedAt),
        })
        .where(and(eq(branch.id, id), isNull(branch.archivedAt)))
        .returning();
      if (!row) throw new ConflictException();
      await audit(tx, scope, 'branch.archived', row.id, requestId, {
        sessionsEnded: stranded.length,
      });
      await recordGauges(tx, this.clock.now());
      // Each auth step commits on its own: a failure here rolls back the archive and its row,
      // but sessions already ended stay ended (fails safe; the owner can archive again).
      for (const member of stranded) {
        if (member.userId)
          await this.accounts.endSessionsInClinic(member.userId, scope.tenantId, by);
      }
      return { view: await branchView(tx, row), left: stranded.map((member) => member.id) };
    });
    await this.connections.end(left);
    return view;
  }
}

/** `undefined`: not given; `null`: cleared; else E.164 (400 on `path` when invalid). */
function phoneOf(input: string | null | undefined, path = 'body.phone'): string | null | undefined {
  if (input === undefined || input === null) return input;
  const phone = normalisePhone(input);
  if (!phone.ok) throw new RequestValidationError([{ path, code: 'invalid_format' }]);
  return phone.e164;
}

async function find(tx: Tx, id: string, { lock = false } = {}): Promise<BranchRow> {
  const query = tx.select().from(branch).where(eq(branch.id, id));
  const [row] = lock ? await query.for('update') : await query;
  if (!row) throw new NotFoundException();
  return row;
}

async function activeBranchIds(tx: Tx, { lock }: { lock: boolean }): Promise<string[]> {
  const query = tx
    .select({ id: branch.id })
    .from(branch)
    .where(isNull(branch.archivedAt))
    .orderBy(asc(branch.id));
  const rows = lock ? await query.for('update') : await query;
  return rows.map((r) => r.id);
}

/** Active members with a role in `branchId`, no tenant-wide role and no other active branch. */
async function strandedBy(
  tx: Tx,
  branchId: string,
): Promise<{ id: string; name: string; userId: string | null }[]> {
  const { rows } = await tx.execute<{ id: string; name: string; user_id: string | null }>(sql`
    select m.id, m.display_name as name, m.user_id
      from membership m
     where m.status = 'active'
       and exists (select 1 from role_assignment ra
                    where ra.membership_id = m.id and ra.branch_id = ${branchId})
       and not exists (select 1 from role_assignment ra
                         left join branch b on b.tenant_id = ra.tenant_id and b.id = ra.branch_id
                        where ra.membership_id = m.id
                          and (ra.branch_id is null
                               or (ra.branch_id <> ${branchId} and b.archived_at is null)))
     order by m.display_name, m.id`);
  return rows.map((r) => ({ id: r.id, name: r.name, userId: r.user_id }));
}

/** Active members per branch, by their branch-scoped roles. */
async function memberCounts(tx: Tx): Promise<Map<string, number>> {
  const rows = await tx
    .select({
      branchId: roleAssignment.branchId,
      count: sql<number>`count(distinct ${membership.id})::int`,
    })
    .from(roleAssignment)
    .innerJoin(
      membership,
      and(
        eq(membership.tenantId, roleAssignment.tenantId),
        eq(membership.id, roleAssignment.membershipId),
      ),
    )
    .where(and(isNotNull(roleAssignment.branchId), eq(membership.status, 'active')))
    .groupBy(roleAssignment.branchId);
  return new Map(rows.flatMap((r) => (r.branchId ? [[r.branchId, r.count] as const] : [])));
}

function toBranch(
  row: BranchRow,
  memberCount: number,
  place: Pick<Branch, 'city' | 'area' | 'pin' | 'landmark' | 'publicPhone' | 'placeCheck'>,
): Branch {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    phone: row.phone,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    memberCount,
    ...place,
    timeZone: row.timeZone,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** A save time after `previous`, so a stamp read before always differs (409 `stale`). */
function nextStamp(now: Date, previous: Date): Date {
  return new Date(Math.max(now.getTime(), previous.getTime() + 1));
}

/** Who saved the branch last and when (409 `stale`); no name for a save before A-04-02. */
async function staleChange(tx: Tx, row: BranchRow): Promise<StaleChange> {
  const [member] = row.updatedBy
    ? await tx
        .select({ name: membership.displayName })
        .from(membership)
        .where(eq(membership.userId, row.updatedBy))
    : [];
  return { updatedAt: row.updatedAt.toISOString(), updatedByName: member?.name ?? null };
}

/** One branch with its member count and place, read in `tx`. */
async function branchView(tx: Tx, row: BranchRow): Promise<Branch> {
  const placeOf = await branchPlaces(tx, [row]);
  const publicOf = await publicFields(tx, [row]);
  const members = (await memberCounts(tx)).get(row.id) ?? 0;
  return toBranch(row, members, { ...placeOf(row), ...publicOf(row) });
}

/** `branch.place_changed`: the city and area the branch now holds (ids only, null when none). */
function auditPlace(tx: Tx, scope: RequestScope, row: BranchRow, requestId: string) {
  return audit(tx, scope, 'branch.place_changed', row.id, requestId, {
    cityId: row.cityId,
    areaId: row.areaId,
  });
}

/** One row in the clinic: actor, branch, request; `data` only booleans, counts and place ids. */
async function audit(
  tx: Tx,
  scope: RequestScope,
  event: AuditEventName,
  targetId: string,
  requestId: string,
  data: Record<string, boolean | number | string | null> = {},
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId,
    event,
    requestId,
    data,
  });
}
