// The public QR read's rate limit (slice A-05-07): per address (an IPv4 address, or an IPv6 /48:
// identity's networkOf), 120 reads a minute (a waiting room behind one Wi-Fi: 30 phones every
// 20 s) and 20 misses (an unknown or expired token) per 10 minutes; past either, 429 with the
// seconds left in the window. Fixed windows counted in memory per API process: a read must stay
// cheap, and a database counter would put a write on every patient's 20-second refresh. Keys are
// an HMAC of the network under a key made at start (no address is kept), and the map is bounded:
// when full, ended windows go first, then the oldest. The reverse proxy's limit stands in front
// (production note).
import { createHmac, randomBytes } from 'node:crypto';
import { networkOf } from '../identity/index.ts';

export const PUBLIC_QUEUE_LIMITS = {
  reads: 120,
  readWindowMs: 60_000,
  misses: 20,
  missWindowMs: 10 * 60_000,
  /** Addresses tracked per kind at most. */
  maxKeys: 50_000,
} as const;

interface Window {
  start: number;
  count: number;
}

class FixedWindows {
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
    if (this.#windows.size >= PUBLIC_QUEUE_LIMITS.maxKeys) this.#evict(now);
    this.#windows.set(key, { start: now, count: 1 });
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
      if (!ended && this.#windows.size < PUBLIC_QUEUE_LIMITS.maxKeys) break;
      this.#windows.delete(key);
    }
  }
}

export class PublicQueueLimiter {
  readonly #key = randomBytes(32);
  readonly #reads = new FixedWindows(PUBLIC_QUEUE_LIMITS.reads, PUBLIC_QUEUE_LIMITS.readWindowMs);
  readonly #misses = new FixedWindows(PUBLIC_QUEUE_LIMITS.misses, PUBLIC_QUEUE_LIMITS.missWindowMs);

  /** The counting key of `ip`. */
  keyOf(ip: string): string {
    return createHmac('sha256', this.#key).update(networkOf(ip)).digest('base64url');
  }

  /**
   * Counts a read for `key`; the seconds to wait when the address used up its reads, else null
   * (a refused read is not counted).
   */
  read(key: string, now: number): number | null {
    const wait = this.#reads.blocked(key, now);
    if (wait !== null) return wait;
    this.#reads.add(key, now);
    return null;
  }

  /**
   * Counts a miss (an unknown or expired token) for `key`; the seconds to wait when the address
   * already used up its misses (the miss is then answered 429), else null. Misses never block a
   * found token (security review M1: 20 bad requests on a waiting room's Wi-Fi must not take
   * every patient's page away).
   */
  miss(key: string, now: number): number | null {
    const wait = this.#misses.blocked(key, now);
    if (wait !== null) return wait;
    this.#misses.add(key, now);
    return null;
  }
}
