// The voice pack on the device (slice A-10-04; spec A-10 criteria 12, 16, 19, 34; edge cases "half
// the pack" and "the device clears its storage"). A play list is offered (read by the paired screen,
// or posted by the reception to its window); only the clips whose hash is not held are fetched, each
// checked against its hash before it is kept. Another version is used only once it is whole and
// nothing is playing; the same version with a clip stopped or approved applies at once. Until the
// first version is whole, the clips that came are already used. A clip found damaged when it is to
// be played is dropped and fetched again.
import type { PlayList } from '@shifa/contracts';
import { CHIME_KEY, LOOK_KEY } from '@shifa/contracts/voice';
import { jittered } from '../../../deadline.ts';
import { isPlayList } from '../tv-model.ts';
import type { StoredPack, VoiceStore } from './store.ts';

export const PACK_RULES = {
  /** Clips fetched at a time. */
  parallel: 4,
  /** After a round that left clips behind: 5 s, doubling, at most 5 min. */
  retryMs: 5000,
  retryMaxMs: 300_000,
} as const;

export interface PackState {
  /** The version held whole, which is the one in use. */
  version: string | null;
  /** 0–100 while a version is coming down, else null. */
  percent: number | null;
}

export interface VoicePackDeps {
  store: VoiceStore;
  /** The sound with this hash; null when the server does not have it (stopped meanwhile). */
  fetchClip: (sha256: string) => Promise<ArrayBuffer | null>;
  onChange: (state: PackState) => void;
}

const hex = (bytes: ArrayBuffer) =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256Of(bytes: ArrayBuffer): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', bytes));
}

/** What is said most first: the chime, «انظر إلى الشاشة», the places, then the numbers in order. */
function rank(key: string): number {
  if (key === CHIME_KEY) return 0;
  if (key === LOOK_KEY) return 1;
  const number = /^n\.(\d+)$/.exec(key)?.[1];
  return number === undefined ? 2 : 2 + Number(number);
}

const hashesOf = (list: PlayList): string[] => [
  ...new Set(
    Object.entries(list.clips)
      .sort(([a], [b]) => rank(a) - rank(b))
      .map(([, clip]) => clip.sha256),
  ),
];

/** The bytes when they are the sound with this hash. */
async function whole(bytes: ArrayBuffer, sha256: string): Promise<ArrayBuffer | null> {
  try {
    return (await sha256Of(bytes)) === sha256 ? bytes : null;
  } catch {
    return null;
  }
}

export class VoicePack {
  readonly #deps: VoicePackDeps;
  #held = new Set<string>();
  #current: StoredPack | null = null;
  #next: StoredPack | null = null;
  #playing = false;
  #running = false;
  #again = false;
  #attempt = 0;
  #closed = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(deps: VoicePackDeps) {
    this.#deps = deps;
  }

  /** Reads what the device holds; it speaks from it at once, with no network. */
  async open(): Promise<void> {
    const { store } = this.#deps;
    const [held, current, next] = await Promise.all([
      store.held(),
      store.pack('current'),
      store.pack('next'),
    ]);
    if (this.#closed) return;
    this.#held = held;
    // One that is not a play list is as if it were not there: the server's is asked for anew.
    const sane = (pack: StoredPack | undefined) => (pack && isPlayList(pack.list) ? pack : null);
    this.#current ??= sane(current);
    this.#next ??= sane(next);
    this.#tell();
    this.#fetchMissing();
  }

  close(): void {
    this.#closed = true;
    clearTimeout(this.#timer);
  }

  get state(): PackState {
    const coming = this.#next;
    const all = coming ? hashesOf(coming.list) : [];
    const here = all.filter((hash) => this.#held.has(hash)).length;
    return {
      version: this.#current?.list.packVersion ?? null,
      percent: coming === null ? null : Math.floor((100 * here) / Math.max(1, all.length)),
    };
  }

  /** The newest list's mark, to ask whether it changed. */
  get etag(): string | null {
    return (this.#next ?? this.#current)?.etag ?? null;
  }

  /** The list in use: the whole version, or the first one while it still comes. */
  get #used(): PlayList | null {
    return (this.#current ?? this.#next)?.list ?? null;
  }

  /** Whether the clip can be played now. */
  has(key: string): boolean {
    const clip = this.#used?.clips[key];
    return clip !== undefined && this.#held.has(clip.sha256);
  }

  /** Whether the version offers the clip at all (stopped, or not approved, when it does not). */
  offers(key: string): boolean {
    return this.#used?.clips[key] !== undefined;
  }

  /** The clip's sound, checked; null when it is damaged, and then it is fetched again. */
  async sound(key: string): Promise<ArrayBuffer | null> {
    const clip = this.#used?.clips[key];
    if (!clip) return null;
    const bytes = await this.#deps.store.clip(clip.sha256).catch(() => undefined);
    const sound = bytes ? await whole(bytes, clip.sha256) : null;
    if (sound === null) await this.spoilt(key);
    return sound;
  }

  /** The clip could not be played: dropped and fetched again. */
  async spoilt(key: string): Promise<void> {
    const clip = this.#used?.clips[key];
    if (!clip || !this.#held.delete(clip.sha256)) return;
    await this.#deps.store.dropClips([clip.sha256]).catch(() => undefined);
    this.#fetchMissing();
  }

  /** A play list, as the server has it now. */
  async offer(list: PlayList, etag: string | null = null): Promise<void> {
    const pack = { list, etag };
    const { store } = this.#deps;
    if (this.#current?.list.packVersion === list.packVersion) {
      // The same version: a clip stopped or approved applies at once.
      this.#current = pack;
      this.#next = null;
      await store.setPack('current', pack).catch(() => undefined);
      await store.setPack('next', null).catch(() => undefined);
    } else {
      this.#next = pack;
      await store.setPack('next', pack).catch(() => undefined);
    }
    this.#attempt = 0;
    this.#tell();
    this.#fetchMissing();
  }

  /** Asks for what is still missing without waiting for the next round. */
  retry(): void {
    this.#attempt = 0;
    if (!this.#running && this.#missing().length > 0) this.#fetchMissing();
  }

  /** A version is never changed while a call sounds. */
  setPlaying(playing: boolean): void {
    this.#playing = playing;
    if (!playing) void this.#adopt();
  }

  #tell() {
    if (!this.#closed) this.#deps.onChange(this.state);
  }

  /** Of the version to come, when there is one: the server no longer has what only the last held. */
  #missing(): string[] {
    const wanted = this.#next ?? this.#current;
    return wanted === null ? [] : hashesOf(wanted.list).filter((hash) => !this.#held.has(hash));
  }

  #fetchMissing() {
    if (this.#closed) return;
    if (this.#running) {
      this.#again = true;
      return;
    }
    clearTimeout(this.#timer);
    this.#running = true;
    void this.#round().finally(() => {
      this.#running = false;
      if (this.#again) {
        this.#again = false;
        this.#fetchMissing();
      } else if (!this.#closed && this.#missing().length > 0) {
        const wait = Math.min(PACK_RULES.retryMaxMs, PACK_RULES.retryMs * 2 ** this.#attempt);
        this.#attempt += 1;
        this.#timer = setTimeout(() => {
          this.#fetchMissing();
        }, jittered(wait));
      }
    });
  }

  async #round(): Promise<void> {
    const queue = this.#missing();
    let failures = 0;
    const worker = async () => {
      // A dead line fails every clip: a few are enough to know, the next round tries again.
      for (let hash = queue.shift(); hash !== undefined && failures < 4; hash = queue.shift()) {
        if (this.#closed || this.#again) return;
        const kept = await this.#fetchOne(hash).catch(() => false);
        if (kept) this.#tell();
        else failures += 1;
      }
    };
    await Promise.all(Array.from({ length: PACK_RULES.parallel }, worker));
    await this.#adopt();
  }

  async #fetchOne(hash: string): Promise<boolean> {
    const bytes = await this.#deps.fetchClip(hash);
    const sound = bytes ? await whole(bytes, hash) : null;
    if (sound === null || this.#closed) return false;
    await this.#deps.store.putClip(hash, sound);
    this.#held.add(hash);
    return true;
  }

  /** The next version becomes the one in use, and what no version needs is deleted. */
  async #adopt(): Promise<void> {
    const next = this.#next;
    if (next === null || this.#playing || this.#closed) return;
    if (hashesOf(next.list).some((hash) => !this.#held.has(hash))) return;
    const { store } = this.#deps;
    this.#current = next;
    this.#next = null;
    this.#tell();
    const needed = new Set(hashesOf(next.list));
    const gone = [...this.#held].filter((hash) => !needed.has(hash));
    for (const hash of gone) this.#held.delete(hash);
    await store.setPack('current', next).catch(() => undefined);
    await store.setPack('next', null).catch(() => undefined);
    await store.dropClips(gone).catch(() => undefined);
  }
}
