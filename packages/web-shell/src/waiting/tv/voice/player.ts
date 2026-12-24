// The calls of the waiting-room screen, one at a time (slice A-10-04; spec A-10 criteria 13–16, 21,
// 23; edge cases "three doctors in one second" and "the page reloads in the middle of a call").
// * The sound and the flash begin together. The flash stays for the sound and at least 8 s; when
//   another call waits it ends with the sound, at least 4 s. The next begins 1.5 s after a sound.
// * A call is shown once by its id. One older than a minute by the server's clock is not shown; one
//   taken back before its turn is dropped, one already playing finishes.
// * A clip that is missing or damaged falls back by `announcement()`: «انظر إلى الشاشة», the chime,
//   the flash alone.
// * What was done with each call is reported once, when its sound ended.
// Without voice (`voice_off`) it is A-05's screen: each call flashes for 8 s.
import type { CallReport, ScreenCall, ScreenState } from '@shifa/contracts';
import {
  type AnnouncedCall,
  announcement,
  CHIME_KEY,
  LOOK_KEY,
  numberKey,
  VOICE_TIMING,
} from '@shifa/contracts/voice';
import { freshCalls, TV_RULES } from '../tv-model.ts';
import type { Hearing } from './hearing.ts';
import type { Sound, SoundPart, Speaker } from './speaker.ts';

export const PLAYER_RULES = {
  /** The flash's least time while another call waits. */
  waitingFlashMs: 4000,
  /** «الرقم واحد» of a sound test. */
  testNumber: 1,
} as const;

/** The clips as the player needs them (`VoicePack`). */
export interface Clips {
  has: (key: string) => boolean;
  offers: (key: string) => boolean;
  sound: (key: string) => Promise<ArrayBuffer | null>;
  spoilt: (key: string) => Promise<void>;
  setPlaying: (playing: boolean) => void;
}

export interface PlayerDeps {
  clips: Clips;
  speaker: Speaker;
  /** The server's clock (ms). */
  now: () => number;
  hearing: () => Hearing;
  /** Once or twice; the general volume, for a test. */
  voice: () => { times: number; volume: number } | null;
  report: (report: CallReport) => void;
  /** The browser kept the sound back, or gave it. */
  onBlocked: (blocked: boolean) => void;
  onChange: (view: PlayerView) => void;
}

export interface Shown {
  /** The call's id; a test has one of its own. */
  id: string;
  /** Null: a sound test, a call of nobody. */
  call: ScreenCall | null;
  /** Something is heard with it. */
  sounds: boolean;
}

export interface PlayerView {
  shown: Shown | null;
  waiting: readonly ScreenCall[];
}

interface Item {
  id: string;
  call: ScreenCall | null;
}
type Outcome = Pick<CallReport, 'result' | 'reason'>;

interface Plan extends Outcome {
  parts: SoundPart[];
  volume: number;
}

const isTest = (item: Item) => item.call === null;

export class CallPlayer {
  readonly #deps: PlayerDeps;
  readonly #seen = new Set<string>();
  #queue: Item[] = [];
  #on: Item | null = null;
  #shown: Shown | null = null;
  #shownAt = 0;
  #soundOver = false;
  /** `#on` was taken back before it was shown. */
  #dropped = false;
  /** The next sound begins no sooner (ms, this device's clock). */
  #freeAt = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #tests = 0;
  #closed = false;

  constructor(deps: PlayerDeps) {
    this.#deps = deps;
  }

  /** Calls this screen already said, before a reload. */
  skip(callIds: Iterable<string>): void {
    for (const id of callIds) this.#seen.add(id);
  }

  /** The screen's state as it was read: its new calls wait their turn, those taken back leave. */
  update(state: ScreenState): void {
    if (this.#closed) return;
    const undone = new Set(state.lastCalls.filter((c) => c.undone).map((c) => c.callId));
    for (const item of this.#queue) {
      if (undone.has(item.id)) this.#say(item, { result: 'missed', reason: 'undone' });
    }
    this.#queue = this.#queue.filter((item) => !undone.has(item.id));
    // Its clips were still being read: it does not begin.
    if (this.#on !== null && this.#shown === null && undone.has(this.#on.id)) this.#dropped = true;
    const fresh = freshCalls(state, this.#seen);
    const joins = new Set(fresh.map((c) => c.callId));
    for (const call of state.lastCalls) {
      const isNew = !this.#seen.has(call.callId);
      this.#seen.add(call.callId);
      if (isNew && !joins.has(call.callId) && !call.undone && !call.reported) {
        this.#say({ id: call.callId, call }, { result: 'missed', reason: 'late' });
      }
    }
    this.#queue.push(...fresh.map((call) => ({ id: call.callId, call })));
    this.#tell();
    this.#settle();
    this.#pump();
  }

  /** «اختبار الصوت»: the chime and «الرقم واحد», after what sounds now. */
  test(): void {
    if (this.#closed) return;
    this.#tests += 1;
    this.#queue.unshift({ id: `test-${String(this.#tests)}`, call: null });
    this.#settle();
    this.#pump();
  }

  close(): void {
    this.#closed = true;
    clearTimeout(this.#timer);
  }

  #tell() {
    if (this.#closed) return;
    this.#deps.onChange({
      shown: this.#shown,
      waiting: this.#queue.flatMap((item) => (item.call ? [item.call] : [])),
    });
  }

  #say(item: Item, { result, reason }: Outcome) {
    if (item.call === null || this.#deps.voice() === null) return;
    const at = new Date(this.#deps.now()).toISOString();
    // These four only: a plan also holds its sounds, which neither the store nor the server takes.
    this.#deps.report({ callId: item.id, result, reason, at });
  }

  /** Begins the next call, once the last one's silence passed. */
  #pump(): void {
    if (this.#closed || this.#on !== null || this.#queue.length === 0) return;
    clearTimeout(this.#timer);
    const wait = this.#freeAt - Date.now();
    if (wait > 0) {
      this.#timer = setTimeout(() => {
        this.#pump();
      }, wait);
      return;
    }
    const item = this.#queue.shift();
    if (item === undefined) return;
    if (item.call && this.#deps.now() - Date.parse(item.call.at) > TV_RULES.callMaxAgeMs) {
      this.#say(item, { result: 'missed', reason: 'late' });
      this.#tell();
      this.#pump();
      return;
    }
    this.#on = item;
    this.#dropped = false;
    void this.#run(item);
  }

  async #run(item: Item): Promise<void> {
    const plan = await this.#plan(item);
    if (this.#closed) return;
    if (this.#dropped) {
      this.#on = null;
      this.#say(item, { result: 'missed', reason: 'undone' });
      this.#pump();
      return;
    }
    const { clips, speaker } = this.#deps;
    this.#soundOver = false;
    this.#shownAt = Date.now();
    this.#shown = { id: item.id, call: item.call, sounds: plan.parts.length > 0 };
    if (plan.parts.length > 0) {
      clips.setPlaying(true);
      const playing = speaker.play(plan.parts, plan.volume);
      this.#tell();
      const heard = await playing.done;
      clips.setPlaying(false);
      this.#freeAt = Date.now() + VOICE_TIMING.callGapMs;
      if (!heard) this.#deps.onBlocked(true);
      this.#say(item, heard ? plan : { result: 'silent', reason: 'blocked' });
      if (this.#gone()) return;
    } else {
      this.#tell();
      this.#say(item, plan);
    }
    this.#soundOver = true;
    this.#settle();
  }

  /** Closed since it was last asked: the page may go while a call sounds. */
  #gone(): boolean {
    return this.#closed;
  }

  /** Ends the flash when its time came, or waits for it. */
  #settle(): void {
    const on = this.#on;
    if (this.#closed || on === null || this.#shown === null || !this.#soundOver) return;
    clearTimeout(this.#timer);
    const hurried = this.#queue.length > 0 && this.#deps.voice() !== null;
    const least = isTest(on)
      ? TV_RULES.testMs
      : hurried
        ? PLAYER_RULES.waitingFlashMs
        : TV_RULES.flashMs;
    const left = this.#shownAt + least - Date.now();
    if (left > 0) {
      this.#timer = setTimeout(() => {
        this.#settle();
      }, left);
      return;
    }
    this.#on = null;
    this.#shown = null;
    this.#tell();
    this.#pump();
  }

  /** What to play for it now, and what that makes of the call. */
  async #plan(item: Item): Promise<Plan> {
    const { speaker, onBlocked } = this.#deps;
    const voice = this.#deps.voice();
    const hearing = this.#deps.hearing();
    const quiet = (outcome: Outcome): Plan => ({ ...outcome, parts: [], volume: 0 });
    if (voice === null) return quiet({ result: 'silent', reason: 'voice_off' });
    // A test is asked for by somebody who listens: only the voice off, or muted, keeps it silent.
    const tested = isTest(item) && !hearing.speaks && hearing.reason !== 'muted';
    if (!hearing.speaks && !tested) {
      return quiet({ result: 'silent', reason: hearing.reason });
    }
    const ready = await speaker.ready();
    onBlocked(!ready);
    if (!ready) return quiet({ result: 'silent', reason: 'blocked' });
    const volume = hearing.speaks && item.call !== null ? hearing.volume : voice.volume;
    if (item.call === null) return { ...(await this.#testParts()), volume };
    const said = await this.#callParts({
      ticketNumber: item.call.ticketNumber,
      phraseKey: item.call.phraseKey,
      times: voice.times,
    });
    return { ...said, volume };
  }

  async #testParts(): Promise<Omit<Plan, 'volume'>> {
    const keys = [CHIME_KEY, numberKey(PLAYER_RULES.testNumber)];
    const sounds = await Promise.all(keys.map((key) => this.#sound(key)));
    const parts = sounds.flatMap((sound) => (sound ? [{ sound, afterMs: 0 }] : []));
    return { parts, result: 'voice', reason: null };
  }

  /** The announcement with the clips that are whole; one found spoilt is left out and tried again. */
  async #callParts(call: AnnouncedCall): Promise<Omit<Plan, 'volume'>> {
    const { clips } = this.#deps;
    const spoilt = new Set<string>();
    const has = (key: string) => !spoilt.has(key) && (key === CHIME_KEY || clips.has(key));
    for (;;) {
      const said = announcement(call, has);
      const keys = [...new Set(said.clips.map((c) => c.key))];
      const sounds = new Map<string, Sound>();
      for (const key of keys) {
        const sound = await this.#sound(key);
        if (sound === null) spoilt.add(key);
        else sounds.set(key, sound);
      }
      if (sounds.size < keys.length) continue;
      const parts = said.clips.flatMap(({ key, afterMs }) => {
        const sound = sounds.get(key);
        return sound ? [{ sound, afterMs }] : [];
      });
      if (said.result === 'voice') return { parts, result: 'voice', reason: null };
      const lacks = [numberKey(call.ticketNumber), call.phraseKey ?? LOOK_KEY].find((k) => !has(k));
      const reason = lacks !== undefined && !clips.offers(lacks) ? 'clip_stopped' : 'clip_missing';
      return { parts, result: said.result, reason };
    }
  }

  /** The clip's sound; the chime of the app when the pack's is not there. */
  async #sound(key: string): Promise<Sound | null> {
    const { clips, speaker } = this.#deps;
    if (clips.has(key)) {
      const bytes = await clips.sound(key);
      const sound = bytes ? await speaker.decode(bytes) : null;
      if (sound !== null) return sound;
      await clips.spoilt(key);
    }
    return key === CHIME_KEY ? speaker.chime() : null;
  }
}
