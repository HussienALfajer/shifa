// What a command does to the work that is accounted for (spec B-02b criteria 2, 7, 8), on mouths written
// by the chart's own rules.
import { describe, expect, it } from 'vitest';
import { Chart } from '../../dental-chart/test/chart.ts';
import {
  type ChargeAnswer,
  type Desk,
  type DeskRow,
  decideWork,
  type OpenItem,
  readyTreatment,
  workBetween,
  worksIn,
} from '../src/index.ts';

const treatment = (key: string) => {
  const { fits, teeth, per } = readyTreatment(key) ?? {};
  if (!fits || !teeth || !per) throw new Error(key);
  return { fits, teeth, per };
};
const LIST = ['crown_zirconia', 'filling_one'].map((id) => ({ id, treatment: treatment(id) }));
/** Two fillings that fit: only the dentist knows which one it was. */
const FILLINGS = ['filling_one', 'filling_two'].map((id) => ({ id, treatment: treatment(id) }));
const item = (id: string, records: readonly string[]): OpenItem => ({
  ...{ id, records, accepted: true, treatment: null, per: 'tooth', count: records.length || 1 },
});

/** A chart beside its desk: each step writes both. */
class Room {
  readonly chart: Chart;
  desk: Desk;
  #next = 0;
  constructor(chart: Chart, items: readonly OpenItem[] = []) {
    this.chart = chart;
    this.desk = { rows: [], items: items.map((i) => ({ ...i, done: false })) };
  }
  step(act: (c: Chart) => unknown, { answers, ask = false, listed = LIST }: Said = {}) {
    const before = this.chart.mouth;
    act(this.chart);
    const after = this.chart.mouth;
    const newId = () => {
      this.#next += 1;
      return `row-${String(this.#next)}`;
    };
    const said = { answers, ask, listed, newId };
    const outcome = decideWork(this.desk, workBetween(before, after), after, said);
    if ('question' in outcome) return 'asked' as const;
    this.desk = outcome.desk;
    return outcome.acts.map((a) => {
      const { id, units, itemId } = a.row;
      return `${a.kind} ${id} ${itemId ?? '-'} ${String(units)}`;
    });
  }
  /** Its invoice is issued: it stands whatever comes. */
  issue(id: string) {
    this.desk = {
      ...this.desk,
      rows: this.desk.rows.map((r) => (r.id === id ? { ...r, stands: true } : r)),
    };
  }
  get done() {
    return this.desk.items.filter((i) => i.done).map((i) => i.id);
  }
}
interface Said {
  answers?: ChargeAnswer[];
  ask?: boolean;
  listed?: typeof LIST;
}
const crowned = () => {
  const c = new Chart().plan(16, 'crown', { detail: 'zirconia' });
  return new Room(c, [item('a', [c.record(16, 'crown').id])]);
};

describe('work taken back and done again (criterion 8)', () => {
  it('is another row while nothing charges the first', () => {
    const room = crowned();
    expect(room.step((c) => c.done(16, 'crown'))).toEqual(['done row-1 a 1']);
    expect(room.done).toEqual(['a']);
    expect(room.step((c) => c.on('undo', 16, 'crown'))).toEqual(['undone row-1 a 1']);
    expect([room.done, room.desk.rows]).toEqual([[], []]);
    expect(room.step((c) => c.done(16, 'crown'))).toEqual(['done row-2 a 1']);
  });
  it('is the same row when an issued invoice charges it still', () => {
    const room = crowned();
    room.step((c) => c.done(16, 'crown'));
    room.issue('row-1');
    room.step((c) => c.on('undo', 16, 'crown'));
    expect(room.done).toEqual([]);
    expect(room.step((c) => c.done(16, 'crown'))).toEqual(['changed row-1 a 1']);
    expect(room.done).toEqual(['a']);
    // Done beside the plan this time: another record, the same treatment.
    room.step((c) => c.on('undo', 16, 'crown'));
    const other = room.step((c) => c.add(16, 'crown', { status: 'done_here', detail: 'zirconia' }));
    expect(other).toEqual(['changed row-1 a 1']);
  });
  it('is the same for work of no plan', () => {
    const c = new Chart();
    const room = new Room(c);
    const add = () => c.add(16, 'filling', { status: 'done_here', surfaces: ['O'] });
    expect(room.step(add, { ask: true })).toBe('asked');
    const again = new Room(new Chart());
    const act = (x: Chart) => x.add(16, 'crown', { status: 'done_here', detail: 'zirconia' });
    expect(again.step(act)).toEqual(['done row-1 - 1']);
    again.issue('row-1');
    expect(again.step((x) => x.on('undo', 16, 'crown'))).toEqual(['undone row-1 - 1']);
  });
});

describe('a filling over a part of an older one (criteria 1, 2)', () => {
  const filled = (surfaces: ('O' | 'D' | 'M')[]) => (c: Chart) =>
    c.add(24, 'filling', { status: 'done_here', surfaces });
  const one = [{ serviceId: 'filling_one' }];
  it('leaves the older one as it was charged, and asks about the new one alone', () => {
    const room = new Room(new Chart());
    const said = { ask: true, listed: FILLINGS };
    room.step(filled(['O', 'D']), { ...said, answers: [{ serviceId: 'filling_two' }] });
    room.issue('row-1');
    expect(room.step(filled(['O']), { ...said, answers: one })).toEqual(['done row-2 - 1']);
    expect(room.desk.rows.map((r) => [r.id, r.undone])).toEqual([
      ['row-1', false],
      ['row-2', false],
    ]);
  });
  it('is a plan’s treatment without a question about the older one', () => {
    const c = new Chart();
    const room = new Room(c);
    const said = { ask: true, listed: FILLINGS };
    room.step(filled(['O', 'D']), { ...said, answers: [{ serviceId: 'filling_two' }] });
    room.step((x) => x.plan(24, 'filling', { surfaces: ['O'] }));
    const planned = c.record(24, 'filling').id;
    room.desk = { ...room.desk, items: [{ ...item('a', [planned]), done: false }] };
    const acts = room.step((x) => x.done(24, 'filling'), said);
    expect(acts).toEqual(['done row-2 a 1']);
  });
});

describe('a bridge that changes after it was done (criterion 7)', () => {
  const units = [
    [14, 'abutment' as const],
    [15, 'pontic' as const],
    [16, 'abutment' as const],
  ] as const;
  it('has as many units as stand', () => {
    const c = new Chart().add(15, 'missing');
    c.go(c.bridging(units));
    const records = units.map(([tooth]) => c.record(tooth, 'bridge').id);
    const room = new Room(c, [{ ...item('b', records), per: 'unit' }]);
    expect(room.step((x) => x.done(14, 'bridge'))).toEqual(['done row-1 b 3']);
    expect(room.step((x) => x.on('undo', 14, 'bridge'))).toEqual(['undone row-1 b 3']);
  });
});

describe('any order of doing, taking back and issuing', () => {
  const TEETH = [14, 16, 24, 26];
  const WHAT = ['done', 'add', 'undo', 'issue'] as const;
  it('accounts for each work once, and for a treatment while it is done', () => {
    let told = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const next = numbers(seed);
      const c = new Chart();
      for (const tooth of [14, 16]) c.plan(tooth, 'crown', { detail: 'zirconia' });
      const items = [14, 16].map((t) => item(String(t), [c.record(t, 'crown').id]));
      const room = new Room(c, items);
      for (let n = 0; n < 25; n += 1) {
        const tooth = TEETH[next(TEETH.length)] ?? 14;
        const what = WHAT[next(WHAT.length)];
        if (what === 'issue') {
          for (const row of room.desk.rows) {
            if (row.records.some((id) => toothOf(c, id) === tooth)) room.issue(row.id);
          }
          continue;
        }
        try {
          room.step((x) => {
            if (what === 'undo') x.on('undo', tooth, 'crown');
            else if (what === 'done') x.done(tooth, 'crown');
            else x.add(tooth, 'crown', { status: 'done_here', detail: 'zirconia' });
          });
        } catch {
          // The chart refuses it: nothing was written.
          continue;
        }
        const live = room.desk.rows.filter((r: DeskRow) => !r.undone);
        const held = live.flatMap((r) => r.records);
        expect(new Set(held).size).toBe(held.length);
        expect(held.toSorted()).toEqual([...worksIn(c.mouth).keys()].toSorted());
        expect(live.flatMap((r) => r.itemId ?? []).toSorted()).toEqual(room.done.toSorted());
        expect(room.desk.rows.every((r) => !r.undone || r.stands)).toBe(true);
        told += 1;
      }
    }
    expect(told).toBeGreaterThan(1000);
  });
});
const toothOf = (c: Chart, id: string) => c.mouth.records.find((r) => r.id === id)?.tooth;
/** Whole numbers below `max`, the same for the same seed. */
function numbers(seed: number) {
  let state = seed * 2_654_435_761;
  return (max: number) => {
    state = (Math.imul(state ^ (state >>> 15), 1 | state) + 0x6d2b79f5) >>> 0;
    return state % max;
  };
}
