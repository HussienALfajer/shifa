// Slice A-05-07 (spec A-05 criteria 14, 16): a ticket's QR token is derived, not stored: an
// HMAC-SHA256 under a server key of clinic · appointment · the branch's local date, cut to 128
// bits, 22 base64url characters, the same for the same inputs (a reprint prints the same QR) and
// different for another appointment, clinic, date or key. Only its SHA-256 is stored, the row's
// id being the hash's first 128 bits. It expires at the end of the branch's day: the next local
// midnight in the branch's zone, daylight saving included.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  ticketExpiry,
  ticketRowId,
  ticketToken,
  ticketTokenHash,
} from '../../src/modules/queue/ticket-token.ts';

const KEY = Buffer.alloc(32, 7);
const OTHER_KEY = Buffer.alloc(32, 8);
const T1 = '0f8f5f7e-1d2c-4b3a-9e8d-7c6b5a493827';
const T2 = '1f8f5f7e-1d2c-4b3a-9e8d-7c6b5a493827';
const A1 = '5d0f2c6e-8b1a-4f3e-a2d4-9c8b7a6f5e4d';
const A2 = '6d0f2c6e-8b1a-4f3e-a2d4-9c8b7a6f5e4d';
const of = (over: Partial<{ tenantId: string; appointmentId: string; date: string }> = {}) => ({
  tenantId: T1,
  appointmentId: A1,
  date: '2026-12-05',
  ...over,
});

describe('ticketToken()', () => {
  it('is 22 base64url characters (128 bits)', () => {
    const token = ticketToken(KEY, of());
    expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(Buffer.from(token, 'base64url')).toHaveLength(16);
  });

  it('is stable for the same inputs', () => {
    expect(ticketToken(KEY, of())).toBe(ticketToken(KEY, of()));
  });

  it('differs per appointment, clinic, date and key', () => {
    const base = ticketToken(KEY, of());
    const others = [
      ticketToken(KEY, of({ appointmentId: A2 })),
      ticketToken(KEY, of({ tenantId: T2 })),
      ticketToken(KEY, of({ date: '2026-12-06' })),
      ticketToken(OTHER_KEY, of()),
    ];
    expect(new Set([base, ...others]).size).toBe(5);
  });
});

describe('the stored hash', () => {
  it('is the SHA-256 of the token in hex, and the row id is its first 128 bits', () => {
    const token = ticketToken(KEY, of());
    const hash = ticketTokenHash(token);
    expect(hash).toBe(createHash('sha256').update(token).digest('hex'));
    expect(hash).not.toContain(token);
    const id = ticketRowId(hash);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(id.replaceAll('-', '')).toBe(hash.slice(0, 32));
  });
});

describe('ticketExpiry()', () => {
  it('is the next local midnight in Asia/Damascus (UTC+3 all year)', () => {
    expect(ticketExpiry('2026-12-05', 'Asia/Damascus').toISOString()).toBe(
      '2026-12-05T21:00:00.000Z',
    );
  });

  it('is the next local midnight in a second zone', () => {
    expect(ticketExpiry('2026-12-05', 'America/Bogota').toISOString()).toBe(
      '2026-12-06T05:00:00.000Z',
    );
  });

  it('follows daylight saving across its change (Europe/Berlin, 2026-03-29)', () => {
    // The day before the change ends at midnight CET (UTC+1); the day of it at midnight CEST.
    expect(ticketExpiry('2026-03-28', 'Europe/Berlin').toISOString()).toBe(
      '2026-03-28T23:00:00.000Z',
    );
    expect(ticketExpiry('2026-03-29', 'Europe/Berlin').toISOString()).toBe(
      '2026-03-29T22:00:00.000Z',
    );
    // And back in autumn (2026-10-25): the day of the change is 25 hours long.
    expect(ticketExpiry('2026-10-25', 'Europe/Berlin').toISOString()).toBe(
      '2026-10-25T23:00:00.000Z',
    );
  });
});
