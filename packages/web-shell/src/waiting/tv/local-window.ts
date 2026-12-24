// The reception's second window, its own side (tier 1; spec A-05 criterion 18; spec A-10 criteria
// 19, 31): it says hello, keeps the last screen it received, and speaks the calls from the clips
// this browser holds. It reads nothing but clips, by their hash; what it may play and the calls
// come from the reception, so it works the same without internet. What it did with each call waits
// in the browser until the reception says the server took it.
import type { ScreenState } from '@shifa/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LocalBus } from '../local-channel.ts';
import { TV_RULES } from './tv-model.ts';
import type { VoiceEngine, VoiceView } from './voice/engine.ts';
import { useVoice, type VoiceParts } from './voice/use-voice.ts';

/** The window says how it sounds this often, results or none (`VOICE_SOUND_RULES`). */
export const WINDOW_REPORT_MS = 60_000;

export interface LocalWindow {
  screen: ScreenState | null;
  /** «اختبار» without sound is on screen. */
  test: boolean;
  voice: VoiceView;
}

export function useLocalWindow(branchId: string, parts?: VoiceParts): LocalWindow {
  const [screen, setScreen] = useState<ScreenState | null>(null);
  const [test, setTest] = useState(false);
  const bus = useRef<LocalBus | null>(null);
  const engine = useRef<VoiceEngine | null>(null);

  const report = useCallback(() => {
    void engine.current?.outgoing().then((out) => {
      bus.current?.post({ type: 'report', ...out });
    });
  }, []);
  const voice = useVoice({ state: screen, scope: branchId, parts, onReport: report });
  engine.current = voice.engine;

  useEffect(() => {
    let testTimer: ReturnType<typeof setTimeout> | undefined;
    const opened = LocalBus.open(branchId, (message) => {
      switch (message.type) {
        case 'state':
          setScreen(message.screen);
          break;
        case 'clips':
          engine.current?.offer(message.list);
          break;
        case 'reported':
          void engine.current?.sent(message.callIds);
          break;
        // The reception reaches the server again.
        case 'ask':
          engine.current?.retry();
          report();
          break;
        case 'test':
          if (message.sound) {
            engine.current?.test();
            break;
          }
          setTest(true);
          clearTimeout(testTimer);
          testTimer = setTimeout(() => {
            setTest(false);
          }, TV_RULES.testMs);
          break;
        // What windows say to the board.
        case 'hello':
        case 'report':
        case 'want-clips':
          break;
      }
    });
    if (!opened) return undefined;
    bus.current = opened;
    const hello = () => {
      opened.post({ type: 'hello' });
    };
    hello();
    const timer = setInterval(hello, TV_RULES.helloMs);
    return () => {
      clearInterval(timer);
      clearTimeout(testTimer);
      bus.current = null;
      opened.close();
    };
  }, [branchId, report]);

  // The clips are asked for once the engine can take them.
  const speaking = voice.engine;
  const spoken = screen !== null && screen.voice !== null;
  useEffect(() => {
    if (!speaking || !spoken) return undefined;
    bus.current?.post({ type: 'want-clips' });
    const timer = setInterval(report, WINDOW_REPORT_MS);
    return () => {
      clearInterval(timer);
    };
  }, [speaking, spoken, report]);

  return { screen, test, voice: voice.view };
}
