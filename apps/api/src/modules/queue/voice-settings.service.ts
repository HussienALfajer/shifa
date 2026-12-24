// «الصوت» and «كتم الصوت» (spec A-10 criteria 2, 3, 25–28, 36, 41; slice A-10-03).
// * The settings: `queue.setup.manage` in the branch (404 elsewhere; a support session reads). One
//   document, saved whole against the `updatedAt` it was read at (409 `stale` with the document
//   now), a branch's saves one at a time (a transaction advisory lock). Voice cannot be switched on
//   before a pack is published (409 `no_pack`). A room or screen left out of a save keeps what it
//   had.
// * The mute: `queue.manage`, for a while or the rest of the branch's day; it ends by itself. It is
//   not part of the document, so muting never makes the owner's open page stale.
// Both tell every paired screen (`voice`) and the staff channel (`screens`) in the transaction. The
// audit rows hold ids, keys, counts and times only.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  isVoicePhrase,
  type MuteQueueVoice,
  type QueueVoice,
  type SaveQueueVoice,
  type ValidationIssue,
  type ValidationIssueReason,
  type VoiceMute,
  voicePeriods,
} from '@shifa/contracts';
import {
  type AuditEventName,
  auditEvent,
  queueVoice,
  queueVoiceRoom,
  queueVoiceScreen,
  type Tx,
  voicePackInUse,
} from '@shifa/db';
import { eq, inArray, sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { screenSignal, signal } from '../realtime/index.ts';
import { activeRooms, dayBounds, todayIn } from '../scheduling/index.ts';
import { assertBoard, type Who } from './access.ts';
import { branchZone } from './day.ts';
import { pairedScreenIds } from './screens-store.ts';
import { voiceDocument } from './voice-document.ts';
import { loadVoice, type Player, playersOf, voiceRow } from './voice-state.ts';

const AUDIT_CHANGES = 10;

const issue = (path: string, reason: ValidationIssueReason): ValidationIssue => ({
  path: `body.${path}`,
  code: 'custom',
  reason,
});

@Injectable()
export class VoiceSettingsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** The document with its sounds from one moment. */
  read(who: Who, branchId: string): Promise<QueueVoice> {
    return this.tenants.read(who.scope, async (tx) => {
      await this.#branch(tx, who, branchId);
      return this.#document(tx, who, branchId, this.clock.now());
    });
  }

  save(who: Who, body: SaveQueueVoice, requestId: string): Promise<QueueVoice> {
    const { branchId } = body;
    return this.tenants.run(who.scope, async (tx) => {
      await this.#branch(tx, who, branchId);
      await this.#lock(tx, who, branchId);
      const now = this.clock.now();
      const last = (await voiceRow(tx, branchId))?.savedAt ?? null;
      const expected = body.expectedUpdatedAt === null ? null : Date.parse(body.expectedUpdatedAt);
      if (expected !== (last?.getTime() ?? null)) {
        const error = ApiError.stale({
          updatedAt: (last ?? now).toISOString(),
          updatedByName: null,
        });
        error.figures = { voice: (await this.#document(tx, who, branchId, now)).settings };
        throw error;
      }
      const rooms = new Map((await activeRooms(tx, branchId)).map((r) => [r.id, r.name]));
      const players = new Map(
        (await playersOf(tx, branchId)).map((p) => [p.screen?.id ?? null, p]),
      );
      checkBody(body, rooms, players);
      if (body.enabled && (await voicePackInUse(tx)) === null) throw new ApiError(409, 'no_pack');

      // Always after the last save, so `updatedAt` moves on with every one.
      const at = new Date(Math.max(now.getTime(), last === null ? 0 : last.getTime() + 1));
      const { tenantId, userId } = who.scope;
      const set = {
        enabled: body.enabled,
        times: body.times,
        volume: body.volume,
        periods: body.periods,
        savedBy: userId,
        savedAt: at,
      };
      await tx
        .insert(queueVoice)
        .values({ tenantId, branchId, ...set })
        .onConflictDoUpdate({ target: [queueVoice.tenantId, queueVoice.branchId], set });
      const said = new Map(
        (
          await tx
            .select({ roomId: queueVoiceRoom.roomId, phraseKey: queueVoiceRoom.phraseKey })
            .from(queueVoiceRoom)
            .where(inArray(queueVoiceRoom.roomId, [...rooms.keys()]))
        ).map((r) => [r.roomId, r.phraseKey]),
      );
      for (const { roomId, phraseKey } of body.rooms) {
        const room = { phraseKey, roomName: rooms.get(roomId) ?? '', setBy: userId, setAt: at };
        await tx
          .insert(queueVoiceRoom)
          .values({ tenantId, roomId, ...room })
          .onConflictDoUpdate({
            target: [queueVoiceRoom.tenantId, queueVoiceRoom.roomId],
            set: room,
          });
      }
      for (const { screenId, speaks, correction } of body.screens) {
        const was = players.get(screenId);
        // Calls made while it only showed them are not held against it.
        const since = speaks && !was?.speaks ? { speaksSince: at } : {};
        // What was only worked out stays so when it is sent back as read: the window of a branch
        // without a screen must stop speaking once one is paired, and speak again without it.
        const kept = was?.chosen === false && was.speaks === speaks;
        const set = { speaks: kept ? null : speaks, correction, ...since };
        await tx
          .insert(queueVoiceScreen)
          .values({ tenantId, branchId, screenId, ...set })
          .onConflictDoUpdate({
            target: [
              queueVoiceScreen.tenantId,
              queueVoiceScreen.branchId,
              queueVoiceScreen.screenId,
            ],
            set,
          });
      }
      const phrased = body.rooms.filter((r) => (said.get(r.roomId) ?? null) !== r.phraseKey);
      const heard = body.screens.filter((s) => {
        const was = players.get(s.screenId);
        return was?.speaks !== s.speaks || was.correction !== s.correction;
      });
      await this.#changed(tx, who, branchId, at, 'queue.voice_settings_changed', requestId, {
        enabled: body.enabled,
        times: body.times,
        volume: body.volume,
        periods: body.periods.map((p) => `${p.from}-${p.to} ${String(p.volume ?? 'silent')}`),
        rooms: phrased.length,
        screens: heard.length,
        // Which, by id: an audit row holds 1 kB, so the first of them.
        changed: [
          ...heard.map(
            (s) =>
              `${s.screenId ?? 'window'} ${s.speaks ? 'speaks' : 'shows'} ${String(s.correction)}`,
          ),
          ...phrased.map((r) => `${r.roomId} ${r.phraseKey ?? 'none'}`),
        ].slice(0, AUDIT_CHANGES),
      });
      return this.#document(tx, who, branchId, now);
    });
  }

  mute(who: Who, body: MuteQueueVoice, requestId: string): Promise<VoiceMute> {
    const { branchId } = body;
    return this.tenants.run(who.scope, async (tx) => {
      await assertBoard(tx, who, branchId);
      const zone = await branchZone(tx, branchId);
      await this.#lock(tx, who, branchId);
      const now = this.clock.now();
      const voice = await loadVoice(tx, branchId, now);
      if (voice === null) throw new ApiError(409, 'voice_off');
      if (body.off) {
        if (voice.mutedUntil !== null) {
          await tx
            .update(queueVoice)
            .set({ mutedUntil: null, mutedBy: null })
            .where(eq(queueVoice.branchId, branchId));
          await this.#changed(tx, who, branchId, now, 'queue.voice_unmuted', requestId, {});
        }
        return { mutedUntil: null, mutedByName: null };
      }
      const until =
        body.minutes === undefined
          ? dayBounds(todayIn(zone, { now: () => now }), zone).end
          : new Date(now.getTime() + body.minutes * 60_000);
      const { userId } = who.scope;
      await tx
        .update(queueVoice)
        .set({ mutedUntil: until, mutedBy: userId })
        .where(eq(queueVoice.branchId, branchId));
      await this.#changed(tx, who, branchId, now, 'queue.voice_muted', requestId, {
        until: until.toISOString(),
      });
      const names = await namesByUser(tx, [userId]);
      return { mutedUntil: until.toISOString(), mutedByName: names.get(userId) ?? null };
    });
  }

  /** The branch where the member sets the voice up (404 elsewhere). */
  async #branch(tx: Tx, who: Who, branchId: string): Promise<void> {
    const { here } = who.permissions.rolesGranting(who.principal, 'queue.setup.manage', branchId);
    if (here.length === 0) throw new NotFoundException();
    await branchZone(tx, branchId);
  }

  async #lock(tx: Tx, who: Who, branchId: string): Promise<void> {
    const name = `shifa.queue_voice:${who.scope.tenantId}:${branchId.toLowerCase()}`;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${name}, 0))`);
  }

  #document(tx: Tx, who: Who, branchId: string, now: Date): Promise<QueueVoice> {
    return voiceDocument(tx, branchId, now, !who.principal.support);
  }

  async #changed(
    tx: Tx,
    who: Who,
    branchId: string,
    at: Date,
    event: AuditEventName,
    requestId: string,
    data: Record<string, string | number | boolean | readonly string[]>,
  ): Promise<void> {
    const { tenantId, userId } = who.scope;
    await tx.insert(auditEvent).values({
      tenantId,
      actorId: userId,
      targetId: branchId,
      event,
      requestId,
      data: { branchId, ...data },
    });
    const version = at.getTime();
    await screenSignal(tx, tenantId, await pairedScreenIds(tx, branchId), {
      kind: 'voice',
      version,
    });
    await signal(tx, tenantId, branchId, { kind: 'screens', version });
  }
}

/** 400 with the reason at each field that does not fit the branch or the rules. */
function checkBody(
  body: SaveQueueVoice,
  rooms: ReadonlyMap<string, string>,
  players: ReadonlyMap<string | null, Player>,
): void {
  const issues = [
    ...voicePeriods(body.periods).map((p) => issue(`periods.${String(p.index)}`, p.reason)),
    ...body.rooms.flatMap((r, i) => [
      ...(rooms.has(r.roomId) ? [] : [issue(`rooms.${String(i)}.roomId`, 'unknown_room')]),
      ...(r.phraseKey === null || isVoicePhrase(r.phraseKey)
        ? []
        : [issue(`rooms.${String(i)}.phraseKey`, 'unknown_phrase')]),
    ]),
    ...body.screens.flatMap((s, i) =>
      players.has(s.screenId) ? [] : [issue(`screens.${String(i)}.screenId`, 'unknown_screen')],
    ),
  ];
  if (issues.length > 0) throw new RequestValidationError(issues);
}
