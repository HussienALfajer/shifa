// How a waiting-room screen sounds, in words (slice A-10-04; spec A-10 criterion 22; drawings
// `A10Board` and `A10Screens`), for the strip of «الدور اليوم» and for «الشاشات»: the state chip,
// and what the screen did with its last call. A screen that is not connected keeps no state but
// «غير معروف», whatever it said last. Without the entitlement `queue.voice` no sound is shown: the
// board only says that the voice is off, so the clinic's own answer is asked for once.
import { SoundState } from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { wallClock } from '../appointments/time.ts';
import { useShell } from '../providers.tsx';
import { type QueueScreen, queueKey } from './data.ts';
import { type QueueText, useQueueText } from './text.ts';
import { untilWords } from './voice-alert.tsx';

type Sound = QueueScreen['sound'];
type Status = QueueScreen['status'] | 'unpaired';
type LastCall = NonNullable<QueueScreen['lastCall']>;

/** Without a result this long after a call, nobody confirmed it (`VOICE_SOUND_RULES`). */
const CONFIRM_MS = 15_000;
/** How long the chip says «تختبر الآن…» after a press: the chime and «الرقم واحد». */
const TESTING_MS = 6000;

/** The screen being tested, for as long as its chime and words take. */
export function useTesting() {
  const [id, setId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );
  const start = (tested: string) => {
    clearTimeout(timer.current);
    setId(tested);
    timer.current = setTimeout(() => {
      setId(null);
    }, TESTING_MS);
  };
  return { id, start };
}

/** The Toast of a sound test: sent, or why it was not (409); null: the page's own words. */
export function soundTestToast(
  text: QueueText,
  name: string,
  result: { kind: 'ok' | 'noAnswer' } | { kind: 'refused'; code: string },
): { title: string; description?: string; type?: 'warning' } | null {
  if (result.kind === 'ok') {
    return { title: text('soundTestSent', { name }), description: text('soundTestSentBody') };
  }
  if (result.kind !== 'refused') return null;
  switch (result.code) {
    case 'screen_offline':
      return {
        title: text('soundTestLost', { name }),
        description: text('soundTestLostBody'),
        type: 'warning',
      };
    case 'muted':
      return { title: text('soundTestMuted'), type: 'warning' };
    case 'voice_off':
      return { title: text('voiceOffNow'), type: 'warning' };
    case 'no_pack':
      return { title: text('soundTestNoPack'), type: 'warning' };
    default:
      return null;
  }
}

/** What is known of the screen's sound now. */
export function soundNow(sound: Sound, status: Status): Sound['state'] {
  const said =
    sound.state === 'on' || sound.state === 'blocked' || sound.state === 'downloading'
      ? sound.state
      : null;
  if (said !== null && (status === 'offline' || status === 'unpaired')) return 'unknown';
  // It says that it speaks, and a call passed without a word from it: not to be trusted.
  return said === 'on' && sound.silentSince !== null ? 'unknown' : sound.state;
}

export function ScreenSound({
  sound,
  status,
  timeZone,
  testing = false,
  label,
}: {
  sound: Sound;
  status: Status;
  timeZone: string;
  testing?: boolean;
  /** Other words for the state («لا صوت» of a closed window). */
  label?: string;
}) {
  const text = useQueueText();
  const state = soundNow(sound, status);
  if (testing) return <SoundState state="on" label={text('soundTesting')} />;
  return (
    <SoundState
      state={state}
      percent={sound.percent ?? undefined}
      until={sound.until === null ? undefined : wallClock(sound.until, timeZone)}
      label={
        label ??
        (state === 'muted' && sound.until !== null
          ? text('soundMuted', { until: untilWords(sound.until, timeZone, text) })
          : undefined)
      }
    />
  );
}

export type CallFate = 'none' | 'heard' | 'silent' | 'shown' | 'missed' | 'unheard' | 'unsaid';

/** What a screen did with its last call; `unsaid`: nothing to say of it, or not yet. */
export function fateOf(call: LastCall | null, sound: Sound, now: number): CallFate {
  if (call === null) return 'none';
  const { result } = call;
  if (result) {
    if (result.result === 'missed') return 'missed';
    if (result.result !== 'silent') return 'heard';
    if (result.reason === 'show_only' || result.reason === 'voice_off') return 'shown';
    return result.reason === 'undone' ? 'unsaid' : 'silent';
  }
  const speaks = !['show_only', 'off', 'quiet', 'muted'].includes(sound.state);
  return speaks && now - Date.parse(call.at) >= CONFIRM_MS ? 'unheard' : 'unsaid';
}

const FATE_WORD = {
  heard: 'callHeard',
  silent: 'callSilent',
  shown: 'callShown',
  missed: 'callMissed',
  unheard: 'callUnheard',
  unsaid: 'screenLastCall',
} as const;

/** «آخر نداء 13، سُمع 10:40». */
export function lastCallWords(
  call: LastCall | null,
  fate: CallFate,
  timeZone: string,
  text: QueueText,
): string {
  if (call === null || fate === 'none') return text('callNone');
  return text(FATE_WORD[fate], { number: call.number, time: wallClock(call.at, timeZone) });
}

/**
 * Whether the clinic has voice calling at all. `on`: the board already says that it speaks. The
 * play list answers 403 without the entitlement, and 200 or 409 `no_pack` with it.
 */
export function useHasVoice(tenantId: string, branchId: string, on: boolean, ask: boolean) {
  const { shell } = useShell();
  const read = useQuery({
    queryKey: [...queueKey(tenantId), 'has-voice', branchId] as const,
    queryFn: async () => {
      const { response } = await shell.api.GET('/queue/voice/clips', {
        params: { query: { branchId } },
      });
      if (response.status >= 500) throw new Error('GET /queue/voice/clips failed');
      return response.ok || response.status === 409;
    },
    enabled: ask && !on,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  return on || read.data === true;
}
