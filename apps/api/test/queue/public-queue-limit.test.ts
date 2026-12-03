// Slice A-05-07 (the public read's rate limit): per address (IPv6 by its /48), 120 reads a
// minute (a waiting room behind one Wi-Fi: 30 phones every 20 s) and 20 misses (404 `not_found`,
// 410 `expired`) per 10 minutes; past either, 429 `rate_limited` with `Retry-After` until the
// window ends (past the misses, for a miss only: a found token still reads). Another address is
// unaffected, an offline ticket not yet synced is no miss (its phone retries on its own), and the
// windows reset on time.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type PublicWorld, publicOf, publicWorld, tokenOf } from './public-support.ts';
import { DAY, type DayWorld, dayWorld, errorOf } from './support.ts';

let w: DayWorld;
let p: PublicWorld;
let valid = '';
const unknown = (i: number) => `M${String(i).padStart(5, '0')}${'z'.repeat(16)}`;

beforeAll(async () => {
  w = await dayWorld(2026_12_07_05);
  p = await publicWorld(w);
  valid = tokenOf(p.tickets[0]?.url ?? '');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

function expectLimited(res: Awaited<ReturnType<typeof publicOf>>, most: number): void {
  expect(res.statusCode).toBe(429);
  expect(errorOf(res).code).toBe('rate_limited');
  const after = Number(res.headers['retry-after']);
  expect(after).toBeGreaterThanOrEqual(1);
  expect(after).toBeLessThanOrEqual(most);
  expect(res.headers['cache-control']).toBe('no-store');
  expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
  expect(res.headers['referrer-policy']).toBe('no-referrer');
}

describe('reads per address', () => {
  it('answers 120 reads a minute, then 429 with Retry-After; another address reads on', async () => {
    const ip = '203.0.113.10';
    for (let i = 0; i < 120; i += 1) {
      expect((await publicOf(w.world.app, valid, ip)).statusCode).toBe(200);
    }
    expectLimited(await publicOf(w.world.app, valid, ip), 60);
    expect((await publicOf(w.world.app, valid, '203.0.113.11')).statusCode).toBe(200);
    w.clock.advanceBy(60_000);
    expect((await publicOf(w.world.app, valid, ip)).statusCode).toBe(200);
  });
});

describe('misses per address', () => {
  // Security review M1: misses refuse further misses only; a found token still reads, so 20 bad
  // requests on a waiting room's Wi-Fi cannot take every patient's page away.
  it('answers 20 misses in 10 minutes, then 429 for a miss until the window ends; a valid token still reads', async () => {
    const ip = '203.0.113.20';
    for (let i = 0; i < 20; i += 1) {
      expect((await publicOf(w.world.app, unknown(i), ip)).statusCode).toBe(404);
    }
    expectLimited(await publicOf(w.world.app, unknown(20), ip), 600);
    expect((await publicOf(w.world.app, valid, ip)).statusCode).toBe(200);
    expect((await publicOf(w.world.app, unknown(21), '203.0.113.21')).statusCode).toBe(404);
    w.clock.advanceBy(10 * 60_000);
    expect((await publicOf(w.world.app, unknown(22), ip)).statusCode).toBe(404);
  });

  it('counts an IPv6 /48 as one address', async () => {
    for (let i = 0; i < 20; i += 1) {
      expect((await publicOf(w.world.app, unknown(100 + i), '2001:db8:7:1::1')).statusCode).toBe(
        404,
      );
    }
    expectLimited(await publicOf(w.world.app, unknown(120), '2001:db8:7:2::9'), 600);
    expect((await publicOf(w.world.app, unknown(121), '2001:db8:8:1::1')).statusCode).toBe(404);
  });

  it('does not count an offline ticket not yet synced', async () => {
    const ip = '203.0.113.30';
    const offline = `p${DAY.replaceAll('-', '')}${'C'.repeat(22)}`;
    for (let i = 0; i < 25; i += 1) {
      const res = await publicOf(w.world.app, offline, ip);
      expect(res.statusCode).toBe(404);
      expect(errorOf(res).code).toBe('not_synced');
    }
    expect((await publicOf(w.world.app, valid, ip)).statusCode).toBe(200);
  });
});
