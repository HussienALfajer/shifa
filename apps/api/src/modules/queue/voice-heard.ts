// Whether the calls were heard (spec A-10 criteria 21, 22, 24, 32, 40, 42; slice A-10-03): today's
// calls of a branch with what each screen did, a call's confirmation with its cause, since when a
// screen has been silent, and the board's view of the screens' sound. Numbers and places only: no
// read here touches a chart.
import {
  type CallConfirm,
  type CallConfirmState,
  type CallResult,
  HEARD_OUTCOMES,
  type QueueTodayVoice,
  type SoundState,
  VOICE_SOUND_RULES,
} from '@shifa/contracts';
import {
  membership,
  queueCall,
  queueCallResult,
  queueOccurrence,
  queueScreen,
  room,
  type Tx,
} from '@shifa/db';
import { and, asc, desc, eq, gte, inArray } from 'drizzle-orm';
import { namesByUser } from '../appointments/index.ts';
import { addDays, dayBounds, todayIn } from '../scheduling/index.ts';
import { branchZone } from './day.ts';
import { QUEUE_DAYS_BACK, reachable } from './screens-store.ts';
import {
  audible,
  type BranchVoice,
  type Destination,
  loadVoice,
  type Player,
  screenVoiceOf,
  shows,
  soundOf,
  speakersOf,
  windowOpen,
} from './voice-state.ts';

const CONFIRM_MS = VOICE_SOUND_RULES.confirmSeconds * 1000;

export interface HeardCall extends Destination {
  id: string;
  ticketNumber: number;
  at: Date;
  kind: 'call' | 'recall';
  undoneAt: Date | null;
  voice: (typeof queueCall.$inferSelect)['voice'];
}

export interface DayCall extends HeardCall {
  roomName: string | null;
  doctorName: string;
  calledBy: string;
}

/** Each call's results, by call id, in the order they came. */
export async function resultsOf(
  tx: Tx,
  callIds: readonly string[],
): Promise<Map<string, CallResult[]>> {
  const out = new Map<string, CallResult[]>();
  if (callIds.length === 0) return out;
  const rows = await tx
    .select({
      callId: queueCallResult.callId,
      screenId: queueCallResult.screenId,
      screenName: queueScreen.name,
      result: queueCallResult.result,
      reason: queueCallResult.reason,
      at: queueCallResult.at,
    })
    .from(queueCallResult)
    .leftJoin(
      queueScreen,
      and(
        eq(queueScreen.tenantId, queueCallResult.tenantId),
        eq(queueScreen.id, queueCallResult.screenId),
      ),
    )
    .where(inArray(queueCallResult.callId, [...callIds]))
    .orderBy(asc(queueCallResult.at), asc(queueCallResult.id));
  for (const { callId, at, ...r } of rows) {
    out.set(callId, [...(out.get(callId) ?? []), { ...r, at: at.toISOString() }]);
  }
  return out;
}

/** The branch's calls of today in its zone, the undone too, newest first. */
export async function todaysCalls(tx: Tx, branchId: string, now: Date): Promise<DayCall[]> {
  const zone = await branchZone(tx, branchId);
  const today = todayIn(zone, { now: () => now });
  const { start } = dayBounds(today, zone);
  return tx
    .select({
      id: queueCall.id,
      memberId: queueOccurrence.memberId,
      roomId: queueCall.roomId,
      ticketNumber: queueCall.ticketNumber,
      at: queueCall.at,
      kind: queueCall.kind,
      undoneAt: queueCall.undoneAt,
      voice: queueCall.voice,
      roomName: room.name,
      doctorName: membership.displayName,
      calledBy: queueCall.calledBy,
    })
    .from(queueCall)
    .innerJoin(
      queueOccurrence,
      and(
        eq(queueOccurrence.tenantId, queueCall.tenantId),
        eq(queueOccurrence.id, queueCall.queueId),
      ),
    )
    .innerJoin(
      membership,
      and(
        eq(membership.tenantId, queueOccurrence.tenantId),
        eq(membership.id, queueOccurrence.memberId),
      ),
    )
    .leftJoin(room, and(eq(room.tenantId, queueCall.tenantId), eq(room.id, queueCall.roomId)))
    .where(
      and(
        eq(queueOccurrence.branchId, branchId),
        gte(queueOccurrence.queueDate, addDays(today, -QUEUE_DAYS_BACK)),
        gte(queueCall.at, start),
      ),
    )
    .orderBy(desc(queueCall.at), desc(queueCall.id));
}

const heard = (r: CallResult) => HEARD_OUTCOMES.includes(r.result);
/** Silence that was asked for: no fault of the screen's. */
const EXCUSED = new Set<CallResult['reason']>(['quiet', 'muted', 'voice_off', 'undone']);

/** Whether a call was heard, ought to have been, or may still be. */
export function heardState(
  call: Pick<HeardCall, 'at' | 'voice' | 'undoneAt'>,
  results: readonly CallResult[],
  now: Date,
): CallConfirmState {
  if (results.some(heard)) return 'heard';
  if (call.voice !== 'due' || call.undoneAt !== null) return 'not_expected';
  const tried = results.filter((r) => r.reason !== 'show_only');
  if (tried.length > 0 && tried.every((r) => EXCUSED.has(r.reason))) return 'not_expected';
  return now.getTime() < call.at.getTime() + CONFIRM_MS ? 'waiting' : 'unconfirmed';
}

/** A screen reads by itself; the window only says how its sound is. */
const online = (player: Player, now: Date): boolean =>
  player.screen ? reachable(player.screen, now) : windowOpen(player, now);

/** The confirmation of the call that brought the patient into the room. */
export function confirmOf(voice: BranchVoice, call: HeardCall, results: CallResult[]): CallConfirm {
  const { now } = voice;
  const confirmBy = new Date(call.at.getTime() + CONFIRM_MS).toISOString();
  const speakers = speakersOf(voice, call);
  const made = heardState(call, results, now);
  const state = made !== 'heard' && speakers.length === 0 ? 'not_expected' : made;
  if (state !== 'unconfirmed') return { state, results, confirmBy, cause: null };
  const there = speakers.filter((p) => online(p, now));
  const cause =
    there.length === 0
      ? 'offline'
      : there.some((p) => p.sound === 'blocked')
        ? 'blocked'
        : 'no_answer';
  return { state, results, confirmBy, cause };
}

/** The first call a screen ought to have said and did not, since the last one heard from it. */
export function silentSince(
  voice: BranchVoice,
  player: Player,
  calls: readonly HeardCall[],
  results: ReadonlyMap<string, readonly CallResult[]>,
): Date | null {
  if (!player.speaks || !audible(voice)) return null;
  const screenId = player.screen?.id ?? null;
  const from = player.since?.getTime() ?? 0;
  let first: Date | null = null;
  // Newest first, back to the last one heard.
  for (const call of calls) {
    if (call.at.getTime() < from) break;
    if (!shows(player.screen, call)) continue;
    const own = (results.get(call.id) ?? []).filter((r) => r.screenId === screenId);
    const state = heardState(call, own, voice.now);
    if (state === 'heard') break;
    if (state === 'unconfirmed') first = call.at;
  }
  return first;
}

/** The sound of a branch's screens and window, and what each did with a call. */
export interface BranchSound {
  voice: BranchVoice | null;
  soundOf: (screenId: string | null) => SoundState;
  resultOf: (callId: string, screenId: string) => CallResult | null;
}

/** `known`: the branch's voice when the caller has read it. */
export async function branchSound(
  tx: Tx,
  branchId: string,
  now: Date,
  known?: BranchVoice | null,
): Promise<BranchSound> {
  const voice = known === undefined ? await loadVoice(tx, branchId, now) : known;
  if (voice === null) {
    const off = soundOf(null, undefined, null);
    return { voice, soundOf: () => off, resultOf: () => null };
  }
  const calls = await todaysCalls(tx, branchId, now);
  const results = await resultsOf(
    tx,
    calls.map((c) => c.id),
  );
  return {
    voice,
    soundOf: (screenId) => {
      const player = voice.players.find((p) => (p.screen?.id ?? null) === screenId);
      return soundOf(voice, player, player ? silentSince(voice, player, calls, results) : null);
    },
    resultOf: (callId, screenId) =>
      results.get(callId)?.find((r) => r.screenId === screenId) ?? null,
  };
}

/** The board's own part (`QueueToday.voice`). */
export async function boardVoice(tx: Tx, sound: BranchSound): Promise<QueueTodayVoice> {
  const { voice } = sound;
  const names = await namesByUser(tx, [voice?.mutedBy ?? null]);
  return {
    enabled: voice !== null,
    mutedUntil: voice?.mutedUntil?.toISOString() ?? null,
    mutedByName: voice?.mutedBy ? (names.get(voice.mutedBy) ?? null) : null,
    windowSound: sound.soundOf(null),
    window: screenVoiceOf(voice, null),
  };
}
