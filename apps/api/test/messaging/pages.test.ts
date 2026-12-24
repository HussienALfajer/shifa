// The pages of the messaging lists (slice A-09-04): every row once, both ways round, also where many
// share one time.
import { describe, expect, it } from 'vitest';
import { compare, type Place, pageOf, placeAt } from '../../src/modules/messaging/pages.ts';

const id = (n: number) => `0193a4c2-7d1e-7a00-8000-${String(n).padStart(12, '0')}`;
const rows: Place[] = Array.from({ length: 25 }, (_, n) => ({
  at: new Date(Date.UTC(2026, 11, 24, Math.floor(n / 7))),
  id: id(n),
}));

function walked(all: readonly Place[], desc: boolean): string[] {
  const seen: string[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < all.length; i += 1) {
    const page = pageOf(all, { place: (r) => r, after: placeAt(cursor), size: 4, desc });
    seen.push(...page.items.map((r) => r.id));
    if (page.nextCursor === null) return seen;
    cursor = page.nextCursor;
  }
  throw new Error('no end');
}

describe('pageOf', () => {
  it('gives every row once, oldest or newest first', () => {
    const up = [...rows].sort(compare);
    const down = [...up].reverse();
    expect(walked(up, false)).toEqual(up.map((r) => r.id));
    expect(walked(down, true)).toEqual(down.map((r) => r.id));
  });

  it('ends without a cursor when the last page is full', () => {
    const page = pageOf(rows.slice(0, 4), { place: (r) => r, after: null, size: 4 });
    expect(page.nextCursor).toBeNull();
  });
});
