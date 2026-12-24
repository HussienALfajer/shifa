// The speaking screen in React (slice A-10-04; spec A-10 criteria 12, 16, 21, 27). `useVoice` runs the
// engine for a screen's state; `useDeviceVoice` feeds and reports it for the paired screen: the play
// list with its `ETag` when the screen starts, on every `voice` signal and reconnection, when the
// state names another version, and now and then for a clip stopped while the signal was lost; the
// results and the sound at once, tried again while the network is down.
import type { ScreenState } from '@shifa/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { jittered, withDeadline } from '../../../deadline.ts';
import { publicFetch } from '../../public-frame.tsx';
import { isPlayList } from '../tv-model.ts';
import { SILENT_VIEW, VoiceEngine, type VoiceView } from './engine.ts';
import { browserSpeaker, type Speaker } from './speaker.ts';
import { DEVICE_SCOPE, openVoiceStore, type ReportScope, type VoiceStore } from './store.ts';

export const DEVICE_VOICE_RULES = {
  listMs: 10 * 60_000,
  /** After a failure to read the list or to send. */
  retryMs: 15_000,
  /** Calls answered in one second are sent together. */
  gatherMs: 300,
  /** A request's results at most (`VOICE_SOUND_RULES.resultsMax`). */
  resultsMax: 50,
} as const;

/** What tests put in the place of the browser's own. */
export interface VoiceParts {
  speaker?: () => Speaker;
  store?: () => Promise<VoiceStore>;
}

/** A clip by its hash: public, the same for every clinic, checked by the pack before it is kept. */
export async function fetchClip(sha256: string): Promise<ArrayBuffer | null> {
  const response = await withDeadline((signal) =>
    fetch(`/api/voice/clips/${sha256}`, { credentials: 'omit', signal }),
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(String(response.status));
  return response.arrayBuffer();
}

export interface Voice {
  view: VoiceView;
  /** Null until the device's store is open. */
  engine: VoiceEngine | null;
}

export function useVoice({
  state,
  scope,
  parts,
  onReport,
}: {
  state: ScreenState | null;
  scope: ReportScope;
  parts: VoiceParts | undefined;
  onReport: () => void;
}): Voice {
  const [view, setView] = useState<VoiceView>(SILENT_VIEW);
  const [engine, setEngine] = useState<VoiceEngine | null>(null);
  const report = useRef(onReport);
  report.current = onReport;
  const made = useRef(parts);

  useEffect(() => {
    let closed = false;
    const gone = () => closed;
    let running: VoiceEngine | null = null;
    void (async () => {
      const store = await (made.current?.store ?? openVoiceStore)();
      if (gone()) return;
      running = new VoiceEngine({
        store,
        scope,
        speaker: (made.current?.speaker ?? browserSpeaker)(),
        fetchClip,
        onView: setView,
        onReport: () => {
          report.current();
        },
      });
      const opened = running;
      await opened.open();
      if (!gone()) setEngine(opened);
    })();
    return () => {
      closed = true;
      running?.close();
      setEngine(null);
      setView(SILENT_VIEW);
    };
  }, [scope]);

  useEffect(() => {
    if (engine && state) engine.update(state);
  }, [engine, state]);

  // One press anywhere, or OK on the remote, is enough (criterion 17).
  useEffect(() => {
    if (!engine || !view.tap) return undefined;
    const press = () => {
      engine.press();
    };
    window.addEventListener('click', press);
    window.addEventListener('keydown', press);
    return () => {
      window.removeEventListener('click', press);
      window.removeEventListener('keydown', press);
    };
  }, [engine, view.tap]);

  return { view, engine };
}

export function useDeviceVoice({
  state,
  token,
  listKey,
  parts,
}: {
  state: ScreenState | null;
  token: string;
  /** Another value: the play list may have changed (a signal, a reconnection). */
  listKey: number;
  parts: VoiceParts | undefined;
}): Voice {
  const [due, setDue] = useState(0);
  const send = useCallback(() => {
    setDue((n) => n + 1);
  }, []);
  const voice = useVoice({ state, scope: DEVICE_SCOPE, parts, onReport: send });
  const { engine } = voice;
  const version = state?.voice?.packVersion ?? null;

  useEffect(() => {
    // `listKey` says when to ask again; what it holds is the server's.
    if (!engine || version === null) return undefined;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = async () => {
      let next: number = DEVICE_VOICE_RULES.listMs;
      try {
        const { etag } = engine;
        const answer = await publicFetch('/screen/voice/clips', {
          headers: {
            authorization: `Screen ${token}`,
            ...(etag === null ? {} : { 'if-none-match': etag }),
          },
        });
        if (stopped) return;
        if (answer.status === 200 && isPlayList(answer.body)) {
          engine.offer(answer.body, answer.etag);
        } else if (answer.status === 304) engine.retry();
        else next = DEVICE_VOICE_RULES.retryMs;
      } catch {
        next = DEVICE_VOICE_RULES.retryMs;
      }
      if (!stopped) timer = setTimeout(() => void read(), jittered(next));
    };
    void read();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [engine, version, token, listKey]);

  const spoken = version !== null;
  useEffect(() => {
    if (!engine || !spoken || due === 0) return undefined;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const go = async () => {
      const { results, sound } = await engine.outgoing();
      const now = results.slice(0, DEVICE_VOICE_RULES.resultsMax);
      const status = await publicFetch('/screen/voice/results', {
        method: 'POST',
        headers: { authorization: `Screen ${token}` },
        body: { results: now, sound },
      }).then(
        (answer) => answer.status,
        () => 0,
      );
      // 400: they will never be taken; the rest go on.
      const answered = status === 202 || status === 400;
      if (answered) await engine.sent(now.map((r) => r.callId));
      if (stopped || status === 401) return;
      const more = results.length > now.length;
      if (!answered) timer = setTimeout(() => void go(), jittered(DEVICE_VOICE_RULES.retryMs));
      else if (more) void go();
    };
    timer = setTimeout(() => void go(), DEVICE_VOICE_RULES.gatherMs);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [engine, spoken, due, token]);

  return voice;
}
