// The chart replay hash's key (spec A-05 criterion 28; slice A-05-08; backlog A-03-02 security
// review L3). The identity module owns the server keys: this one is derived from AUTH_HMAC_KEY with
// its own label, never logged or stored; the patients module keys `patient.create_hash` with it
// (charts.ts `requestHash`), so a dump of the database cannot confirm guessed names and phones.
import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { IDENTITY_CONFIG, type IdentitySecrets } from './tokens.ts';

/** The chart replay hash's HMAC key from the server's AUTH_HMAC_KEY. */
export function chartHashKey(hmacKey: string): Buffer {
  return createHmac('sha256', hmacKey).update('shifa chart replay hash').digest();
}

@Injectable()
export class ChartHashKey {
  readonly key: Buffer;

  constructor(@Inject(IDENTITY_CONFIG) secrets: IdentitySecrets) {
    this.key = chartHashKey(secrets.hmacKey);
  }
}
