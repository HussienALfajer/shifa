// The public QR read's rate limit (slice A-05-07): per address (an IPv4 address, or an IPv6 /48:
// identity's networkOf), 120 reads a minute (a waiting room behind one Wi-Fi: 30 phones every
// 20 s) and 20 misses (an unknown or expired token) per 10 minutes; past either, 429 with the
// seconds left in the window. Keys are an HMAC of the network under a key made at start (no
// address is kept). The reverse proxy's limit stands in front (production note).
import { createHmac, randomBytes } from 'node:crypto';
import { FixedWindows, WINDOW_MAX_KEYS } from '../../platform/fixed-windows.ts';
import { networkOf } from '../identity/index.ts';

export const PUBLIC_QUEUE_LIMITS = {
  reads: 120,
  readWindowMs: 60_000,
  misses: 20,
  missWindowMs: 10 * 60_000,
  /** Addresses tracked per kind at most. */
  maxKeys: WINDOW_MAX_KEYS,
} as const;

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
    return this.#reads.take(key, now);
  }

  /**
   * Counts a miss (an unknown or expired token) for `key`; the seconds to wait when the address
   * already used up its misses (the miss is then answered 429), else null. Misses never block a
   * found token (security review M1: 20 bad requests on a waiting room's Wi-Fi must not take
   * every patient's page away).
   */
  miss(key: string, now: number): number | null {
    return this.#misses.take(key, now);
  }
}
