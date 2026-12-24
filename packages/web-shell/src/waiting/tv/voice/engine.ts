// A speaking screen's parts put together (slice A-10-04; spec A-10 criteria 12–19, 21): the pack kept
// on the device, the calls in their order, the browser's permission to sound, and what is reported.
// Both tiers use it: the paired screen feeds it from the API, the reception's window from the
// reception. Nothing here reads the network but the clips, by their hash.
import type { CallReport, PlayList, ScreenState, SoundReport } from '@shifa/contracts';
import { hearingAt, type ScreenSound, soundNow } from './hearing.ts';
import { VoicePack } from './pack.ts';
import { CallPlayer, type PlayerView } from './player.ts';
import type { Speaker } from './speaker.ts';
import { DEVICE_SCOPE, type ReportScope, type VoiceStore } from './store.ts';

export const ENGINE_RULES = {
  /** A quiet time begins and ends by the clock: looked at this often. */
  tickMs: 10_000,
  /** The server takes the results of today's calls: older ones are never asked for. */
  keepMs: 24 * 60 * 60_000,
} as const;

export interface VoiceView extends PlayerView {
  sound: ScreenSound;
  /** «اضغط لتفعيل الصوت» is needed. */
  tap: boolean;
}

export interface VoiceReportOut {
  results: CallReport[];
  sound: SoundReport;
}

export interface EngineDeps {
  store: VoiceStore;
  speaker: Speaker;
  scope: ReportScope;
  fetchClip: (sha256: string) => Promise<ArrayBuffer | null>;
  onView: (view: VoiceView) => void;
  /** A result, or another state of the sound, is there to be sent (`outgoing()`). */
  onReport: () => void;
}

export const SILENT_VIEW: VoiceView = {
  shown: null,
  waiting: [],
  sound: { state: 'off', percent: null, packVersion: null, until: null },
  tap: false,
};

/** What the staff are told of the sound: a download in steps of ten. */
const reportOf = ({ state, percent, packVersion }: ScreenSound): SoundReport => ({
  state,
  percent: percent === null ? null : Math.floor(percent / 10) * 10,
  packVersion,
});

export class VoiceEngine {
  readonly #deps: EngineDeps;
  readonly #pack: VoicePack;
  readonly #player: CallPlayer;
  #state: ScreenState | null = null;
  /** The server's clock less this device's. */
  #offset = 0;
  #blocked = false;
  #asked = false;
  #pressing = false;
  #calls: PlayerView = { shown: null, waiting: [] };
  #told = '';
  #closed = false;
  readonly #timer: ReturnType<typeof setInterval>;

  constructor(deps: EngineDeps) {
    this.#deps = deps;
    const { store, speaker, scope, fetchClip } = deps;
    this.#pack = new VoicePack({
      store,
      fetchClip,
      onChange: () => {
        this.#tell();
      },
    });
    this.#player = new CallPlayer({
      clips: this.#pack,
      speaker,
      now: () => this.now(),
      hearing: () => this.#hearing(),
      voice: () => this.#state?.voice ?? null,
      report: (report) => {
        void store
          .addReport(scope, report)
          .catch(() => undefined)
          .then(() => {
            if (!this.#closed) deps.onReport();
          });
      },
      onBlocked: (blocked) => {
        this.#setBlocked(blocked);
      },
      onChange: (view) => {
        this.#calls = view;
        this.#tell();
      },
    });
    speaker.onChange(() => {
      void this.#ask();
    });
    this.#timer = setInterval(() => {
      this.#tell();
    }, ENGINE_RULES.tickMs);
  }

  /** Reads the pack the device holds, and the calls it already answered for. */
  async open(): Promise<void> {
    const told = await this.#deps.store.reports(this.#deps.scope).catch(() => []);
    this.#player.skip(told.map((r) => r.callId));
    const old = told.filter((r) => Date.now() - Date.parse(r.at) > ENGINE_RULES.keepMs);
    if (old.length > 0) await this.sent(old.map((r) => r.callId));
    await this.#pack.open().catch(() => undefined);
  }

  close(): void {
    this.#closed = true;
    clearInterval(this.#timer);
    this.#player.close();
    this.#pack.close();
    this.#deps.speaker.close();
  }

  now(): number {
    return Date.now() + this.#offset;
  }

  get etag(): string | null {
    return this.#pack.etag;
  }

  update(state: ScreenState): void {
    if (this.#closed) return;
    if (this.#state?.now !== state.now) this.#offset = Date.parse(state.now) - Date.now();
    this.#state = state;
    this.#player.update(state);
    // Whether the browser lets it sound is asked once it ought to, not at the first call. The
    // reception's window that only shows is asked too: it speaks the moment the internet is lost.
    const window = this.#deps.scope !== DEVICE_SCOPE;
    if (!this.#asked && state.voice && (state.voice.speaks || window)) void this.#ask();
    this.#tell();
  }

  offer(list: PlayList, etag: string | null = null): void {
    if (!this.#closed) void this.#pack.offer(list, etag);
  }

  /** The network is back, or the server answered: clips still missing are asked for now. */
  retry(): void {
    if (!this.#closed) this.#pack.retry();
  }

  test(): void {
    this.#player.test();
  }

  /** Somebody pressed the screen (call it inside the press): it sounds, and says so once. */
  press(): void {
    if (!this.#blocked || this.#pressing) return;
    this.#pressing = true;
    this.#deps.speaker.unlock();
    void this.#ask().then((ready) => {
      this.#pressing = false;
      if (ready && !this.#closed) this.test();
    });
  }

  /** What is to be sent now. */
  async outgoing(): Promise<VoiceReportOut> {
    const results = await this.#deps.store.reports(this.#deps.scope).catch(() => []);
    return { results, sound: reportOf(this.#sound()) };
  }

  /** The server took these. */
  async sent(callIds: readonly string[]): Promise<void> {
    await this.#deps.store.dropReports(this.#deps.scope, callIds).catch(() => undefined);
  }

  #hearing() {
    const state = this.#state;
    return hearingAt(state?.voice ?? null, state?.timeZone ?? 'UTC', this.now());
  }

  #sound(): ScreenSound {
    return soundNow(this.#hearing(), this.#blocked, this.#pack.state);
  }

  async #ask(): Promise<boolean> {
    this.#asked = true;
    const ready = await this.#deps.speaker.ready();
    if (!this.#closed) this.#setBlocked(!ready);
    return ready;
  }

  #setBlocked(blocked: boolean) {
    if (this.#blocked === blocked) return;
    this.#blocked = blocked;
    this.#tell();
  }

  #tell() {
    if (this.#closed) return;
    const sound = this.#sound();
    // One that only shows is reported as such, and still says that it needs the press.
    const tap = this.#blocked && sound.state !== 'off';
    this.#deps.onView({ ...this.#calls, sound, tap });
    const told = JSON.stringify(reportOf(sound));
    if (told === this.#told || this.#state === null) return;
    this.#told = told;
    this.#deps.onReport();
  }
}
