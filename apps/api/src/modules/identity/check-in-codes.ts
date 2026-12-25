// The code of the day on a branch's waiting-room screen (spec A-11b criteria 20, 47, 67; slice A-11b-04):
// derived, not stored. An HMAC under a server key (from AUTH_HMAC_KEY with its own label, never
// logged) of the clinic, the branch and the branch's local date, cut to four characters that are not
// mistaken for each other. It proves only that somebody read the screen today: what it opens is the
// arrival of the account's own appointments, and guesses are counted.
import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { IDENTITY_CONFIG, type IdentitySecrets } from './tokens.ts';

/** 32 letters and digits, without 0, 1, I and O. */
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const LENGTH = 4;
/** Before the code in the QR, so that no other QR in the hall is taken for one. */
const QR_PREFIX = 'SHIFA-';

@Injectable()
export class CheckInCodes {
  readonly #key: Buffer;

  constructor(@Inject(IDENTITY_CONFIG) secrets: IdentitySecrets) {
    this.#key = createHmac('sha256', secrets.hmacKey).update('shifa check-in code').digest();
  }

  /** `date`: the branch's local date (YYYY-MM-DD). */
  of({ tenantId, branchId, date }: { tenantId: string; branchId: string; date: string }): string {
    const mac = createHmac('sha256', this.#key).update(`${tenantId}|${branchId}|${date}`).digest();
    return [...mac.subarray(0, LENGTH)].map((byte) => ALPHABET.charAt(byte % 32)).join('');
  }

  /** Plain text: the app's own camera reads it, and no browser opens it. */
  qrOf(code: string): string {
    return `${QR_PREFIX}${code}`;
  }

  /** What was scanned or typed, as a code. */
  read(sent: string): string {
    const plain = sent.toUpperCase().replace(/\s/gu, '');
    return plain.startsWith(QR_PREFIX) ? plain.slice(QR_PREFIX.length) : plain;
  }
}
