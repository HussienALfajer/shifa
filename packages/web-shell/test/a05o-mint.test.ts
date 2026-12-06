// Slice A-05-13 part 1 (spec A-05 criterion 41; backlog A-05-07 security L2): numbers and tokens
// minted on the device offline. A ticket number per occurrence comes after the snapshot's next
// number and after the device's own earlier ones («م17»); a file number from a per-device counter
// («م-0012»); the public token is `p` + the branch date + 22 characters drawn from
// `crypto.getRandomValues` (128 bits, base64url), matching the contract's provisional format.
import 'fake-indexeddb/auto';
import { PROVISIONAL_TICKET_TOKEN } from '@shifa/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fileLabel, mintFile, mintTicket, mintToken, ticketLabel } from '../src/offline/mint.ts';
import { pull } from '../src/offline/pull.ts';
import { deleteStore, type OfflineDb, openStore } from '../src/offline/store.ts';
import { BRANCH } from './a04-support.ts';
import { Q_DIMA, Q_SAMER } from './a05-board-support.ts';
import { clientOn, fetchBench, KEY, ok, snapshot } from './a05o-support.ts';

let db: OfflineDb;

beforeEach(async () => {
  db = await openStore(KEY);
  const bench = fetchBench();
  bench.answers['/api/offline/snapshot'] = () => ok(snapshot());
  await pull(clientOn(bench), db, BRANCH, Date.parse('2026-12-03T07:50:00.000Z'));
});

afterEach(async () => {
  db.close();
  await deleteStore(KEY);
  vi.restoreAllMocks();
});

describe('a provisional ticket number', () => {
  it('starts at the occurrence’s next number and follows the device’s earlier ones', async () => {
    expect(await mintTicket(db, Q_SAMER)).toBe(15);
    expect(await mintTicket(db, Q_SAMER)).toBe(16);
    expect(await mintTicket(db, Q_DIMA)).toBe(4);
    expect(await mintTicket(db, Q_SAMER)).toBe(17);
  });

  it('never goes back when the counter moves on after a pull', async () => {
    await mintTicket(db, Q_SAMER);
    await db.put('counters', { queueId: Q_SAMER, memberId: 'x', nextTicketNumber: 20 });
    expect(await mintTicket(db, Q_SAMER)).toBe(20);
  });

  it('is shown «م17»', () => {
    expect(ticketLabel(17)).toBe('م17');
  });
});

describe('a provisional file number', () => {
  it('counts per device from 1, shown «م-0012»', async () => {
    expect(await mintFile(db)).toBe(1);
    expect(await mintFile(db)).toBe(2);
    expect(fileLabel(12)).toBe('م-0012');
  });
});

describe('the provisional public token', () => {
  it('is p + the branch date + 22 base64url characters, matching the contract', () => {
    const token = mintToken('2026-12-03');
    expect(token).toMatch(PROVISIONAL_TICKET_TOKEN);
    expect(token.startsWith('p20261203')).toBe(true);
    expect(token).toHaveLength(1 + 8 + 22);
  });

  it('draws 16 bytes from crypto.getRandomValues', () => {
    const draw = vi.spyOn(crypto, 'getRandomValues');
    const a = mintToken('2026-12-03');
    const b = mintToken('2026-12-03');
    expect(draw).toHaveBeenCalled();
    expect((draw.mock.calls[0]?.[0] as Uint8Array).length).toBe(16);
    expect(a).not.toBe(b);
  });
});
