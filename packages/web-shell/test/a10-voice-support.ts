// Slice A-10-04: what the speaking screen's tests share. A speaker that only writes down what it was
// asked to play and when (sound cannot be heard in CI), a store in memory, clips made of a few bytes
// with their true hash, and calls and voice settings on the drawings' clock.
import { createHash } from 'node:crypto';
import {
  CallReport,
  type PlayList,
  type ScreenCall,
  type ScreenState,
  type ScreenVoice,
} from '@shifa/contracts';
import type { Sound, SoundPart, Speaker } from '../src/waiting/tv/voice/speaker.ts';
import type { StoredPack, VoiceStore } from '../src/waiting/tv/voice/store.ts';
import { NOW, screenState } from './a05t-support.tsx';

export const START = Date.parse(NOW);

export interface Played {
  keys: string[];
  volume: number;
  /** Milliseconds since `NOW`. */
  at: number;
}

/** A clip's bytes are its key: the fake speaker can say what it plays. */
export const bytesOf = (key: string): ArrayBuffer => new TextEncoder().encode(key).buffer;
export const hashOf = (key: string): string =>
  createHash('sha256')
    .update(new Uint8Array(bytesOf(key)))
    .digest('hex');

export function playList(keys: readonly string[], packVersion = '2026.1'): PlayList {
  return {
    packVersion,
    clips: Object.fromEntries(keys.map((key) => [key, { sha256: hashOf(key), ms: CLIP_MS }])),
  };
}

export const CLIP_MS = 1000;

export class FakeSpeaker implements Speaker {
  played: Played[] = [];
  allowed = true;
  /** The browser stops the sound under way. */
  cut = false;
  #changed: () => void = () => undefined;
  closed = false;

  ready = () => Promise.resolve(this.allowed);
  unlock = () => {
    this.allowed = true;
  };
  decode = (bytes: ArrayBuffer): Promise<Sound | null> => {
    const key = new TextDecoder().decode(bytes);
    return Promise.resolve(key.startsWith('!') ? null : this.#sound(key));
  };
  chime = () => this.#sound('own-chime');
  play = (parts: readonly SoundPart[], volume: number) => {
    const ms = parts.reduce((sum, p) => sum + p.afterMs + p.sound.ms, 0);
    this.played.push({
      keys: parts.map((p) => (p.sound.buffer as unknown as { key: string }).key),
      volume,
      at: Date.now() - START,
    });
    return {
      ms,
      done: new Promise<boolean>((resolve) => {
        setTimeout(() => {
          resolve(!this.cut);
        }, ms);
      }),
    };
  };
  onChange = (listener: () => void) => {
    this.#changed = listener;
  };
  close = () => {
    this.closed = true;
  };
  /** The browser gives or takes the sound by itself. */
  turn(allowed: boolean) {
    this.allowed = allowed;
    this.#changed();
  }
  #sound(key: string): Sound {
    return { ms: CLIP_MS, buffer: { key } as unknown as AudioBuffer };
  }
}

/** A store whose content the test sees and breaks. */
export function fakeStore(keys: readonly string[] = [], list: PlayList | null = null) {
  const clips = new Map(keys.map((key) => [hashOf(key), bytesOf(key)]));
  const packs = new Map<string, StoredPack>();
  if (list) packs.set('current', { list, etag: '"kept"' });
  const reports = new Map<string, CallReport>();
  const done = () => Promise.resolve();
  const store: VoiceStore = {
    held: () => Promise.resolve(new Set(clips.keys())),
    clip: (hash) => Promise.resolve(clips.get(hash)),
    putClip: (hash, bytes) => {
      clips.set(hash, bytes);
      return done();
    },
    dropClips: (hashes) => {
      for (const hash of hashes) clips.delete(hash);
      return done();
    },
    pack: (slot) => Promise.resolve(packs.get(slot)),
    setPack: (slot, pack) => {
      if (pack) packs.set(slot, pack);
      else packs.delete(slot);
      return done();
    },
    addReport: (_scope, report) => {
      // As strict as the server and the browser's store: a report with anything else in it is lost.
      CallReport.parse(report);
      if (!reports.has(report.callId)) reports.set(report.callId, report);
      return done();
    },
    reports: () => Promise.resolve([...reports.values()]),
    dropReports: (_scope, ids) => {
      for (const id of ids) reports.delete(id);
      return done();
    },
  };
  return { store, clips, packs, reports };
}

export const VOICE: ScreenVoice = {
  packVersion: '2026.1',
  speaks: true,
  times: 1,
  volume: 80,
  periods: [],
  mutedUntil: null,
};

export const callId = (n: number) =>
  `1c0e7f3a-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;

/** Call `n`, made `ago` ms before the state's now. */
export const call = (n: number, ago = 0, over: Partial<ScreenCall> = {}): ScreenCall => ({
  callId: callId(n),
  ticketNumber: n,
  label: 'العيادة 3',
  at: new Date(Date.now() - ago).toISOString(),
  recall: false,
  phraseKey: 'd.clinic.3',
  undone: false,
  reported: false,
  ...over,
});

export const speaking = (
  calls: ScreenCall[],
  voice: ScreenVoice | null = VOICE,
  over: Partial<ScreenState> = {},
): ScreenState => screenState({ now: new Date().toISOString(), lastCalls: calls, voice, ...over });
