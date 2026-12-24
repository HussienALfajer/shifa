// The browser's sound for the waiting-room screen (slice A-10-04; spec A-10 criteria 13, 17; [Chrome
// autoplay for Web Audio]): one AudioContext, the clips decoded and scheduled back to back on its own
// clock so that no gap is heard. A browser may keep the context suspended until somebody presses the
// page: `ready()` says so, and one press (`unlock`) is enough while the page stays open. The chime
// ships with the app, made here by code as the pack's generator makes it, so it sounds before
// anything is downloaded.

/** A decoded sound; the player only passes it back. */
export interface Sound {
  /** Milliseconds. */
  ms: number;
  buffer: AudioBuffer;
}

export interface SoundPart {
  sound: Sound;
  /** Silence before it, in milliseconds. */
  afterMs: number;
}

export interface Playing {
  /** The whole, silences included. */
  ms: number;
  /** False when the browser stopped it before the end. */
  done: Promise<boolean>;
}

export interface Speaker {
  /** Whether sound can be heard now; tries to begin when it cannot. */
  ready: () => Promise<boolean>;
  /** Somebody pressed the page: call it inside the press. */
  unlock: () => void;
  /** Null when the bytes are no sound. */
  decode: (bytes: ArrayBuffer) => Promise<Sound | null>;
  chime: () => Sound | null;
  /** `volume`: 0–100. */
  play: (parts: readonly SoundPart[], volume: number) => Playing;
  /** Runs when the browser gives or takes the sound. */
  onChange: (listener: () => void) => void;
  close: () => void;
}

/** A resume that needs a press never answers: this long is enough to know. */
const RESUME_MS = 400;
/** Scheduling slightly ahead keeps the first clip whole. */
const LEAD_S = 0.03;
/** The end is late by this much: the browser stopped the sound. */
const LATE_MS = 1500;

/** Two falling notes, E5 then C5, about a second together, as `packages/voice-pack` makes it. */
export function chimeSamples(rate: number): Float32Array<ArrayBuffer> {
  const note = Math.round(rate * 0.5);
  const attack = rate * 0.01;
  const samples = new Float32Array(note * 2);
  [659.25, 523.25].forEach((hz, n) => {
    for (let i = 0; i < note; i += 1) {
      const shape = Math.min(1, i / attack, (note - 1 - i) / attack);
      const decay = 0.3 + 0.7 * Math.exp((-3 * i) / note);
      samples[n * note + i] = 0.35 * shape * decay * Math.sin((2 * Math.PI * hz * i) / rate);
    }
  });
  return samples;
}

const soundOf = (buffer: AudioBuffer): Sound => ({ ms: buffer.duration * 1000, buffer });

/** A browser without sound: the screen works by the flash alone. */
const silent: Speaker = {
  ready: () => Promise.resolve(false),
  unlock: () => undefined,
  decode: () => Promise.resolve(null),
  chime: () => null,
  play: () => ({ ms: 0, done: Promise.resolve(false) }),
  onChange: () => undefined,
  close: () => undefined,
};

export function browserSpeaker(): Speaker {
  if (typeof AudioContext === 'undefined') return silent;
  let context: AudioContext;
  try {
    context = new AudioContext();
  } catch {
    return silent;
  }
  let ownChime: Sound | null = null;
  let changed: () => void = () => undefined;
  context.addEventListener('statechange', () => {
    changed();
  });
  // Read through a function: the state changes while a promise is awaited.
  const running = () => context.state === 'running';
  const resume = () => context.resume().catch(() => undefined);

  return {
    ready: async () => {
      if (running()) return true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, RESUME_MS);
      });
      await Promise.race([resume(), late]);
      clearTimeout(timer);
      return running();
    },
    unlock: () => void resume(),
    decode: async (bytes) => {
      try {
        // The browser takes the bytes it decodes: give it a copy.
        return soundOf(await context.decodeAudioData(bytes.slice(0)));
      } catch {
        return null;
      }
    },
    chime: () => {
      if (ownChime === null) {
        const samples = chimeSamples(context.sampleRate);
        const buffer = context.createBuffer(1, samples.length, context.sampleRate);
        buffer.copyToChannel(samples, 0);
        ownChime = soundOf(buffer);
      }
      return ownChime;
    },
    play: (parts, volume) => {
      const gain = context.createGain();
      gain.gain.value = Math.min(1, Math.max(0, volume / 100));
      gain.connect(context.destination);
      const start = context.currentTime + LEAD_S;
      let at = start;
      let last: AudioBufferSourceNode | undefined;
      for (const { sound, afterMs } of parts) {
        const source = context.createBufferSource();
        source.buffer = sound.buffer;
        source.connect(gain);
        at += afterMs / 1000;
        source.start(at);
        at += sound.buffer.duration;
        last = source;
      }
      const ms = Math.round((at - start) * 1000);
      const ending = last;
      if (ending === undefined) return { ms: 0, done: Promise.resolve(false) };
      const done = new Promise<boolean>((resolve) => {
        const late = setTimeout(() => {
          resolve(false);
        }, ms + LATE_MS);
        ending.addEventListener('ended', () => {
          clearTimeout(late);
          resolve(true);
        });
      }).finally(() => {
        gain.disconnect();
      });
      return { ms, done };
    },
    onChange: (listener) => {
      changed = listener;
    },
    close: () => {
      changed = () => undefined;
      void context.close().catch(() => undefined);
    },
  };
}
