// Two promises of the chart, tried on records made at random: one taken off leaves the tooth as if
// it had never been recorded, and a word on the details of one touches no other.
import { describe, expect, it } from 'vitest';
import { ITEM_RULES, ITEMS, isFound, standing } from '../src/index.ts';
import { Chart } from './chart.ts';

function random(seed: number) {
  let a = seed;
  const next = () => {
    a += 0x6d2b79f5;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  return <T>(all: readonly T[]): T => {
    const one = all[Math.floor(next() * all.length)];
    if (one === undefined) throw new Error('nothing to pick');
    return one;
  };
}
const ON_TOOTH = ITEMS.filter((i) => ['tooth', 'surfaces'].includes(ITEM_RULES[i].on));
const shown = (c: Chart) =>
  standing(c.mouth.records)
    .map(({ id, since, values }) => ({
      id,
      since,
      values: { ...values, surfaces: values.surfaces.toSorted() },
    }))
    .toSorted((a, b) => a.id.localeCompare(b.id));
const fresh = () => new Chart().open('first', '2026-12-01');
type Adding = ReturnType<Chart['adding']>;

/** Up to six records on one tooth, each written whole. */
function some(pick: ReturnType<typeof random>): { c: Chart; commands: Adding[] } {
  const c = fresh();
  const commands: Adding[] = [];
  const count = pick([2, 3, 4, 5, 6]);
  for (let i = 0; i < count; i++) {
    const item = pick(ON_TOOTH);
    const status = pick(['planned', 'done_here', 'existing'] as const);
    const on = ITEM_RULES[item].on === 'surfaces';
    const surfaces = on ? [...new Set([pick(['M', 'O', 'D']), pick(['M', 'O', 'D'])])] : [];
    const command = c.adding(36, item, {
      id: `r${String(i)}`,
      surfaces: surfaces as ('M' | 'O' | 'D')[],
      ...(isFound(item) ? {} : { status }),
      ...(item === 'extracted' && status === 'planned' ? { reason: 'impaction' } : {}),
    });
    const before = c.mouth;
    try {
      c.go(command);
    } catch {
      continue;
    }
    // One that repeats part of another holds only what it adds, so it is no case for this.
    const made = c.mouth.records.find((r) => r.id === `r${String(i)}`);
    if (made?.values.surfaces.length !== surfaces.length) c.mouth = before;
    else commands.push(command);
  }
  return { c, commands };
}
const SEEDS = Array.from({ length: 20 }, (_, i) => i);
const EACH = 150;

describe('a record taken off', () => {
  it.each(SEEDS)('is as one never made, seeds from %i', (from) => {
    let tried = 0;
    for (let s = 0; s < EACH; s++) {
      const pick = random(from * EACH + s + 1);
      const { c, commands } = some(pick);
      if (commands.length === 0) continue;
      const off = pick(commands);
      const recordId = off.kind === 'add' ? (off.parts[0]?.recordId ?? '') : '';
      const never = fresh();
      const way = pick(['remove', 'undo', 'mark_wrong'] as const);
      const back: Parameters<Chart['go']>[0] =
        way === 'mark_wrong' ? { kind: way, recordId, reason: 'خطأ' } : { kind: way, recordId };
      try {
        for (const command of commands) if (command !== off) never.go(command);
        if (way === 'mark_wrong') c.open('second', '2026-12-20');
        // What something else ended already is not there to be taken off.
        c.go(back);
      } catch {
        continue;
      }
      tried += 1;
      expect(shown(c), JSON.stringify([way, recordId, commands])).toEqual(shown(never));
    }
    expect(tried).toBeGreaterThan(20);
  });
});

describe('a detail said of a record', () => {
  it.each(SEEDS)('touches no other, seeds from %i', (from) => {
    for (let s = 0; s < EACH; s++) {
      const pick = random(from * EACH + s + 1);
      const { c } = some(pick);
      const all = standing(c.mouth.records);
      if (all.length === 0) continue;
      const one = pick(all);
      const details = ITEM_RULES[one.values.item].details ?? [null];
      const others = () => shown(c).filter((r) => r.id !== one.id);
      const before = others();
      const command = {
        kind: 'change',
        recordId: one.id,
        said: { detail: pick<string | null>(details) },
      } as const;
      // The plan of a pulpotomy after the canal was treated is only taken off.
      const why = c.why(command);
      expect([undefined, 'canal_already_treated']).toContain(why);
      if (why) continue;
      c.go(command);
      expect(others()).toEqual(before);
    }
  });
});
