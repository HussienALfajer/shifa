// Shares that add up exactly (spec A-12 criterion 10): fixed cases, then random amounts and weights
// (a fixed seed) shared by the TypeScript rule and by the SQL one, which must agree to the unit.
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { shareByWeight, sharedRows } from '../../src/modules/reports/shares.ts';
import { randomOf } from './random.ts';

describe('shareByWeight', () => {
  it('gives each what the running total reaches, rounded, less what went before', () => {
    expect(shareByWeight(100n, [1n, 1n, 1n])).toEqual([33n, 34n, 33n]);
    expect(shareByWeight(10n, [5n, 3n, 1n])).toEqual([6n, 3n, 1n]);
    expect(shareByWeight(-100n, [1n, 1n, 1n])).toEqual([-33n, -34n, -33n]);
    expect(shareByWeight(7n, [0n, 5n])).toEqual([0n, 7n]);
    expect(shareByWeight(7n, [0n, 0n])).toEqual([0n, 0n]);
  });
});

describe('the same rule in SQL', () => {
  it('agrees on 300 random amounts, each adding up to its amount', async () => {
    const random = randomOf(20261224);
    const pools = Array.from({ length: 300 }, (_, pool) => {
      const total = BigInt(random.below(2_000_000_000) - 1_000_000_000);
      const weights = Array.from({ length: 1 + random.below(9) }, () =>
        BigInt(random.below(4) === 0 ? random.below(3) : random.below(50_000_000)),
      );
      return { pool, total, weights };
    });
    const rows = pools.flatMap(({ pool, total, weights }) =>
      weights.map((w, position) => ({
        pool,
        position,
        total: total.toString(),
        weight: w.toString(),
      })),
    );
    const { rows: got } = await superuserDb(workerDatabaseName()).execute<{
      pool: number;
      share: string | null;
    }>(sql`
      with input as (select * from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
        as x(pool int, position int, total numeric, weight numeric)),
      shared as (${sharedRows({
        from: sql`input`,
        pool: sql`pool`,
        order: sql`position`,
        weight: sql`weight`,
        total: sql`total`,
        as: 'share',
      })})
      select pool, share::text as share from shared order by pool, position`);
    for (const { pool, total, weights } of pools) {
      const expected = shareByWeight(total, weights);
      const mine = got.filter((r) => r.pool === pool).map((r) => BigInt(r.share ?? '0'));
      expect(mine).toEqual(expected);
      if (weights.some((w) => w > 0n)) expect(mine.reduce((n, s) => n + s, 0n)).toBe(total);
    }
  });
});
