// Branches' places on the public pages (spec A-11a criterion 50, gap 21; the screen contract's
// `A11VerifyQueue`): what was found right last beside what the clinic changed, and the answer. The
// change shows to patients meanwhile; one sent back carries a note to the owner. A branch's id is
// the item's id. The audit names the branch alone.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { CheckPlaceRequest, PlaceReview } from '@shifa/contracts';
import { branchPlaceCheck, city, type PlatformDb, type PlatformTx, tenant } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { Principal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { SupportDirectory } from '../identity/index.ts';
import { alreadyDecided } from './decisions.service.ts';
import { VERIFICATION_PLATFORM_DB } from './tokens.ts';

@Injectable()
export class PlacesService {
  constructor(
    @Inject(VERIFICATION_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(SupportDirectory) private readonly directory: SupportDirectory,
  ) {}

  read({ userId }: Principal, id: string, requestId: string): Promise<PlaceReview> {
    return this.platformDb.withPlatformAdmin(
      { actorId: userId, event: 'place.viewed', requestId, targetId: id },
      async (tx) => viewOf(await one(tx, id)),
    );
  }

  async check(
    { userId }: Principal,
    id: string,
    { commandId, expectVersion, ok, note }: CheckPlaceRequest,
    requestId: string,
  ): Promise<PlaceReview> {
    const name = await this.directory.nameOf(userId);
    return this.platformDb.withPlatformAdmin(
      {
        actorId: userId,
        event: ok ? 'place.checked' : 'place.returned',
        requestId,
        targetId: id,
      },
      async (tx) => {
        const [{ check }] = [await one(tx, id, true)];
        if (check.lastCommandId === commandId) return viewOf(await one(tx, id));
        if (check.state !== 'waiting') throw alreadyDecided(check);
        // The clinic changed it again since it was read.
        if (check.version !== expectVersion) throw new ApiError(409, 'stale');
        await tx
          .update(branchPlaceCheck)
          .set({
            state: ok ? 'checked' : 'returned',
            note: ok ? null : (note ?? null),
            ...(ok ? { checkedPlace: check.place } : {}),
            decidedAt: this.clock.now(),
            decidedBy: userId,
            decidedByName: name,
            version: check.version + 1,
            lastCommandId: commandId,
          })
          .where(eq(branchPlaceCheck.branchId, id));
        return viewOf(await one(tx, id));
      },
    );
  }
}

type PlaceRow = Awaited<ReturnType<typeof one>>;

async function one(tx: PlatformTx, id: string, locked = false) {
  if (locked) {
    await tx
      .select({ id: branchPlaceCheck.branchId })
      .from(branchPlaceCheck)
      .where(eq(branchPlaceCheck.branchId, id))
      .for('update');
  }
  const [row] = await tx
    .select({ check: branchPlaceCheck, clinic: tenant.name, city: city.name })
    .from(branchPlaceCheck)
    .leftJoin(tenant, eq(tenant.id, branchPlaceCheck.tenantId))
    .leftJoin(city, eq(city.id, branchPlaceCheck.cityId))
    .where(eq(branchPlaceCheck.branchId, id));
  if (!row) throw new NotFoundException();
  return row;
}

const viewOf = ({ check, clinic, city: town }: PlaceRow): PlaceReview => ({
  id: check.branchId,
  state: check.state,
  clinic: clinic ?? '',
  branch: check.branchName,
  city: town,
  before: check.checkedPlace,
  after: check.place,
  changedAt: check.changedAt.toISOString(),
  changedBy: check.changedByName,
  note: check.note,
  decided: check.decidedAt && {
    at: check.decidedAt.toISOString(),
    byName: check.decidedByName,
  },
  version: check.version,
});
