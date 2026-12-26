// CI's shards of this suite (vitest.sequencer.ts, ADR-0068): every test file runs in exactly one
// shard, whatever the order it is listed in, and no shard gets much more work than another.
import { existsSync, globSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SLOW_FILES, secondsOf, shardsOf } from '../../vitest.sequencer.ts';

const root = join(import.meta.dirname, '..', '..');
const files = globSync('test/**/*.test.ts', { cwd: root }).map((f) => f.replaceAll('\\', '/'));
const SHARDS = 5; // API_SHARDS of scripts/lib/verify-steps.mjs; any other number splits as well

describe('the shards of the API suite', () => {
  it.each([1, 2, 3, SHARDS, 8])('split every file over %i shards, each once', (count) => {
    expect(files.length).toBeGreaterThan(400);
    const shards = shardsOf(files, count);
    expect(shards).toHaveLength(count);
    expect(shards.flat().sort()).toEqual([...files].sort());
  });

  it('are the same on every machine, however the files are listed', () => {
    const shards = shardsOf(files, SHARDS);
    expect(shardsOf([...files].reverse(), SHARDS)).toEqual(shards);
    expect(shardsOf([...files].sort(), SHARDS)).toEqual(shards);
  });

  it('get about the same work', () => {
    const seconds = shardsOf(files, SHARDS).map((shard) =>
      shard.reduce((sum, file) => sum + secondsOf(file), 0),
    );
    expect(Math.max(...seconds)).toBeLessThan(Math.min(...seconds) * 1.1);
  });

  it('know only files that exist', () => {
    expect(Object.keys(SLOW_FILES).filter((file) => !existsSync(join(root, file)))).toEqual([]);
  });
});
