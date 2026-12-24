// The speech engine behind one small interface (ADR-0059). SILMA TTS runs in a container on the
// owner's machine (spikes/s6-voice/silma) and answers on the loopback address only.
import { readWav, type Sound } from './wav.ts';

export interface TtsProvider {
  /** Written into the pack's manifest. */
  readonly engine: string;
  readonly weights: string;
  /** `seed` picks another take of the same words. */
  synthesize(text: string, seed: number): Promise<Sound>;
}

const TIMEOUT_MS = 120_000;

export function silma(endpoint = 'http://127.0.0.1:8088'): TtsProvider {
  return {
    engine: 'silma-tts 1.0.5',
    weights: 'silma-ai/silma-tts@226dd7a65cadf51f9a6dbe3953fc89003b3844d5',
    async synthesize(text, seed) {
      const answer = await fetch(`${endpoint}/synthesize`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text, seed }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!answer.ok) throw new Error(`the speech engine answered ${String(answer.status)}`);
      return readWav(new Uint8Array(await answer.arrayBuffer()));
    },
  };
}
