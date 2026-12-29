// Whatever is pressed, in whatever order: the mouth never holds what cannot be, nothing written is
// lost, and taking everything back leaves the mouth as it was.
import { describe, expect, it } from 'vitest';
import {
  conflicts,
  ITEM_RULES,
  ITEMS,
  mouthOf,
  mouthOn,
  questionsOf,
  SURFACES,
  standing,
  type ToothHeld,
} from '../src/index.ts';
import { Chart, DAY, merge } from './chart.ts';

/** A small seeded generator (mulberry32), so that a failure can be run again. */
function random(seed: number) {
  let a = seed;
  const next = () => {
    a += 0x6d2b79f5;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  const pick = <T>(all: readonly T[]): T => {
    const one = all[Math.floor(next() * all.length)];
    if (one === undefined) throw new Error('nothing to pick');
    return one;
  };
  return { next, pick };
}
const TEETH = [16, 15, 14, 13];
const shown = (records: readonly ToothHeld[]) =>
  standing(records).map(({ id, values, since }) => ({ id, values, since }));

function press(c: Chart, { next, pick }: ReturnType<typeof random>): void {
  const tooth = pick(TEETH);
  const records = c.mouth.records.filter((r) => r.tooth === tooth);
  const attempt = (go: () => Chart) => {
    const before = c.mouth;
    try {
      go();
    } catch (error) {
      // Refused: then nothing at all is written.
      expect((error as Error).message).toMatch(/^\{"code"/);
      expect(c.mouth).toBe(before);
    }
  };
  if (records.length > 0 && next() < 0.45) {
    const { id: recordId, values } = pick(records);
    const kind = pick(['remove', 'undo', 'mark_done', 'mark_wrong', 'change'] as const);
    if (kind === 'mark_done') attempt(() => c.go({ kind, recordId, doneOn: null }));
    else if (kind === 'mark_wrong') attempt(() => c.go({ kind, recordId, reason: 'خطأ' }));
    else if (kind === 'change') {
      const said =
        values.surfaces.length > 0 ? { surfaces: [pick(SURFACES)] } : { detailText: null };
      attempt(() => c.go({ kind, recordId, said }));
    } else attempt(() => c.go({ kind, recordId }));
    return;
  }
  const status = pick(['planned', 'done_here', 'existing'] as const);
  if (next() < 0.15) {
    const units = [16, 15, 14].map((n) => {
      const gone = c.lines(n).some((l) => l === 'missing' || l === 'extracted');
      return [n, gone && n === 15 ? 'pontic' : gone ? 'cantilever' : 'abutment'] as const;
    });
    attempt(() => c.go(c.bridging(units, status)));
    return;
  }
  const item = pick(
    ITEMS.filter((i) => ITEM_RULES[i].on === 'tooth' || ITEM_RULES[i].on === 'surfaces'),
  );
  const surfaces =
    ITEM_RULES[item].on === 'surfaces' ? [...new Set([pick(SURFACES), pick(SURFACES)])] : [];
  const said = ITEM_RULES[item].found ? { surfaces } : { surfaces, status };
  const reason = item === 'extracted' && status === 'planned' ? { reason: 'impaction' } : {};
  attempt(() => c.add(tooth, item, { ...said, ...reason }));
}

describe('a mouth pressed at random', () => {
  it.each(Array.from({ length: 60 }, (_, i) => i + 1))('seed %i', (seed) => {
    const dice = random(seed);
    const c = new Chart().open('first', '2026-12-01');
    for (let i = 0; i < 40; i++) {
      if (i === 20) c.open('second', DAY);
      const written = c.mouth.events;
      press(c, dice);
      expect(c.mouth.events.slice(0, written.length)).toEqual(written);
      expect([...conflicts(c.mouth.records, c.mouth.teeth)]).toEqual([]);
    }
    expect(mouthOf(c.mouth.events, 40)).toEqual(c.mouth);
    const before = mouthOf(
      c.mouth.events.filter((e) => e.visitId === 'first'),
      40,
    );
    const wrong = c.mouth.events.some((e) => e.visitId === 'second' && e.command === 'mark_wrong');
    if (!wrong) {
      const then = standing(mouthOn(c.mouth, '2026-12-27').records);
      expect(then.map((r) => r.id).toSorted()).toEqual(
        shown(before.records)
          .map((r) => r.id)
          .toSorted(),
      );
    }
    // Every command of the second visit taken back, the last first.
    for (let i = 0; i < 400; i++) {
      const last = c.mouth.records.filter((r) => {
        const decided = c.ask({ kind: 'undo', recordId: r.id });
        return !('refused' in decided);
      });
      if (last.length === 0) break;
      const newest = last.toSorted((a, b) => lastOwn(c, b) - lastOwn(c, a))[0];
      if (!newest) break;
      c.go({ kind: 'undo', recordId: newest.id });
    }
    expect(shown(c.mouth.records)).toEqual(shown(before.records));
  });
});
const lastOwn = (c: Chart, r: ToothHeld) => {
  const decided = c.ask({ kind: 'undo', recordId: r.id });
  if ('refused' in decided) return -1;
  const [first] = decided.events;
  return first?.kind === 'undone' ? c.mouth.events.findIndex((e) => e.id === first.undoes) : -1;
};

describe('two charts pressed at random, then merged', () => {
  const seeds = Array.from({ length: 80 }, (_, i) => i + 1);
  it.each(seeds)('seed %i: an answer taken back leaves all as it was', (seed) => {
    const dice = random(seed);
    const [a, b] = [
      new Chart(40, 'a-').open('mine', '2026-12-01'),
      new Chart(40, 'b-').open('theirs', '2026-12-05'),
    ];
    for (let i = 0; i < 12; i++) press(dice.next() < 0.5 ? a : b, dice);
    const c = merge(a, b);
    const all = [...shown(a.mouth.records), ...shown(b.mouth.records)].map((r) => r.id);
    expect(
      shown(c.mouth.records)
        .map((r) => r.id)
        .toSorted(),
    ).toEqual(all.toSorted());
    for (const { tooth, charts } of questionsOf(c.mouth)) {
      const before = shown(c.mouth.records);
      const asked = questionsOf(c.mouth);
      const keep = charts.flat().filter(() => dice.next() < 0.5);
      const answer = c.id('settlement');
      try {
        c.go({ kind: 'settle', recordId: answer, tooth, keep });
      } catch (error) {
        expect((error as Error).message).toContain('"impossible"');
        continue;
      }
      expect(questionsOf(c.mouth).map((q) => q.tooth)).not.toContain(tooth);
      // What is recorded after it and taken back leaves the answer as it was.
      const [settled, open] = [shown(c.mouth.records), questionsOf(c.mouth)];
      const over = c.adding(tooth, 'missing', { id: `over ${answer}` });
      if (
        !c.why(over) ||
        !c.why(
          over,
          c.mouth.records.map((r) => r.id),
        )
      ) {
        c.go(over);
        c.go({ kind: 'undo', recordId: `over ${answer}` });
        expect(shown(c.mouth.records)).toEqual(settled);
        expect(questionsOf(c.mouth)).toEqual(open);
      }
      if (dice.next() < 0.5) c.go({ kind: 'undo', recordId: answer });
      else {
        const { visit, day } = c;
        c.open(`${visit} later`, day);
        c.go({ kind: 'mark_wrong', recordId: answer, reason: 'خطأ' });
      }
      expect(shown(c.mouth.records)).toEqual(before);
      expect(questionsOf(c.mouth)).toEqual(asked);
      expect(mouthOf(c.mouth.events, 40, c.mouth.merges)).toEqual(c.mouth);
    }
  });
});
