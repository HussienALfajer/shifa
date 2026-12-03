// The key and origin of tickets' public links (spec A-05 criteria 14–16; slice A-05-07). The
// identity module owns the server keys: the ticket token's key is derived from AUTH_HMAC_KEY with
// its own label, never logged; the queue module derives each token with it (ticket-token.ts) and
// builds the link `<clinic web>/q/<token>` here.
import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { CLINIC_WEB_URL, IDENTITY_CONFIG, type IdentitySecrets } from './tokens.ts';

@Injectable()
export class TicketLinks {
  /** The ticket token's HMAC key (label `shifa queue ticket token`). */
  readonly key: Buffer;
  readonly #origin: string;

  constructor(
    @Inject(IDENTITY_CONFIG) secrets: IdentitySecrets,
    @Inject(CLINIC_WEB_URL) clinicWebUrl: string,
  ) {
    this.key = createHmac('sha256', secrets.hmacKey).update('shifa queue ticket token').digest();
    this.#origin = clinicWebUrl.replace(/\/+$/, '');
  }

  /** The public status page of a ticket's token. */
  url(token: string): string {
    return `${this.#origin}/q/${token}`;
  }
}
