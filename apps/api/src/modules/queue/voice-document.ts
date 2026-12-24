// A branch's voice document as «الصوت» shows it (spec A-10 criteria 2, 25, 26, 36, 38; slice
// A-10-03): the saved settings or the defaults, each active room with its phrase, the phrase its
// name suggests and what asks for a second look (renamed since, or a phrase two rooms share), each
// paired screen and the reception's window with its sound, the ready phrases, the pack in use and
// what applies now. Read in the caller's transaction (RLS).
import {
  type QueueVoice,
  suggestedPhrase,
  VOICE_PHRASES,
  type VoiceNow,
  type VoiceRoom,
  type VoiceSettings,
} from '@shifa/contracts';
import { queueVoiceRoom, type Tx, voicePackInUse } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { activeRooms, branchDoctors } from '../scheduling/index.ts';
import { defaultRooms } from './call-store.ts';
import { branchZone } from './day.ts';
import { branchSound } from './voice-heard.ts';
import { muteOf, playersOf, VOICE_DEFAULTS, voiceRow, volumeOf } from './voice-state.ts';

const PHRASES = VOICE_PHRASES.map(({ key, text, group }) => ({ key, text, group }));

/** The branch's active rooms with what is said of each. */
async function roomsOf(tx: Tx, branchId: string): Promise<VoiceRoom[]> {
  const rooms = await activeRooms(tx, branchId);
  if (rooms.length === 0) return [];
  const saved = await tx
    .select()
    .from(queueVoiceRoom)
    .where(
      inArray(
        queueVoiceRoom.roomId,
        rooms.map((r) => r.id),
      ),
    );
  const rows = new Map(saved.map((r) => [r.roomId, r]));
  const defaults = await defaultRooms(tx, branchId);
  const doctors = await branchDoctors(tx, branchId);
  return rooms.map(({ id, name }) => {
    const row = rows.get(id);
    const phraseKey = row?.phraseKey ?? null;
    const same = (other: string) => rows.get(other)?.phraseKey === phraseKey;
    return {
      roomId: id,
      name,
      doctorName: doctors.find((d) => defaults.get(d.memberId) === id)?.name ?? null,
      phraseKey,
      suggestedKey: suggestedPhrase(name),
      renamedFrom: row && phraseKey !== null && row.roomName !== name ? row.roomName : null,
      sharedWith:
        phraseKey === null
          ? []
          : rooms
              .filter((other) => other.id !== id && same(other.id))
              .map((other) => ({ roomId: other.id, name: other.name })),
    };
  });
}

/** `maySave`: false for who only reads it (a support session). */
export async function voiceDocument(
  tx: Tx,
  branchId: string,
  now: Date,
  maySave: boolean,
): Promise<QueueVoice> {
  const row = await voiceRow(tx, branchId);
  const { enabled, times, volume, periods } = row ?? VOICE_DEFAULTS;
  const sound = await branchSound(tx, branchId, now);
  const settings: VoiceSettings = {
    enabled,
    times,
    volume,
    periods: [...periods],
    rooms: await roomsOf(tx, branchId),
    screens: (sound.voice?.players ?? (await playersOf(tx, branchId))).map((p) => ({
      screenId: p.screen?.id ?? null,
      name: p.screen?.name ?? null,
      speaks: p.speaks,
      correction: p.correction,
      sound: sound.soundOf(p.screen?.id ?? null),
    })),
    updatedAt: row?.savedAt.toISOString() ?? null,
    allowed: maySave ? ['save'] : [],
  };
  const mute = muteOf(row, now);
  const at = volumeOf({ volume, periods }, await branchZone(tx, branchId), now);
  const applies: VoiceNow = mute
    ? { volume: null, source: 'mute', until: mute.until.toISOString() }
    : { volume: at.volume, source: at.source, until: at.until?.toISOString() ?? null };
  const version = await voicePackInUse(tx);
  return {
    settings,
    phrases: PHRASES,
    pack: version === null ? null : { version },
    now: applies,
  };
}
