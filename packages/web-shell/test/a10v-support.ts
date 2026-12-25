// Fixtures of «الصوت» and «سجل النداءات» (slice A-10-05; drawings `A10Voice`, `A10CallLog`, approved
// 2026-12-24): a branch with four rooms, a paired screen that speaks and the reception's window;
// a day of calls with each result; a sound that is «heard» when the test says so. Typed from the
// contracts and parsed with them by a10v-contract.test.ts. Synthetic names only.
import type { CallLog, CallLogItem, QueueVoice, VoiceSettings } from '@shifa/contracts';
import { VOICE_PHRASES } from '@shifa/contracts';
import { act } from 'react';
import { vi } from 'vitest';
import { AID, ZONE } from './a04-support.ts';
import { DIMA, SAMER, SOUND_UNKNOWN } from './a05-board-support.ts';
import { type A05dRole, a05dApi, SCREEN_HALL, STAMP } from './a05d-support.ts';
import { flush } from './render.tsx';
import { type FakeApi, json } from './support.ts';

export const VOICE_PAGE = '/settings/voice';
export const LOG_PAGE = '/queue/calls';
export const VOICE_API = '/api/queue/voice';
export const CLIPS_API = '/api/queue/voice/clips';
export const LOG_API = '/api/queue/calls';
export const CAPABILITIES = '/api/clinic/capabilities';

export const ROOM_A = AID(230);
export const ROOM_B = AID(231);
export const ROOM_C = AID(232);
export const ROOM_D = AID(233);

const room = (
  roomId: string,
  name: string,
  extra: Partial<VoiceSettings['rooms'][number]> = {},
): VoiceSettings['rooms'][number] => ({
  roomId,
  name,
  doctorName: null,
  phraseKey: null,
  suggestedKey: null,
  renamedFrom: null,
  sharedWith: [],
  ...extra,
});

export function voiceSettings(extra: Partial<VoiceSettings> = {}): VoiceSettings {
  return {
    enabled: true,
    times: 1,
    volume: 80,
    periods: [{ from: '13:00', to: '15:00', volume: 40 }],
    rooms: [
      room(ROOM_A, 'العيادة 3', { doctorName: SAMER.name, phraseKey: 'd.clinic.3' }),
      room(ROOM_B, 'العيادة 4', { doctorName: DIMA.name, suggestedKey: 'd.clinic.4' }),
      room(ROOM_C, 'المختبر', { suggestedKey: 'd.place.laboratory' }),
      room(ROOM_D, 'غرفة الليزر'),
    ],
    screens: [
      {
        screenId: SCREEN_HALL,
        name: 'شاشة الصالة',
        speaks: true,
        correction: 0,
        sound: { ...SOUND_UNKNOWN, state: 'on', percent: 80 },
      },
      { screenId: null, name: null, speaks: false, correction: 0, sound: SOUND_UNKNOWN },
    ],
    updatedAt: STAMP,
    allowed: ['save'],
    ...extra,
  };
}

export function queueVoice(
  settings: Partial<VoiceSettings> = {},
  extra: Partial<QueueVoice> = {},
): QueueVoice {
  return {
    settings: voiceSettings(settings),
    phrases: VOICE_PHRASES.map(({ key, group, text }) => ({ key, group, text })),
    pack: { version: '2026.2' },
    now: { source: 'general', volume: 80, until: null },
    ...extra,
  };
}

export const entitled = (on: boolean) => () =>
  json(200, { entitlements: { 'queue.voice': on }, limits: [], flags: {} });

const HASH = 'ab'.repeat(32);
export const playList = () => ({
  packVersion: '2026.2',
  clips: Object.fromEntries(
    ['chime', 'look', 'n.12', 'd.clinic.3'].map((key) => [key, { sha256: HASH, ms: 900 }]),
  ),
});

/** The fake API of a clinic that calls by voice, over the A-05-15 one. */
export function voiceApi(role: A05dRole = 'owner', voice: QueueVoice = queueVoice()): FakeApi {
  const api = a05dApi(role);
  api.answers[CAPABILITIES] = entitled(true);
  api.answers[VOICE_API] = () => json(200, voice);
  api.answers[CLIPS_API] = () => json(200, playList());
  api.answers[LOG_API] = () => json(200, callLog());
  api.answers[`/api/voice/clips/${HASH}`] = () => new Response(new Uint8Array([1, 2, 3]));
  return api;
}

export function call(n: number, extra: Partial<CallLogItem> = {}): CallLogItem {
  return {
    callId: AID(300 + n),
    at: new Date(Date.UTC(2026, 11, 3, 7, n)).toISOString(),
    ticketNumber: n,
    destination: 'العيادة 3',
    doctorName: SAMER.name,
    calledBy: 'رنا قدسي',
    kind: 'call',
    undone: false,
    state: 'heard',
    results: [
      {
        screenId: SCREEN_HALL,
        screenName: 'شاشة الصالة',
        result: 'voice',
        reason: null,
        at: new Date(Date.UTC(2026, 11, 3, 7, n, 2)).toISOString(),
      },
    ],
    ...extra,
  };
}

/** One screen's result of a call, `after` seconds later. */
export const heardAs = (
  n: number,
  result: CallLogItem['results'][number]['result'],
  reason: CallLogItem['results'][number]['reason'] = null,
  after = 2,
): CallLogItem['results'][number] => ({
  screenId: SCREEN_HALL,
  screenName: 'شاشة الصالة',
  result,
  reason,
  at: new Date(Date.UTC(2026, 11, 3, 7, n, after)).toISOString(),
});

export function callLog(items: CallLogItem[] = [call(14), call(12)], extra: Partial<CallLog> = {}) {
  const log: CallLog = {
    timeZone: ZONE,
    items,
    summary: { calls: items.length, heard: items.length, unheard: 0, recalls: 0 },
    voiceEnabled: true,
    nextCursor: null,
    ...extra,
  };
  return log;
}

/** The browser's sound: nothing is heard, and a clip ends when `end` says so. */
export function fakeSound() {
  const started: { onended: (() => void) | null }[] = [];
  const volumes: number[] = [];
  class Context {
    currentTime = 0;
    destination = {};
    resume = () => Promise.resolve();
    close = () => Promise.resolve();
    decodeAudioData = () => Promise.resolve({ duration: 0.9 });
    createGain = () => ({
      gain: {
        set value(v: number) {
          volumes.push(v);
        },
      },
      connect: () => undefined,
    });
    createBufferSource = () => {
      const source = {
        onended: null as (() => void) | null,
        buffer: null,
        connect: () => undefined,
        start: () => started.push(source),
        stop: () => undefined,
      };
      return source;
    };
  }
  vi.stubGlobal('AudioContext', Context);
  return {
    volumes,
    /** How many clips have been started. */
    count: () => started.length,
    /** The last clip sounded to its end. */
    end: async () => {
      await act(async () => {
        started.at(-1)?.onended?.();
        await Promise.resolve();
      });
      await flush(10);
    },
  };
}
