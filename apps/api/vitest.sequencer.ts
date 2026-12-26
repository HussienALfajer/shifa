// Which files a CI shard runs (`vitest run --shard=i/n`, ADR-0068). Vitest deals files out by a hash
// of their path, so each shard gets as many files and one gets most of the slow ones: 385 to 905
// seconds of tests in three shards. Here each file goes, slowest first, to the shard with the least
// work so far. Every shard computes the same split from the same list of files, so each file runs in
// exactly one (test/architecture/shards.test.ts). Without --shard nothing changes.
import { relative } from 'node:path';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

/**
 * Seconds of the slowest files in CI, December 2026 (`route-matrix` and `year-speed` are estimates:
 * most of theirs is the set-up). They only need to be roughly right. A wrong or missing number
 * makes the shards uneven; it never drops a file.
 */
export const SLOW_FILES: Readonly<Record<string, number>> = {
  'test/patients/search-bench.test.ts': 290,
  'test/reports/year-speed.test.ts': 90,
  'test/architecture/route-matrix.test.ts': 60,
  'test/contract/hardening.test.ts': 40,
  'test/contract/openapi.test.ts': 28,
  'test/queue/walk-in-options.test.ts': 28,
  'test/realtime/today-concurrency.test.ts': 24,
  'test/contract/binary.test.ts': 23,
  'test/queue/arrival-reads.test.ts': 22,
  'test/offline/busy-day.test.ts': 22,
  'test/queue/calls-review.test.ts': 20,
  'test/offline/billing-sync-guards.test.ts': 18,
  'test/queue/calls-concurrency.test.ts': 16,
  'test/realtime/latency.test.ts': 14,
};
/** Any other file: the median. */
const USUAL_SECONDS = 3;

export const secondsOf = (file: string): number => SLOW_FILES[file] ?? USUAL_SECONDS;

/** Splits `files` (paths from the package's root, `/` between folders) into `count` shards. */
export function shardsOf(files: readonly string[], count: number): string[][] {
  const shards = Array.from({ length: count }, () => ({ files: [] as string[], seconds: 0 }));
  // Code unit order, not the locale's: every machine must sort alike.
  const byWork = [...files].sort((a, b) => secondsOf(b) - secondsOf(a) || (a < b ? -1 : 1));
  for (const file of byWork) {
    const least = shards.reduce((a, b) => (b.seconds < a.seconds ? b : a));
    least.files.push(file);
    least.seconds += secondsOf(file);
  }
  return shards.map((shard) => shard.files);
}

export class BalancedSequencer extends BaseSequencer {
  override shard(specs: TestSpecification[]): Promise<TestSpecification[]> {
    const { root, shard } = this.ctx.config;
    if (!shard) return Promise.resolve(specs);
    const fileOf = (spec: TestSpecification) => relative(root, spec.moduleId).replaceAll('\\', '/');
    const mine = shardsOf([...new Set(specs.map(fileOf))], shard.count)[shard.index - 1] ?? [];
    return Promise.resolve(specs.filter((spec) => mine.includes(fileOf(spec))));
  }
}
