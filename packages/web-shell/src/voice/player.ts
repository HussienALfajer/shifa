// Plays the clips of the voice pack in the page (slice A-10-05; spec A-10 criteria 9, 37, 43): one
// sound at a time, its clips back to back with their silences, at a volume. `onEnd` runs only when
// the last clip has sounded to its end: a stop, another sound or leaving the page is not an end,
// so «صحيح» opens only for what was heard. The sounds stay in the page's memory, a few at a time.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface Sound {
  /** Names its bytes: the same key is not fetched twice in a row. */
  key: string;
  load: () => Promise<ArrayBuffer>;
  /** Silence before it. */
  afterMs: number;
}

export interface PlayOptions {
  /** 10–100. */
  volume?: number;
  /** Heard to its end. */
  onEnd?: () => void;
}

export interface Player {
  /** What sounds now, by the id it was played with; also while it is fetched. */
  playing: string | null;
  /** How long all of it lasts; null until it is known. */
  durationMs: number | null;
  play: (id: string, sounds: readonly Sound[], options?: PlayOptions) => void;
  stop: () => void;
}

/** Decoded clips kept: a call said twice has eight at most. */
const KEPT = 24;
const FULL = 100;

export function usePlayer(onFailed: () => void): Player {
  const [now, setNow] = useState<{ id: string; ms: number | null } | null>(null);
  const failed = useRef(onFailed);
  failed.current = onFailed;
  const context = useRef<AudioContext | null>(null);
  const kept = useRef(new Map<string, AudioBuffer>());
  const sources = useRef<AudioBufferSourceNode[]>([]);
  /** Counts the plays: what an older one still does is ignored. */
  const turn = useRef(0);

  const silence = useCallback(() => {
    turn.current += 1;
    for (const source of sources.current) {
      source.onended = null;
      source.stop();
    }
    sources.current = [];
  }, []);

  const stop = useCallback(() => {
    silence();
    setNow(null);
  }, [silence]);

  const decode = useCallback(async (to: AudioContext, sound: Sound): Promise<AudioBuffer> => {
    const held = kept.current.get(sound.key);
    if (held) return held;
    const buffer = await to.decodeAudioData(await sound.load());
    kept.current.set(sound.key, buffer);
    for (const key of kept.current.keys()) {
      if (kept.current.size <= KEPT) break;
      kept.current.delete(key);
    }
    return buffer;
  }, []);

  const play = useCallback(
    (id: string, sounds: readonly Sound[], { volume = FULL, onEnd }: PlayOptions = {}) => {
      silence();
      const mine = turn.current;
      const current = () => turn.current === mine;
      setNow({ id, ms: null });
      const run = async () => {
        // Made inside the press, so the browser lets it sound.
        context.current ??= new AudioContext();
        const to = context.current;
        const [buffers] = await Promise.all([
          Promise.all(sounds.map((sound) => decode(to, sound))),
          to.resume(),
        ]);
        if (!current()) return;
        const gain = to.createGain();
        gain.gain.value = volume / FULL;
        gain.connect(to.destination);
        const start = to.currentTime;
        let at = start;
        sources.current = buffers.map((buffer, i) => {
          at += (sounds[i]?.afterMs ?? 0) / 1000;
          const source = to.createBufferSource();
          source.buffer = buffer;
          source.connect(gain);
          source.start(at);
          at += buffer.duration;
          return source;
        });
        setNow({ id, ms: Math.round((at - start) * 1000) });
        const last = sources.current.at(-1);
        if (!last) {
          setNow(null);
          return;
        }
        last.onended = () => {
          if (!current()) return;
          sources.current = [];
          setNow(null);
          onEnd?.();
        };
      };
      run().catch(() => {
        if (!current()) return;
        silence();
        setNow(null);
        failed.current();
      });
    },
    [decode, silence],
  );

  useEffect(
    () => () => {
      silence();
      void context.current?.close();
      context.current = null;
    },
    [silence],
  );

  return useMemo(
    () => ({ playing: now?.id ?? null, durationMs: now?.ms ?? null, play, stop }),
    [now, play, stop],
  );
}
