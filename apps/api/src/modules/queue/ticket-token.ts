// A ticket's QR token (spec A-05 criteria 14–16; slice A-05-07): derived, not stored. An
// HMAC-SHA256 under a server key (identity's TicketLinks, from AUTH_HMAC_KEY) of the clinic, the
// appointment and the branch's local date, cut to 128 bits: 22 base64url characters, so the link
// `<clinic web>/q/<token>` stays short for a 26 mm QR, and a reprint the same day prints the same
// link. Without the key it is indistinguishable from random. Only its SHA-256 is stored; the
// row's id is the hash's first 128 bits (the public lookup's key). It expires at the end of the
// branch's day: the next local midnight in the branch's zone.
import { createHash, createHmac } from 'node:crypto';
import { dayBounds } from '../scheduling/index.ts';

export interface TicketTokenInput {
  tenantId: string;
  appointmentId: string;
  /** The branch's local date of the occurrence (YYYY-MM-DD). */
  date: string;
}

/** The server token of an appointment's ticket on a day. */
export function ticketToken(key: Buffer, input: TicketTokenInput): string {
  return createHmac('sha256', key)
    .update(`${input.tenantId}|${input.appointmentId}|${input.date}`)
    .digest()
    .subarray(0, 16)
    .toString('base64url');
}

/** What the database stores: SHA-256 (hex) of the token. */
export function ticketTokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** The row's id: the hash's first 128 bits as a UUID. */
export function ticketRowId(hash: string): string {
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    hash.slice(12, 16),
    hash.slice(16, 20),
    hash.slice(20, 32),
  ].join('-');
}

/** The end of the branch's day `date` in `zone` (its next local midnight). */
export function ticketExpiry(date: string, zone: string): Date {
  return dayBounds(date, zone).end;
}
