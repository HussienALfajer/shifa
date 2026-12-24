// Fixed windows counted in memory per API process (A-05-07, A-11a-02): for reads that must stay
// cheap, where a database counter would put a write on each. The map is bounded: when full, ended
// windows go first, then the oldest. Callers keep no address: a key is an HMAC of it.

/** Keys tracked at most. */
export const WINDOW_MAX_KEYS = 50_000;

interface Window {
  start: number;
  count: number;
}

export class FixedWindows {
  readonly #windows = new Map<string, Window>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  /** Seconds until the window of `key` ends when it is used up at `now`, else null. */
  blocked(key: string, now: number): number | null {
    const w = this.#live(key, now);
    if (!w || w.count < this.limit) return null;
    return Math.max(1, Math.ceil((w.start + this.windowMs - now) / 1000));
  }

  /** Counts one for `key` at `now`. */
  add(key: string, now: number): void {
    const w = this.#live(key, now);
    if (w) {
      w.count += 1;
      return;
    }
    if (this.#windows.size >= WINDOW_MAX_KEYS) this.#evict(now);
    this.#windows.set(key, { start: now, count: 1 });
  }

  /** Counts one, or answers the seconds to wait when `key` is used up (then not counted). */
  take(key: string, now: number): number | null {
    const wait = this.blocked(key, now);
    if (wait === null) this.add(key, now);
    return wait;
  }

  #live(key: string, now: number): Window | undefined {
    const w = this.#windows.get(key);
    if (w && now - w.start >= this.windowMs) {
      this.#windows.delete(key);
      return undefined;
    }
    return w;
  }

  /**
   * A window is inserted when it starts (an ended one is deleted first), so the Map's order is
   * the start order: ended windows lead, and the scan stops at the first live one once there is
   * room again (security review L1: no full scan per new address).
   */
  #evict(now: number): void {
    for (const [key, w] of this.#windows) {
      const ended = now - w.start >= this.windowMs;
      if (!ended && this.#windows.size < WINDOW_MAX_KEYS) break;
      this.#windows.delete(key);
    }
  }
}
