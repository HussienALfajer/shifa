// The paired TV's reads (spec A-05 criteria 17, 19; slice A-05-06): its device token is checked
// by signature first (identity's ScreenDevices: only a token the API minted names a clinic), then
// in that clinic the screen must still be live and hold the token's secret hash (constant-time),
// else 401 `screen_revoked` (revoked, or re-paired with another TV). The read records the TV as
// seen (and whether it holds a socket) at most every 10 s, unless that changed. A device scope
// carries no person: nothing here writes an audit row or reads a chart for anyone to see.
import { timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { ScreenRealtimeToken, ScreenState } from '@shifa/contracts';
import { queueScreen, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { deviceScope, type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { ScreenDevices } from '../identity/index.ts';
import { ScreenChannels } from '../realtime/index.ts';
import { readScreen } from './screen-read.ts';
import { liveScreen, type ScreenRow } from './screens-store.ts';

const SEEN_EVERY_MS = 10_000;

const sameHash = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

@Injectable()
export class ScreenDeviceService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ScreenDevices) private readonly devices: ScreenDevices,
    @Inject(ScreenChannels) private readonly channels: ScreenChannels,
  ) {}

  /** The screen's numbers; the TV counts as seen now. */
  state(token: string | undefined, live: boolean): Promise<ScreenState> {
    return this.#run(token, async (tx, scope, row) => {
      const now = this.clock.now();
      const stale = !row.lastSeenAt || now.getTime() - row.lastSeenAt.getTime() >= SEEN_EVERY_MS;
      if (stale || row.lastSeenLive !== live) {
        await tx
          .update(queueScreen)
          .set({ lastSeenAt: now, lastSeenLive: live })
          .where(eq(queueScreen.id, row.id));
      }
      return readScreen(tx, scope.tenantId, row, now);
    });
  }

  /** The screen's channel token (503 without Centrifugo). */
  realtimeToken(token: string | undefined): Promise<ScreenRealtimeToken> {
    return this.#run(token, (_tx, scope, row) =>
      Promise.resolve(this.channels.token(scope.tenantId, row.id)),
    );
  }

  async #run<T>(
    token: string | undefined,
    fn: (tx: Tx, scope: RequestScope, row: ScreenRow) => Promise<T>,
  ): Promise<T> {
    const verified = token === undefined ? null : this.devices.verify(token);
    if (!verified) throw new UnauthorizedException();
    const lookup = deviceScope({ tenantId: verified.tenantId, branchId: null });
    const row = await this.tenants.run(lookup, (tx) => liveScreen(tx, verified.screenId));
    if (!row?.tokenHash || !sameHash(row.tokenHash, verified.secretHash)) {
      throw new ApiError(401, 'screen_revoked');
    }
    const scope = deviceScope({ tenantId: verified.tenantId, branchId: row.branchId });
    return this.tenants.run(scope, async (tx) => {
      // Checked again inside the work's transaction: a revoke that committed meanwhile wins.
      const again = await liveScreen(tx, row.id);
      if (!again?.tokenHash || !sameHash(again.tokenHash, verified.secretHash)) {
        throw new ApiError(401, 'screen_revoked');
      }
      return fn(tx, scope, again);
    });
  }
}
