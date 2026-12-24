// A branch's voice as it is at a moment (spec A-10 criteria 3, 22, 25, 26, 28, 30, 41; slice
// A-10-03), read in the caller's transaction (RLS): whether the branch calls by voice at all (its
// switch, the entitlement and a published pack), the volume now with its periods and mute, who
// speaks and what each last said of its sound, and each room's phrase. Every reader of the voice
// (the board, the screens, the log, the calls) asks here, so they never disagree.
// * Who speaks when the owner has not said: the screen paired first; the reception's own window
//   only while the branch has no paired screen.
import { createHash } from 'node:crypto';
import {
  correctedVolume,
  SCREEN_RULES,
  type ScreenVoice,
  type SoundState,
  VOICE_RULES,
  type VoicePeriod,
  voiceAt,
} from '@shifa/contracts';
import {
  queueVoice,
  queueVoiceRoom,
  queueVoiceScreen,
  room,
  type Tx,
  voicePackInUse,
} from '@shifa/db';
import { and, eq, isNotNull } from 'drizzle-orm';
import { featureOn } from '../entitlements/index.ts';
import { wallClockOf } from '../scheduling/index.ts';
import { branchZone } from './day.ts';
import { liveScreens, type ScreenRow } from './screens-store.ts';

export type VoiceRow = typeof queueVoice.$inferSelect;
export type VoiceScreenRow = typeof queueVoiceScreen.$inferSelect;

/** Before the first save (criterion 25): off, once, 70%. */
export const VOICE_DEFAULTS = {
  enabled: false,
  times: 1,
  volume: VOICE_RULES.defaultVolume,
  periods: [] as VoicePeriod[],
} as const;

/** A paired screen, or the reception's own window (`screen` null). */
export interface Player {
  screen: ScreenRow | null;
  speaks: boolean;
  /** Whether `speaks` was chosen (by the owner, or by a pairing), not worked out. */
  chosen: boolean;
  correction: number;
  /** Calls before it are not held against this screen. */
  since: Date | null;
  sound: VoiceScreenRow['sound'];
  percent: number | null;
  packVersion: string | null;
  soundAt: Date | null;
}

export interface BranchVoice {
  now: Date;
  /** The version in use. */
  packVersion: string;
  times: number;
  volume: number;
  periods: VoicePeriod[];
  /** What applies now, the mute aside; null: silent. */
  volumeNow: number | null;
  /** When `volumeNow` changes by itself. */
  volumeUntil: Date | null;
  /** Null when it is not muted now. */
  mutedUntil: Date | null;
  mutedBy: string | null;
  players: Player[];
  /** Room id → its phrase. */
  phrases: Map<string, string>;
}

export async function voiceRow(tx: Tx, branchId: string): Promise<VoiceRow | undefined> {
  const [row] = await tx.select().from(queueVoice).where(eq(queueVoice.branchId, branchId));
  return row;
}

const MINUTE = 60_000;

/** The volume at `now` in the branch's zone, and when it changes (a changed offset aside). */
export function volumeOf(
  settings: { volume: number; periods: readonly VoicePeriod[] },
  zone: string,
  now: Date,
) {
  const { time } = wallClockOf(now, zone);
  const minute = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const { volume, source, minutesLeft } = voiceAt(settings, minute);
  const start = Math.floor(now.getTime() / MINUTE) * MINUTE;
  return {
    volume,
    source,
    until: minutesLeft === null ? null : new Date(start + minutesLeft * MINUTE),
  };
}

/** The mute of a row while it lasts. */
export const muteOf = (row: VoiceRow | undefined, now: Date) =>
  row?.mutedUntil && row.mutedUntil > now ? { until: row.mutedUntil, by: row.mutedBy } : null;

/** The branch's paired screens in the order they were added, then the reception's window. */
export async function playersOf(tx: Tx, branchId: string): Promise<Player[]> {
  const screens = (await liveScreens(tx, branchId)).filter((s) => s.tokenHash !== null);
  const rows = await tx
    .select()
    .from(queueVoiceScreen)
    .where(eq(queueVoiceScreen.branchId, branchId));
  const pairedAt = (s: ScreenRow) => s.pairedAt?.getTime() ?? 0;
  const first = [...screens].sort((a, b) => pairedAt(a) - pairedAt(b))[0];
  const player = (screen: ScreenRow | null, byDefault: boolean): Player => {
    const row = rows.find((r) => r.screenId === (screen?.id ?? null));
    const times = [row?.speaksSince, screen?.pairedAt].flatMap((at) => (at ? [at.getTime()] : []));
    return {
      screen,
      speaks: row?.speaks ?? byDefault,
      chosen: typeof row?.speaks === 'boolean',
      correction: row?.correction ?? 0,
      since: times.length === 0 ? null : new Date(Math.max(...times)),
      sound: row?.sound ?? null,
      percent: row?.percent ?? null,
      packVersion: row?.packVersion ?? null,
      soundAt: row?.soundAt ?? null,
    };
  };
  const said = rows.some((r) => r.speaks && screens.some((s) => s.id === r.screenId));
  return [
    ...screens.map((s) => player(s, s === first && !said)),
    player(null, screens.length === 0),
  ];
}

/** Null while the branch does not call by voice: switched off, not entitled, or no pack yet. */
export async function loadVoice(tx: Tx, branchId: string, now: Date): Promise<BranchVoice | null> {
  const row = await voiceRow(tx, branchId);
  if (!row?.enabled || !(await featureOn(tx, row.tenantId, 'queue.voice', now))) return null;
  const packVersion = await voicePackInUse(tx);
  if (packVersion === null) return null;
  const at = volumeOf(row, await branchZone(tx, branchId), now);
  const mute = muteOf(row, now);
  const rooms = await tx
    .select({ id: queueVoiceRoom.roomId, key: queueVoiceRoom.phraseKey })
    .from(queueVoiceRoom)
    .innerJoin(
      room,
      and(eq(room.tenantId, queueVoiceRoom.tenantId), eq(room.id, queueVoiceRoom.roomId)),
    )
    .where(and(eq(room.branchId, branchId), isNotNull(queueVoiceRoom.phraseKey)));
  return {
    now,
    packVersion,
    times: row.times,
    volume: row.volume,
    periods: row.periods,
    volumeNow: at.volume,
    volumeUntil: at.until,
    mutedUntil: mute?.until ?? null,
    mutedBy: mute?.by ?? null,
    players: await playersOf(tx, branchId),
    phrases: new Map(rooms.flatMap((r) => (r.key === null ? [] : [[r.id, r.key] as const]))),
  };
}

/** The room's phrase, or null (no room, none chosen, or no voice in the branch). */
export const phraseOf = (voice: BranchVoice | null, roomId: string | null): string | null =>
  roomId === null ? null : (voice?.phrases.get(roomId) ?? null);

/** Whether anything is said in the branch now: not muted, not a silent time. */
export const audible = (voice: BranchVoice): boolean =>
  voice.mutedUntil === null && voice.volumeNow !== null;

/** Where a call goes: what decides which screens show it. */
export interface Destination {
  memberId: string;
  roomId: string | null;
}

/** Whether a screen shows the doctor's or the room's calls; the reception's window shows all. */
export function shows(screen: ScreenRow | null, to: Destination): boolean {
  if (screen === null) return true;
  return screen.showBy === 'doctor'
    ? screen.memberIds.includes(to.memberId)
    : to.roomId !== null && screen.roomIds.includes(to.roomId);
}

/** Those who ought to say a call to `to` now. */
export const speakersOf = (voice: BranchVoice, to: Destination): Player[] =>
  audible(voice) ? voice.players.filter((p) => p.speaks && shows(p.screen, to)) : [];

const iso = (d: Date | null) => d?.toISOString() ?? null;

/** The reception's window says how its sound is every minute while it is open. */
export const windowOpen = (player: Player, now: Date): boolean =>
  player.soundAt !== null &&
  now.getTime() - player.soundAt.getTime() <= SCREEN_RULES.seenSeconds * 1000;

/** A player's sound as the branch sees it now: what the settings say, then what it said. */
export function soundOf(
  voice: BranchVoice | null,
  player: Player | undefined,
  silentSince: Date | null,
): SoundState {
  const base = {
    percent: null,
    until: null,
    silentSince: iso(silentSince),
    packVersion: player?.packVersion ?? null,
  };
  if (voice === null) return { ...base, state: 'off' };
  if (!player?.speaks) return { ...base, state: 'show_only' };
  // The window has no status beside its sound: closed, nobody knows (a screen's says «غير متصلة»).
  if (player.sound === null || (player.screen === null && !windowOpen(player, voice.now))) {
    return { ...base, state: 'unknown' };
  }
  if (voice.mutedUntil) return { ...base, state: 'muted', until: iso(voice.mutedUntil) };
  if (voice.volumeNow === null) return { ...base, state: 'quiet', until: iso(voice.volumeUntil) };
  if (player.sound === 'blocked') return { ...base, state: 'blocked' };
  if (player.sound === 'downloading') {
    return { ...base, state: 'downloading', percent: player.percent };
  }
  return { ...base, state: 'on' };
}

/** What a screen, or the reception's window, needs to speak: its correction already in it. */
export function screenVoiceOf(
  voice: BranchVoice | null,
  screenId: string | null,
): ScreenVoice | null {
  const player = voice?.players.find((p) => (p.screen?.id ?? null) === screenId);
  if (!voice || !player) return null;
  return {
    packVersion: voice.packVersion,
    speaks: player.speaks,
    times: voice.times,
    volume: correctedVolume(voice.volume, player.correction),
    periods: voice.periods.map((p) => ({
      ...p,
      volume: correctedVolume(p.volume, player.correction),
    })),
    mutedUntil: iso(voice.mutedUntil),
  };
}

/**
 * A mark of what a reception device keeps of the voice (the window's part and the rooms' phrases);
 * null while voice is off. Another mark than the device's asks it for a fresh snapshot.
 */
export const voiceMark = (voice: BranchVoice | null): string | null =>
  voice === null
    ? null
    : createHash('sha256')
        .update(JSON.stringify([screenVoiceOf(voice, null), [...voice.phrases].sort()]))
        .digest('hex')
        .slice(0, 12);
