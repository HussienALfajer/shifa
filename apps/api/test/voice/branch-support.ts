// Helpers for the A-10-03 tests: a branch's voice document and mute, what a screen or the
// reception's window reports, and «سجل النداءات».
import {
  CallLog,
  type CallReport,
  QueueVoice,
  type SaveQueueVoice,
  type SoundReport,
  VoiceMute,
} from '@shifa/contracts';
import { screenState } from '../queue/screen-support.ts';
import { cardOf, type DayWorld, today } from '../queue/support.ts';
import { get, post, put } from '../scheduling/support.ts';
import { ok } from './support.ts';

export const ON: SoundReport = { state: 'on', percent: null, packVersion: '2026.1' };

export const voiceOf = (w: DayWorld, cookie = w.owner, branchId = w.clinic.branchId) =>
  get(w.world.app, `/queue/voice?branchId=${branchId}`, cookie);
export const voice = async (w: DayWorld) => QueueVoice.parse(ok(await voiceOf(w)));

/** A save of `change` over the document as it is now. */
export async function saveOf(w: DayWorld, change: Partial<SaveQueueVoice> = {}, cookie = w.owner) {
  const { enabled, times, volume, periods, updatedAt } = (await voice(w)).settings;
  const body = {
    ...{ branchId: w.clinic.branchId, expectedUpdatedAt: updatedAt, enabled, times, volume },
    ...{ periods, rooms: [], screens: [], ...change },
  };
  return put(w.world.app, '/queue/voice', body, cookie);
}
export const saved = async (w: DayWorld, change: Partial<SaveQueueVoice>) =>
  QueueVoice.parse(ok(await saveOf(w, change)));

export const muteOf = (w: DayWorld, body: Record<string, unknown>, cookie = w.desk.cookie) =>
  put(w.world.app, '/queue/voice/mute', { branchId: w.clinic.branchId, ...body }, cookie);
export const muted = async (w: DayWorld, body: Record<string, unknown>) =>
  VoiceMute.parse(ok(await muteOf(w, body)));

export type Said = Pick<CallReport, 'callId'> & Partial<CallReport>;
const results = (w: DayWorld, said: readonly Said[]) =>
  said.map((r) => ({
    ...{ result: 'voice', reason: null, at: w.clock.now().toISOString() },
    ...r,
  }));

export const reportOf = (
  w: DayWorld,
  token: string | null,
  said: readonly Said[] = [],
  sound: SoundReport = ON,
) =>
  w.world.app.app.inject({
    method: 'POST',
    url: '/screen/voice/results',
    headers: token === null ? {} : { authorization: `Screen ${token}` },
    payload: { results: results(w, said), sound },
  });
/** A screen reads its state (so that it is seen), then says what it did. */
export async function reported(
  w: DayWorld,
  token: string,
  said: readonly Said[] = [],
  sound: SoundReport = ON,
) {
  await screenState(w.world.app, token, '?live=true');
  const res = await reportOf(w, token, said, sound);
  if (res.statusCode !== 202) throw new Error(`${String(res.statusCode)} ${res.body}`);
}

export const windowOf = (
  w: DayWorld,
  said: readonly Said[] = [],
  sound: SoundReport = ON,
  cookie = w.desk.cookie,
  branchId = w.clinic.branchId,
) =>
  post(w.world.app, '/queue/voice/results', { branchId, results: results(w, said), sound }, cookie);

export const logOf = (w: DayWorld, query = '', cookie = w.desk.cookie) =>
  get(w.world.app, `/queue/calls?branchId=${w.clinic.branchId}${query}`, cookie);
export const log = async (w: DayWorld, query = '', cookie = w.desk.cookie) =>
  CallLog.parse(ok(await logOf(w, query, cookie)));

/** The confirmation on the doctor's card now. */
export const confirmOf = async (w: DayWorld, memberId: string) =>
  cardOf(await today(w), memberId).lastCall?.confirm;
export const boardVoice = async (w: DayWorld) => (await today(w)).voice;
