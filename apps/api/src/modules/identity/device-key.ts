// The key of what a member's browser keeps for later (slice A-07-16, ADR-0057): text, readings and
// files that the server has not taken yet. Derived from AUTH_HMAC_KEY with its own label, one per
// clinic and member, so nothing is stored; it is given to that member's own session only and never
// logged. A browser holds it in memory, so what is kept on a shared computer opens again only when
// the same member signs in to the same clinic.
import { createHmac, hkdfSync } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { DeviceKey } from '@shifa/contracts';
import type { Principal } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { IDENTITY_CONFIG, type IdentitySecrets } from './tokens.ts';

const KEY_BYTES = 32;

@Injectable()
export class DeviceKeys {
  readonly #root: Buffer;

  constructor(@Inject(IDENTITY_CONFIG) secrets: IdentitySecrets) {
    this.#root = createHmac('sha256', secrets.hmacKey).update('shifa device store').digest();
  }

  /** The member's key in the clinic of their session. */
  of({ tenantId, userId, support }: Principal): DeviceKey {
    // Support writes nothing, so it keeps nothing.
    if (support || tenantId === null) throw new ApiError(403, 'forbidden');
    const info = `shifa/device/v1|${tenantId}|${userId}`;
    const key = Buffer.from(hkdfSync('sha256', this.#root, '', info, KEY_BYTES));
    return { tenantId, userId, key: key.toString('base64') };
  }
}
