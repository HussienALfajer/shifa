// The public site's rate limits (A-11a-02), per network as the QR page's (queue/public-limit.ts):
// generous, since a clinic's Wi-Fi or a phone company's gateway is one network; an address nobody
// has costs more, against guessing. A key is an HMAC under a key made at start: no address is
// kept. The reverse proxy's limit stands in front. An owner's address check is counted per member.
import { createHmac, randomBytes } from 'node:crypto';
import { ApiError } from '../../platform/errors.ts';
import { FixedWindows } from '../../platform/fixed-windows.ts';
import { networkOf } from '../identity/index.ts';

const MINUTE = 60_000;
export const PUBLIC_SITE_LIMITS = {
  reads: 240,
  /** A type's free time is computed on each read. */
  times: 90,
  tiles: 1200,
  misses: 60,
  visits: 60,
  /** Times held (A-11a-04): a device keeps one, and a family's Wi-Fi is one network. */
  holds: 30,
  addressChecks: 60,
} as const;
type Kind = keyof typeof PUBLIC_SITE_LIMITS;

export class PublicSiteLimiter {
  readonly #key = randomBytes(32);
  readonly #windows = Object.fromEntries(
    Object.entries(PUBLIC_SITE_LIMITS).map(([kind, limit]) => [
      kind,
      new FixedWindows(limit, MINUTE),
    ]),
  ) as Record<Kind, FixedWindows>;

  /** The counting key of an address. */
  keyOf(ip: string): string {
    return createHmac('sha256', this.#key).update(networkOf(ip)).digest('base64url');
  }

  /** Counts one, or 429 with the seconds to wait. */
  take(kind: Kind, key: string, now: Date): void {
    const wait = this.#windows[kind].take(key, now.getTime());
    if (wait !== null) throw ApiError.rateLimited(wait);
  }
}
