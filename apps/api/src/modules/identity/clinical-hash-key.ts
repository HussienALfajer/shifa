// The key of the hashes that tell a repeated clinical command from another write (slice A-07-02
// security review L4): derived from AUTH_HMAC_KEY with its own label, as the chart's is
// (chart-hash-key.ts), never logged. A note's sections are short and their keys known, so a plain
// hash kept in `clinical_command` could be guessed from a dump; without this key it cannot.
import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { IDENTITY_CONFIG, type IdentitySecrets } from './tokens.ts';

@Injectable()
export class ClinicalHashKey {
  readonly #key: Buffer;

  constructor(@Inject(IDENTITY_CONFIG) secrets: IdentitySecrets) {
    this.#key = createHmac('sha256', secrets.hmacKey).update('shifa clinical command').digest();
  }

  /** The hex HMAC of what a command carried. */
  of(sent: unknown): string {
    return createHmac('sha256', this.#key).update(JSON.stringify(sent)).digest('hex');
  }
}
