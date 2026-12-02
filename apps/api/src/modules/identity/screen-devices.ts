// Waiting-room TVs before and after pairing (spec A-05 criterion 19; slice A-05-06): the identity
// module owns the auth path (shifa_auth) and the server keys, so it holds both halves that need
// no clinic yet.
// * Pairing codes (`screen_pairing`, reached by shifa_auth alone): a TV asks for a 6-digit code
//   (10 per IP per 15 minutes, counted on the rows; the IP kept as an HMAC, IPv6 by its /64), polls
//   it with its poll token (SHA-256 at rest) and, once the owner entered the code, takes its
//   device token once: the token is kept sealed (AES-256-GCM, AAD the row id) until that poll.
//   The code is kept as an HMAC; rows are deleted an hour after they expire.
// * Device tokens: `v1.<tenant>.<screen>.<secret>.<mac>`, the MAC an HMAC-SHA256 under a key of
//   its own. A token is checked here before any clinic data is read, so only a token the API
//   minted names a clinic; the clinic's screen row then holds SHA-256(secret).
// Every key is derived from AUTH_HMAC_KEY with its own label; none is ever logged.
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { SCREEN_RULES, SCREEN_TOKEN, type ScreenDeviceKind } from '@shifa/contracts';
import { type AuthDb, screenPairing } from '@shifa/db';
import { and, count, eq, gt, gte, isNull, lt, sql } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { ipKey } from './ip-key.ts';
import { AUTH_DB, IDENTITY_CONFIG, type IdentitySecrets } from './tokens.ts';

const MINUTE = 60_000;
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/**
 * The network a code request is counted on: an IPv4 address, or an IPv6 /48 (security review 3:
 * one site holds a /48, so counting /64s would let it ask for 65,536 times as many codes).
 */
export function networkOf(ip: string): string {
  const key = ipKey(ip);
  if (!key.endsWith('::/64')) return key;
  return `${key.split(':').slice(0, 3).join(':')}::/48`;
}

/** The kind of device from its user agent (a key the client names). */
export function deviceKindOf(userAgent: string | undefined): ScreenDeviceKind {
  const ua = userAgent ?? '';
  if (/Fully ?Kiosk/i.test(ua)) return 'fully_kiosk';
  if (/Android/i.test(ua) && /(TV|BRAVIA|AFT|SmartTV|GoogleTV|Chromecast)/i.test(ua)) {
    return 'android_tv';
  }
  if (ua.includes('Mozilla/')) return 'browser';
  return 'other';
}

/** A minted device token, and what its screen row stores. */
export interface MintedToken {
  token: string;
  /** SHA-256 (hex) of the token's secret. */
  secretHash: string;
}

/** A device token whose MAC holds: the clinic and screen it names. */
export interface VerifiedToken {
  tenantId: string;
  screenId: string;
  secretHash: string;
}

export type PairingClaim = 'invalid' | 'expired' | { deviceKind: ScreenDeviceKind };
export type PairingPoll =
  | { status: 'pending' | 'expired' }
  | { status: 'paired'; deviceToken: string }
  | null;

@Injectable()
export class ScreenDevices {
  readonly #codeKey: Buffer;
  readonly #ipKey: Buffer;
  readonly #sealKey: Buffer;
  readonly #tokenKey: Buffer;

  constructor(
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(IDENTITY_CONFIG) secrets: IdentitySecrets,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {
    const derive = (label: string) => createHmac('sha256', secrets.hmacKey).update(label).digest();
    this.#codeKey = derive('shifa screen pairing code');
    this.#ipKey = derive('shifa screen pairing ip');
    this.#sealKey = derive('shifa screen pairing seal');
    this.#tokenKey = derive('shifa screen device token');
  }

  #codeHmac(code: string): string {
    return createHmac('sha256', this.#codeKey).update(code).digest('hex');
  }

  #mac(tenantId: string, screenId: string, secret: string): string {
    return createHmac('sha256', this.#tokenKey)
      .update(`${tenantId}.${screenId}.${secret}`)
      .digest('base64url');
  }

  /** A new token for the screen; its secret's hash goes on the screen row. */
  mint(tenantId: string, screenId: string): MintedToken {
    const secret = randomBytes(32).toString('base64url');
    const mac = this.#mac(tenantId, screenId, secret);
    return { token: `v1.${tenantId}.${screenId}.${secret}.${mac}`, secretHash: sha256(secret) };
  }

  /** The clinic and screen a token names, or null for anything the API did not mint. */
  verify(token: string): VerifiedToken | null {
    const m = SCREEN_TOKEN.exec(token);
    if (!m) return null;
    const [, tenantId = '', screenId = '', secret = '', mac = ''] = m;
    const expected = Buffer.from(this.#mac(tenantId, screenId, secret));
    const given = Buffer.from(mac);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
    return { tenantId, screenId, secretHash: sha256(secret) };
  }

  #seal(token: string, rowId: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.#sealKey, iv);
    cipher.setAAD(Buffer.from(rowId));
    const body = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
  }

  #open(sealed: string, rowId: string): string {
    const raw = Buffer.from(sealed, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', this.#sealKey, raw.subarray(0, 12));
    decipher.setAAD(Buffer.from(rowId));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
  }

  /** A new code for the TV at `ip`; 429 `rate_limited` past 10 per 15 minutes. */
  async createCode(
    ip: string,
    userAgent: string | undefined,
  ): Promise<{ code: string; pollToken: string; expiresAt: string }> {
    const now = this.clock.now();
    const ipHmac = createHmac('sha256', this.#ipKey).update(networkOf(ip)).digest('hex');
    const expiresAt = new Date(now.getTime() + SCREEN_RULES.codeMinutes * MINUTE);
    const pollToken = randomBytes(32).toString('base64url');
    return this.authDb.withAuth(async (tx) => {
      // One address's requests are counted one at a time (no burst past the limit).
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${ipHmac}, 7306))`);
      const since = new Date(now.getTime() - SCREEN_RULES.codeRateMinutes * MINUTE);
      const [made] = await tx
        .select({ n: count() })
        .from(screenPairing)
        .where(and(eq(screenPairing.ipHmac, ipHmac), gte(screenPairing.createdAt, since)));
      if ((made?.n ?? 0) >= SCREEN_RULES.codesPerIp) throw new ApiError(429, 'rate_limited');
      // At most 2% of the code space is live at once (security review 3): a typed code then
      // hits a stranger's live code at most 1 time in 50, even when someone fills the cap.
      const [live] = await tx
        .select({ n: count() })
        .from(screenPairing)
        .where(and(gt(screenPairing.expiresAt, now), isNull(screenPairing.pairedAt)));
      if ((live?.n ?? 0) >= SCREEN_RULES.liveCodesMax) throw new ApiError(429, 'rate_limited');
      await tx
        .delete(screenPairing)
        .where(lt(screenPairing.expiresAt, new Date(now.getTime() - 60 * MINUTE)));
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
        const values = {
          codeHmac: this.#codeHmac(code),
          pollHash: sha256(pollToken),
          ipHmac,
          deviceKind: deviceKindOf(userAgent),
          expiresAt,
          pairedAt: null,
          sealed: null,
          deliveredAt: null,
          createdAt: now,
        };
        // An expired code's value is free again: its row is taken over (its TV's poll then
        // answers 404 and it asks for a new code). A live code's value is not.
        const [row] = await tx
          .insert(screenPairing)
          .values(values)
          .onConflictDoUpdate({
            target: screenPairing.codeHmac,
            set: values,
            setWhere: lt(screenPairing.expiresAt, now),
          })
          .returning({ id: screenPairing.id });
        if (row) return { code, pollToken, expiresAt: expiresAt.toISOString() };
      }
      throw new ApiError(429, 'rate_limited');
    });
  }

  /**
   * The owner entered `code` for a screen: when it is a live, unused code, it is spent and the
   * token kept sealed for its TV's next poll. A spent or unknown code is `invalid`.
   */
  claim(code: string, token: string): Promise<PairingClaim> {
    const now = this.clock.now();
    return this.authDb.withAuth(async (tx) => {
      const [row] = await tx
        .select()
        .from(screenPairing)
        .where(eq(screenPairing.codeHmac, this.#codeHmac(code)))
        .for('update');
      if (row?.pairedAt !== null) return 'invalid';
      if (row.expiresAt <= now) return 'expired';
      // The code is spent: its value no longer names this row, so it is free for another TV
      // and the same code entered again answers `invalid`.
      await tx
        .update(screenPairing)
        .set({
          pairedAt: now,
          sealed: this.#seal(token, row.id),
          codeHmac: this.#codeHmac(`spent:${randomBytes(16).toString('hex')}`),
        })
        .where(eq(screenPairing.id, row.id));
      return { deviceKind: row.deviceKind };
    });
  }

  /** The TV's poll: pending, expired, or paired with its token once; null for an unknown token. */
  poll(pollToken: string): Promise<PairingPoll> {
    const now = this.clock.now();
    return this.authDb.withAuth(async (tx) => {
      const [row] = await tx
        .select()
        .from(screenPairing)
        .where(eq(screenPairing.pollHash, sha256(pollToken)))
        .for('update');
      if (row?.deliveredAt !== null) return null;
      if (row.pairedAt !== null && row.sealed !== null) {
        const deviceToken = this.#open(row.sealed, row.id);
        await tx
          .update(screenPairing)
          .set({ sealed: null, deliveredAt: now })
          .where(eq(screenPairing.id, row.id));
        return { status: 'paired', deviceToken };
      }
      return { status: row.expiresAt <= now ? 'expired' : 'pending' };
    });
  }
}
