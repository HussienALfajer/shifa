// Slice A-05-07 (decisions: 404 and 410 stay distinct): an unknown token and an expired one cost
// the same, one lookup and no more, so the time of an answer tells nothing the status does not.
// 200 of each, interleaved after a warm-up, each from its own address (the miss limit spares
// them): their medians differ by less than 2 ms.
import { performance } from 'node:perf_hooks';
import { queueTicketToken } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type PublicWorld, publicOf, publicWorld, sha256, tokenOf } from './public-support.ts';
import { type DayWorld, dayWorld } from './support.ts';

const ROUNDS = 200;
const WARM_UP = 20;

let w: DayWorld;
let p: PublicWorld;

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

/** A well-formed token no ticket has. */
const unknownToken = (i: number) => `U${String(i).padStart(5, '0')}${'k'.repeat(16)}`;

beforeAll(async () => {
  w = await dayWorld(2026_12_07_04);
  p = await publicWorld(w);
  await superuserDb(workerDatabaseName())
    .update(queueTicketToken)
    .set({ expiresAt: new Date(w.clock.now().getTime() - 60_000) })
    .where(
      inArray(
        queueTicketToken.tokenHash,
        p.tickets.map((t) => sha256(tokenOf(t.url))),
      ),
    );
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('the time of a refusal', () => {
  it('is the same for an unknown token and an expired one', async () => {
    const expired = tokenOf(p.tickets[0]?.url ?? '');
    const time = async (token: string, status: number) => {
      const started = performance.now();
      const res = await publicOf(w.world.app, token);
      const took = performance.now() - started;
      expect(res.statusCode).toBe(status);
      return took;
    };
    for (let i = 0; i < WARM_UP; i += 1) {
      await time(unknownToken(i), 404);
      await time(expired, 410);
    }
    const unknown: number[] = [];
    const old: number[] = [];
    for (let i = 0; i < ROUNDS; i += 1) {
      unknown.push(await time(unknownToken(WARM_UP + i), 404));
      old.push(await time(expired, 410));
    }
    expect(Math.abs(median(unknown) - median(old))).toBeLessThan(2);
  }, 120_000);
});
