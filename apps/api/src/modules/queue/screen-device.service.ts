// The paired TV's reads (spec A-05 criteria 17, 19; slice A-05-06): its device token is checked
// by signature first (identity's ScreenDevices: only a token the API minted names a clinic), then
// in that clinic the screen must still be live and hold the token's secret hash (constant-time),
// else 401 `screen_revoked` (revoked, or re-paired with another TV). The read records the TV as
// seen (and whether it holds a socket) at most every 10 s, unless that changed. A device scope
// carries no person: nothing here writes an audit row or reads a chart for anyone to see.
import { timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import type { ScreenRealtimeToken, ScreenState, ScreenVoiceReport } from '@shifa/contracts';
import { queueScreen, type ShifaDb, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { deviceScope, type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { ApiError } from '../../platform/errors.ts';
import { FixedWindows } from '../../platform/fixed-windows.ts';
import { CheckInCodes, ScreenDevices } from '../identity/index.ts';
import { ScreenChannels } from '../realtime/index.ts';
import { type NamedPlayList, playList } from '../voice/index.ts';
import { readScreen } from './screen-read.ts';
import { liveScreen, type ScreenRow } from './screens-store.ts';
import { VOICE_REPORT_LIMITS, writeReport } from './voice-results.ts';

const SEEN_EVERY_MS = 10_000;

const sameHash = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

@Injectable()
export class ScreenDeviceService {
  readonly #log = new Logger('Screens');
  readonly #reports = new FixedWindows(VOICE_REPORT_LIMITS.reports, VOICE_REPORT_LIMITS.windowMs);

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ScreenDevices) private readonly devices: ScreenDevices,
    @Inject(ScreenChannels) private readonly channels: ScreenChannels,
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
    @Inject(CheckInCodes) private readonly codes: CheckInCodes,
  ) {}

  /**
   * The screen's numbers; the TV counts as seen now. The mark is written in its own transaction,
   * then the numbers are read in one snapshot (a card's entries and calls from the same moment):
   * an update in a snapshot meeting a concurrent one (the screen edited or revoked) fails 40001.
   */
  async state(token: string | undefined, live: boolean): Promise<ScreenState> {
    const screen = await this.#screen(token);
    const now = this.clock.now();
    const seen = screen.row.lastSeenAt;
    const stale = !seen || now.getTime() - seen.getTime() >= SEEN_EVERY_MS;
    if (stale || screen.row.lastSeenLive !== live) {
      await this.#within(screen, 'run', async (tx, _scope, row) => {
        await tx
          .update(queueScreen)
          .set({ lastSeenAt: now, lastSeenLive: live })
          .where(eq(queueScreen.id, row.id));
      });
    }
    return this.#within(screen, 'read', (tx, scope, row) =>
      readScreen(tx, scope.tenantId, row, now, this.codes),
    );
  }

  /** The screen's channel token (503 without Centrifugo). */
  async realtimeToken(token: string | undefined): Promise<ScreenRealtimeToken> {
    return this.#within(await this.#screen(token), 'run', (_tx, scope, row) =>
      Promise.resolve(this.channels.token(scope.tenantId, row.id)),
    );
  }

  /** The voice clips the screen may play now, for a live token only (A-10-02). */
  async voiceClips(token: string | undefined): Promise<NamedPlayList> {
    await this.#screen(token);
    return playList(this.db);
  }

  /** What the screen did with the calls it shows, and its sound (A-10-03). */
  async report(token: string | undefined, body: ScreenVoiceReport): Promise<void> {
    const screen = await this.#screen(token);
    const now = this.clock.now();
    const wait = this.#reports.blocked(screen.row.id, now.getTime());
    if (wait !== null) throw ApiError.rateLimited(wait);
    this.#reports.add(screen.row.id, now.getTime());
    await this.#within(screen, 'run', async (tx, scope, row) => {
      const from = { tenantId: scope.tenantId, branchId: row.branchId, screen: row };
      const ignored = await writeReport(tx, from, body, now);
      if (ignored > 0) {
        this.#log.warn({ screenId: row.id, ignored }, 'voice results of unknown calls');
      }
    });
  }

  /** The token's live screen, else 401. */
  async #screen(token: string | undefined): Promise<CheckedScreen> {
    const verified = token === undefined ? null : this.devices.verify(token);
    if (!verified) throw new UnauthorizedException();
    const lookup = deviceScope({ tenantId: verified.tenantId, branchId: null });
    const row = await this.tenants.run(lookup, (tx) => liveScreen(tx, verified.screenId));
    if (!row?.tokenHash || !sameHash(row.tokenHash, verified.secretHash)) {
      throw new ApiError(401, 'screen_revoked');
    }
    const scope = deviceScope({ tenantId: verified.tenantId, branchId: row.branchId });
    return { secretHash: verified.secretHash, scope, row };
  }

  /** `fn` in the screen's scope (`read`: one snapshot), the token checked again first. */
  #within<T>(
    screen: CheckedScreen,
    mode: 'run' | 'read',
    fn: (tx: Tx, scope: RequestScope, row: ScreenRow) => Promise<T>,
  ): Promise<T> {
    const work = async (tx: Tx) => {
      // Checked again inside the work's transaction: a revoke that committed meanwhile wins.
      const again = await liveScreen(tx, screen.row.id);
      if (!again?.tokenHash || !sameHash(again.tokenHash, screen.secretHash)) {
        throw new ApiError(401, 'screen_revoked');
      }
      return fn(tx, screen.scope, again);
    };
    return mode === 'read'
      ? this.tenants.read(screen.scope, work)
      : this.tenants.run(screen.scope, work);
  }
}

interface CheckedScreen {
  secretHash: string;
  scope: RequestScope;
  row: ScreenRow;
}
