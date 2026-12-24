// «الشاشات» (spec A-05 criteria 19, 29, 30, 37, 45; slice A-05-06): the owner's screens of a
// branch (`queue.setup.manage` there; 404 elsewhere, and for a screen revoked or of another
// clinic): list, add, change (409 `stale`, `name_taken`), pair with the TV's code, revoke; and
// the reception's test (`queue.manage`, 409 `screen_offline`). Pairing counts wrong codes on the
// screen in a 10-minute window (5, then 423 `code_locked`) and across the clinic (20); the code
// itself is checked and spent on the auth path (identity's ScreenDevices), the screen row then
// takes the token's hash. Audit rows hold ids and keys only, never a name or a code. Every change
// tells the staff channel (`screens`) so the board's strip and «الشاشات» refetch.
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  type CreateQueueScreen,
  type PairQueueScreen,
  type QueueScreen,
  type QueueScreenList,
  type QueueScreenResult,
  SCREEN_RULES,
  type TestQueueScreen,
  type UpdateQueueScreen,
} from '@shifa/contracts';
import {
  type AuditEventName,
  auditEvent,
  queueScreen,
  queueVoiceScreen,
  type Tx,
  voicePackInUse,
} from '@shifa/db';
import { and, eq, gt, isNull, ne, sql, sum } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { ScreenDevices } from '../identity/index.ts';
import { ScreenChannels, screenSignal, signal } from '../realtime/index.ts';
import { activeRooms, branchDoctors } from '../scheduling/index.ts';
import { assertBoard, type Who } from './access.ts';
import { branchZone } from './day.ts';
import { liveScreen, liveScreens, reachable, type ScreenRow, screensOf } from './screens-store.ts';
import { branchSound } from './voice-heard.ts';
import { speaksOnPairing, writePairedVoice } from './voice-pairing.ts';
import { loadVoice } from './voice-state.ts';

const WINDOW_MS = SCREEN_RULES.codeMinutes * 60_000;

type Selection = Pick<CreateQueueScreen, 'showBy' | 'memberIds' | 'roomIds'>;

/** 400 at the list that does not fit `showBy` (required, or not allowed). */
function checkSelection(s: Selection): { memberIds: string[]; roomIds: string[] } {
  const [want, other] = s.showBy === 'doctor' ? ['memberIds', 'roomIds'] : ['roomIds', 'memberIds'];
  const issues: { path: string; code: 'custom'; reason: 'show_by' }[] = [];
  if (s[want as keyof Selection] === undefined) {
    issues.push({ path: `body.${want}`, code: 'custom', reason: 'show_by' });
  }
  if (s[other as keyof Selection] !== undefined) {
    issues.push({ path: `body.${other}`, code: 'custom', reason: 'show_by' });
  }
  if (issues.length > 0) throw new RequestValidationError(issues);
  return s.showBy === 'doctor'
    ? { memberIds: s.memberIds ?? [], roomIds: [] }
    : { memberIds: [], roomIds: s.roomIds ?? [] };
}

/** 409 `no_pack`, `voice_off` or `muted`; quiet time does not refuse a test. */
async function assertAudible(tx: Tx, branchId: string, now: Date): Promise<void> {
  if ((await voicePackInUse(tx)) === null) throw new ApiError(409, 'no_pack');
  const voice = await loadVoice(tx, branchId, now);
  if (voice === null) throw new ApiError(409, 'voice_off');
  if (voice.mutedUntil !== null) throw new ApiError(409, 'muted');
}

@Injectable()
export class ScreensService {
  /** Wrong or expired codes are logged with the screen's id (never the code). */
  readonly #log = new Logger('Screens');

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ScreenDevices) private readonly devices: ScreenDevices,
    @Inject(ScreenChannels) private readonly channels: ScreenChannels,
  ) {}

  list(who: Who, branchId: string): Promise<QueueScreenList> {
    return this.tenants.run(who.scope, async (tx) => {
      await this.#branch(tx, who, branchId);
      const now = this.clock.now();
      const sound = await branchSound(tx, branchId, now);
      return { items: await screensOf(tx, await liveScreens(tx, branchId), now, sound) };
    });
  }

  create(who: Who, body: CreateQueueScreen, requestId: string): Promise<QueueScreenResult> {
    const items = checkSelection(body);
    return this.tenants.run(who.scope, async (tx) => {
      await this.#branch(tx, who, body.branchId);
      await this.#items(tx, body.branchId, items);
      await this.#nameFree(tx, body.branchId, body.name, null);
      const now = this.clock.now();
      const [row] = await tx
        .insert(queueScreen)
        .values({
          tenantId: who.scope.tenantId,
          branchId: body.branchId,
          name: body.name,
          showBy: body.showBy,
          ...items,
          createdBy: who.scope.userId,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing()
        .returning();
      if (!row) throw ApiError.nameTaken(body.name);
      await this.#changed(tx, who, row, 'queue.screen_added', requestId, { showBy: row.showBy });
      return { screen: await this.#one(tx, row) };
    });
  }

  update(
    who: Who,
    id: string,
    body: UpdateQueueScreen,
    requestId: string,
  ): Promise<QueueScreenResult> {
    const items = checkSelection(body);
    return this.tenants.run(who.scope, async (tx) => {
      const row = await this.#screen(tx, who, id);
      if (row.updatedAt.toISOString() !== new Date(body.expectedUpdatedAt).toISOString()) {
        throw ApiError.stale({ updatedAt: row.updatedAt.toISOString(), updatedByName: null });
      }
      await this.#items(tx, row.branchId, items);
      await this.#nameFree(tx, row.branchId, body.name, row.id);
      const [saved] = await tx
        .update(queueScreen)
        .set({ name: body.name, showBy: body.showBy, ...items, updatedAt: this.#stamp(row) })
        .where(eq(queueScreen.id, row.id))
        .returning();
      if (!saved) throw new NotFoundException();
      await this.#changed(tx, who, saved, 'queue.screen_changed', requestId, {
        showBy: saved.showBy,
      });
      // Calls it did not show until now are not held against its sound.
      await tx
        .update(queueVoiceScreen)
        .set({ speaksSince: this.clock.now() })
        .where(eq(queueVoiceScreen.screenId, saved.id));
      // The TV shows something else now.
      await screenSignal(tx, who.scope.tenantId, saved.tokenHash ? [saved.id] : [], {
        kind: 'screen',
        version: 0,
      });
      return { screen: await this.#one(tx, saved) };
    });
  }

  async pair(
    who: Who,
    id: string,
    body: PairQueueScreen,
    requestId: string,
  ): Promise<QueueScreenResult> {
    // One transaction: the clinic's pairings one at a time (security review 1), the screen
    // locked, the locks checked, the attempt counted as wrong before the code is checked, and
    // given back only when the code was right. Parallel guesses cannot pass the limits, and a
    // success does not wipe the count.
    const outcome = await this.tenants.run(who.scope, async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${who.scope.tenantId}, 7307))`,
      );
      const row = await this.#screen(tx, who, id, true);
      await this.#notLocked(tx, row);
      const now = this.clock.now();
      const fresh =
        !row.pairWindowStart || now.getTime() - row.pairWindowStart.getTime() >= WINDOW_MS;
      const failures = fresh ? 1 : row.pairFailures + 1;
      await tx
        .update(queueScreen)
        .set({ pairFailures: failures, pairWindowStart: fresh ? now : row.pairWindowStart })
        .where(eq(queueScreen.id, row.id));
      // On the auth path (another pool): the code is spent there only when it is right.
      // The token names the screen as stored (lower-case), never the path's spelling (review 4).
      const minted = this.devices.mint(who.scope.tenantId, row.id);
      const claim = await this.devices.claim(body.code, minted.token);
      if (claim === 'invalid' || claim === 'expired') {
        this.#log.warn({ screenId: row.id, outcome: claim, failures }, 'screen pairing refused');
        return { refused: claim, left: Math.max(0, SCREEN_RULES.attempts - failures) };
      }
      const speaks = await speaksOnPairing(tx, row);
      const [saved] = await tx
        .update(queueScreen)
        .set({
          tokenHash: minted.secretHash,
          pairedAt: now,
          deviceKind: claim.deviceKind,
          pairFailures: row.pairFailures,
          pairWindowStart: row.pairWindowStart,
          lastSeenAt: null,
          lastSeenLive: false,
          updatedAt: this.#stamp(row),
        })
        .where(eq(queueScreen.id, row.id))
        .returning();
      if (!saved) throw new NotFoundException();
      await writePairedVoice(tx, saved, speaks, now);
      await this.#changed(tx, who, saved, 'queue.screen_paired', requestId, {
        deviceKind: claim.deviceKind,
      });
      return { screen: await this.#one(tx, saved), replaced: row.tokenHash !== null };
    });
    if ('screen' in outcome) {
      // A re-pair: the old TV's socket ends now, not when its token does.
      if (outcome.replaced) await this.channels.disconnect(id);
      return { screen: outcome.screen };
    }
    if (outcome.refused === 'expired') throw new ApiError(410, 'code_expired');
    if (outcome.left === 0) throw new ApiError(423, 'code_locked');
    throw ApiError.codeInvalid(outcome.left);
  }

  async revoke(who: Who, id: string, requestId: string): Promise<void> {
    await this.tenants.run(who.scope, async (tx) => {
      const row = await this.#screen(tx, who, id, true);
      const [saved] = await tx
        .update(queueScreen)
        .set({ revokedAt: this.clock.now(), updatedAt: this.#stamp(row) })
        .where(eq(queueScreen.id, row.id))
        .returning();
      if (!saved) throw new NotFoundException();
      await this.#changed(tx, who, saved, 'queue.screen_revoked', requestId, {});
    });
    // After the commit: the TV's connections end at once (best effort; tokens end in 5 min).
    await this.channels.disconnect(id);
  }

  /**
   * «اختبار الشاشة», or with `sound` «اختبار الصوت» (A-10-03): reception (`queue.manage` in the
   * screen's branch). It is no call: nothing is written, so no log or total holds it.
   */
  test(who: Who, id: string, { sound }: TestQueueScreen): Promise<void> {
    return this.tenants.run(who.scope, async (tx) => {
      const row = await liveScreen(tx, id);
      if (!row) throw new NotFoundException();
      const { here } = who.permissions.rolesGranting(who.principal, 'queue.manage', row.branchId);
      if (here.length === 0) throw new NotFoundException();
      if (sound) await assertBoard(tx, who, row.branchId);
      const now = this.clock.now();
      if (!reachable(row, now)) throw new ApiError(409, 'screen_offline');
      if (sound) await assertAudible(tx, row.branchId, now);
      await screenSignal(tx, who.scope.tenantId, [row.id], {
        kind: 'test',
        ...(sound ? { sound } : {}),
      });
    });
  }

  /** The branch where the member sets up screens (404 elsewhere). */
  async #branch(tx: Tx, who: Who, branchId: string): Promise<void> {
    const { here } = who.permissions.rolesGranting(who.principal, 'queue.setup.manage', branchId);
    if (here.length === 0) throw new NotFoundException();
    await branchZone(tx, branchId);
  }

  /** A live screen of a branch where the member sets up screens (404 otherwise). */
  async #screen(tx: Tx, who: Who, id: string, lock = false): Promise<ScreenRow> {
    const row = await liveScreen(tx, id, lock);
    if (!row) throw new NotFoundException();
    await this.#branch(tx, who, row.branchId);
    return row;
  }

  /** Every doctor or room shown is a doctor or an active room of the branch (404 otherwise). */
  async #items(
    tx: Tx,
    branchId: string,
    items: { memberIds: string[]; roomIds: string[] },
  ): Promise<void> {
    if (items.memberIds.length > 0) {
      const doctors = new Set((await branchDoctors(tx, branchId)).map((d) => d.memberId));
      if (!items.memberIds.every((id) => doctors.has(id))) throw new NotFoundException();
    }
    if (items.roomIds.length > 0) {
      const rooms = new Set((await activeRooms(tx, branchId)).map((r) => r.id));
      if (!items.roomIds.every((id) => rooms.has(id))) throw new NotFoundException();
    }
  }

  async #nameFree(tx: Tx, branchId: string, name: string, self: string | null): Promise<void> {
    const [taken] = await tx
      .select({ name: queueScreen.name })
      .from(queueScreen)
      .where(
        and(
          eq(queueScreen.branchId, branchId),
          isNull(queueScreen.revokedAt),
          sql`lower(${queueScreen.name}) = lower(${name})`,
          self === null ? undefined : ne(queueScreen.id, self),
        ),
      );
    if (taken) throw ApiError.nameTaken(taken.name);
  }

  /** 423 `code_locked`: 5 wrong codes on the screen, or 20 across the clinic, in the window. */
  async #notLocked(tx: Tx, row: ScreenRow): Promise<void> {
    const now = this.clock.now();
    const since = new Date(now.getTime() - WINDOW_MS);
    const open = row.pairWindowStart !== null && row.pairWindowStart > since;
    if (open && row.pairFailures >= SCREEN_RULES.attempts) throw new ApiError(423, 'code_locked');
    const [clinic] = await tx
      .select({ n: sum(queueScreen.pairFailures) })
      .from(queueScreen)
      .where(gt(queueScreen.pairWindowStart, since));
    if (Number(clinic?.n ?? 0) >= SCREEN_RULES.clinicAttempts) {
      throw new ApiError(423, 'code_locked');
    }
  }

  /** A change's `updated_at`: now, or just after the last one, so it always moves on. */
  #stamp(row: ScreenRow): Date {
    const now = this.clock.now();
    return now > row.updatedAt ? now : new Date(row.updatedAt.getTime() + 1);
  }

  async #one(tx: Tx, row: ScreenRow): Promise<QueueScreen> {
    const now = this.clock.now();
    const [screen] = await screensOf(tx, [row], now, await branchSound(tx, row.branchId, now));
    if (!screen) throw new Error('screen not built');
    return screen;
  }

  /** The audit row (ids and keys) and the staff channel's `screens` signal. */
  async #changed(
    tx: Tx,
    who: Who,
    row: ScreenRow,
    event: AuditEventName,
    requestId: string,
    data: Record<string, string>,
  ): Promise<void> {
    await tx.insert(auditEvent).values({
      tenantId: who.scope.tenantId,
      actorId: who.scope.userId,
      targetId: row.id,
      event,
      requestId,
      data: { branchId: row.branchId, ...data },
    });
    await signal(tx, who.scope.tenantId, row.branchId, {
      kind: 'screens',
      // Milliseconds: every change moves `updated_at` on (#stamp), so versions never repeat.
      version: row.updatedAt.getTime(),
    });
  }
}
