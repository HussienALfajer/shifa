// A clinic's public address changed by the platform (spec A-11a criteria 7, 44; ADR-0063): the old one
// leads to the new for 12 months and is never given to another clinic; the clinic may have it back.
// The reason stays on the address it took away, where no clinic reads it; the audit row names the
// clinic alone.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  addressProblem,
  type ChangeAddressRequest,
  type ClinicPublicAddress,
  cleanAddress,
  PUBLIC_RULES,
} from '@shifa/contracts';
import { type PlatformDb, type PlatformTx, publicAddress, tenant } from '@shifa/db';
import { desc, eq, sql } from 'drizzle-orm';
import type { Principal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { BOOKING_WEB_URL } from './site-origin.ts';

export const PUBLIC_PAGE_PLATFORM_DB = Symbol('PUBLIC_PAGE_PLATFORM_DB');

type AddressRow = typeof publicAddress.$inferSelect;

const viewOf = (rows: readonly AddressRow[], site: string): ClinicPublicAddress => ({
  address: rows.find((r) => r.redirectsUntil === null)?.address ?? null,
  site,
  redirectsUntil:
    rows.find((r) => r.redirectsUntil !== null)?.redirectsUntil?.toISOString() ?? null,
  version: rows.find((r) => r.redirectsUntil === null)?.version ?? 0,
});

async function rowsOf(tx: PlatformTx, clinicId: string): Promise<AddressRow[]> {
  const [clinic] = await tx.select({ id: tenant.id }).from(tenant).where(eq(tenant.id, clinicId));
  if (!clinic) throw new NotFoundException();
  return tx
    .select()
    .from(publicAddress)
    .where(eq(publicAddress.clinicId, clinicId))
    .orderBy(desc(publicAddress.changedAt), desc(publicAddress.createdAt));
}

@Injectable()
export class ClinicAddressService {
  constructor(
    @Inject(PUBLIC_PAGE_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(BOOKING_WEB_URL) private readonly site: string,
  ) {}

  read({ userId }: Principal, clinicId: string, requestId: string): Promise<ClinicPublicAddress> {
    return this.platformDb.withPlatformAdmin(
      { actorId: userId, event: 'clinic.address_viewed', requestId, targetId: clinicId },
      async (tx) => viewOf(await rowsOf(tx, clinicId), this.site),
    );
  }

  change(
    { userId }: Principal,
    clinicId: string,
    { commandId, expectVersion, address: typed, reason }: ChangeAddressRequest,
    requestId: string,
  ): Promise<ClinicPublicAddress> {
    return this.platformDb.withPlatformAdmin(
      { actorId: userId, event: 'clinic.address_changed', requestId, targetId: clinicId },
      async (tx) => {
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtext('public_address'), hashtext(${clinicId}))`,
        );
        const rows = await rowsOf(tx, clinicId);
        if (rows.some((r) => r.commandId === commandId)) return viewOf(rows, this.site);
        const current = rows.find((r) => r.redirectsUntil === null);
        if (!current) throw new ApiError(409, 'not_published');
        if (current.version !== expectVersion) throw new ApiError(409, 'stale');
        const address = cleanAddress(typed);
        const problem = addressProblem(address);
        if (problem || address === current.address) {
          throw new RequestValidationError([
            { path: 'body.address', code: 'custom', reason: problem ?? 'nothing_changed' },
          ]);
        }
        const now = this.clock.now();
        const until = new Date(now);
        until.setUTCMonth(until.getUTCMonth() + PUBLIC_RULES.redirectMonths);
        await tx
          .update(publicAddress)
          .set({ redirectsUntil: until, changedAt: now, changeReason: reason })
          .where(eq(publicAddress.address, current.address));
        const version = current.version + 1;
        const old = rows.find((r) => r.address === address);
        if (old) {
          await tx
            .update(publicAddress)
            .set({ redirectsUntil: null, changedAt: null, changeReason: null, commandId, version })
            .where(eq(publicAddress.address, address));
        } else {
          const added = await tx
            .insert(publicAddress)
            .values({ address, clinicId, commandId, version })
            .onConflictDoNothing({ target: publicAddress.address })
            .returning({ address: publicAddress.address });
          if (added.length === 0) throw new ApiError(409, 'address_taken');
        }
        return viewOf(await rowsOf(tx, clinicId), this.site);
      },
    );
  }
}
