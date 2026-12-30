// What the work of a command is and what it is charged as (spec B-02b criteria 1, 5–8, 11), on mouths
// written by the chart's own rules.
import { describe, expect, it } from 'vitest';
import { Chart } from '../../dental-chart/test/chart.ts';
import {
  type ChargeAnswer,
  carriedAs,
  type OpenItem,
  placesOf,
  readyTreatment,
  sortWork,
  workBetween,
} from '../src/index.ts';

const treatment = (key: string) => {
  const { fits, teeth, per } = readyTreatment(key) ?? {};
  if (!fits || !teeth || !per) throw new Error(key);
  return { fits, teeth, per };
};
const listed = (...keys: string[]) => keys.map((id) => ({ id, treatment: treatment(id) }));
const LIST = listed('crown_zirconia', 'crown_metal', 'filling_one', 'filling_amalgam', 'scaling');
const item = (id: string, records: readonly string[], over: Partial<OpenItem> = {}): OpenItem => ({
  ...{ id, records, accepted: true, treatment: null, per: 'tooth', count: records.length || 1 },
  ...over,
});

/** What the last command of `act` did, and how it is charged. */
function doing(chart: Chart, act: (c: Chart) => unknown) {
  const before = chart.mouth;
  act(chart);
  const { done, undone } = workBetween(before, chart.mouth);
  const charge = (
    items: readonly OpenItem[],
    { answers, ask = true }: { answers?: ChargeAnswer[]; ask?: boolean } = {},
  ) =>
    carriedAs(sortWork(placesOf(chart.mouth, done), items), { answers, ask, listed: LIST })?.map(
      (c) => ({
        as: c.as,
        teeth: c.works.map((w) => w.record.tooth),
        count: c.count,
        of: c.as === 'item' ? c.item.id : 'serviceId' in c ? c.serviceId : null,
      }),
    ) ?? null;
  return { done, undone, charge };
}
const planned = (c: Chart, tooth: number, what: 'crown' | 'filling' | 'bridge') =>
  c.record(tooth, what).id;
const crown = (as: string, of: string | null, count = 1, teeth = [16]) => [
  { as, teeth, count, of },
];

describe('the work of a command', () => {
  it('is what was done here, with the plans it carried out', () => {
    const c = new Chart().plan(16, 'crown', { detail: 'zirconia' });
    const plan = planned(c, 16, 'crown');
    const own = doing(c, () => c.done(16, 'crown'));
    expect(own.done.map((w) => [w.record.id, w.planned])).toEqual([[plan, []]]);
    const back = doing(c, () => c.on('undo', 16, 'crown'));
    expect([back.done, back.undone]).toEqual([[], [plan]]);
    // Added beside the plan, which it ends.
    const other = doing(c, () => c.add(16, 'crown', { status: 'done_here', detail: 'metal' }));
    expect(other.done.map((w) => w.planned)).toEqual([[plan]]);
  });
  it('is nothing for what was planned, found, or done elsewhere', () => {
    const c = new Chart();
    expect(doing(c, () => c.caries(16).plan(16, 'crown')).done).toEqual([]);
    expect(doing(c, () => c.add(26, 'crown', { status: 'elsewhere' })).done).toEqual([]);
    const sent = new Chart().plan(16, 'crown', { referred: true });
    expect(doing(sent, () => sent.done(16, 'crown')).done).toEqual([]);
  });
  it('ends with a mistake found years later, and stays when it was replaced', () => {
    const c = new Chart().add(16, 'crown', { status: 'done_here', detail: 'metal' });
    c.open('visit-2', '2028-01-10');
    const again = doing(c, () => c.add(16, 'crown', { status: 'done_here', detail: 'zirconia' }));
    expect(again.undone).toEqual([]);
    const wrong = new Chart().add(16, 'crown', { status: 'done_here' });
    const mistake = wrong.record(16, 'crown').id;
    wrong.open('visit-2', '2028-01-10');
    expect(doing(wrong, () => wrong.wrong(16, 'crown')).undone).toEqual([mistake]);
  });
});

describe('a treatment of a plan (criteria 1, 5, 7)', () => {
  const start = () => new Chart().plan(16, 'crown', { detail: 'zirconia' });
  it('is charged at once, accepted or not', () => {
    for (const accepted of [true, false]) {
      const c = start();
      const items = [item('a', [planned(c, 16, 'crown')], { accepted })];
      expect(doing(c, () => c.done(16, 'crown')).charge(items)).toEqual(crown('item', 'a'));
    }
  });
  it('is the accepted one of two choices, and asked about when none is', () => {
    const c = start();
    const records = [planned(c, 16, 'crown')];
    const two = (accepted: boolean) => [
      item('a', records, { accepted: false }),
      item('b', records, { accepted }),
    ];
    const { charge } = doing(c, () => c.done(16, 'crown'));
    expect(charge(two(true))).toEqual(crown('item', 'b'));
    expect(charge(two(false))).toBeNull();
    expect(charge(two(false), { ask: false })).toEqual(crown('review', null));
    expect(charge(two(false), { answers: [{ planItemId: 'a' }] })).toEqual(crown('item', 'a'));
    expect(charge(two(false), { answers: [{ free: true }] })).toEqual(crown('free', null));
    // The plan is not what it was when the question was asked.
    expect(charge(two(true), { answers: [{ planItemId: 'a' }] })).toBeNull();
  });
  const abutment = 'abutment' as const;
  const units = [
    [14, abutment],
    [15, 'pontic' as const],
    [16, abutment],
  ] as const;
  const longer = [...units, [17, 'cantilever' as const]] as const;
  const bridge = (c: Chart, count = 3) => {
    const records = units.map(([tooth]) => planned(c, tooth, 'bridge'));
    return item('b', records, { per: 'unit', count });
  };
  it('counts a bridge by its units, and asks when they are not as many as planned', () => {
    const c = new Chart().add(15, 'missing');
    c.go(c.bridging(units));
    const teeth = [14, 15, 16];
    const items = [bridge(c)];
    const { charge } = doing(c, () => c.done(14, 'bridge'));
    expect(charge(items)).toEqual(crown('item', 'b', 3, teeth));
    // The plan has two: the count is shown, and the dentist says how many.
    const fewer = [bridge(c, 2)];
    expect(charge(fewer)).toBeNull();
    expect(charge(fewer, { ask: false })).toEqual(crown('item', 'b', 3, teeth));
    const answers = [{ planItemId: 'b', count: 2 }];
    expect(charge(fewer, { answers })).toEqual(crown('item', 'b', 2, teeth));
  });
  it('takes the unit its bridge gained for the same treatment', () => {
    const c = new Chart().add(15, 'missing').add(17, 'missing');
    c.go(c.bridging(units));
    const items = [bridge(c)];
    const { charge } = doing(c, () => c.go(c.bridging(longer, 'done_here')));
    expect(charge(items)).toBeNull();
    expect(charge(items, { ask: false })).toEqual(crown('item', 'b', 4, [14, 15, 16, 17]));
  });
  it('tells the units of two treatments apart, and what is of neither', () => {
    const c = new Chart().plan(16, 'crown').plan(17, 'crown');
    const items = [item('a', [planned(c, 16, 'crown')]), item('b', [planned(c, 17, 'crown')])];
    const place = (tooth: number, n: string) => ({
      ...{ recordId: `new-${n}`, tooth, beside: false, area: null, role: null },
    });
    const three = {
      ...{ kind: 'add' as const, item: 'crown' as const, groupId: null },
      said: { status: 'done_here' as const, detail: 'metal' as const },
      parts: [place(15, '1'), place(16, '2'), place(17, '3')],
    };
    const { charge } = doing(c, () => c.go(three));
    const [a, b] = [crown('item', 'a'), crown('item', 'b', 1, [17])].flat();
    expect(charge(items)).toBeNull();
    const answers = [{ serviceId: 'crown_metal' }];
    const other = crown('service', 'crown_metal', 1, [15]);
    expect(charge(items, { answers })).toEqual([a, b, ...other]);
    expect(charge(items, { ask: false })).toEqual([
      a,
      b,
      ...crown('review', 'crown_metal', 1, [15]),
    ]);
  });
});

describe('of no plan (criterion 6)', () => {
  const start = () => new Chart();
  const filling = (c: Chart) => () =>
    c.add(16, 'filling', { status: 'done_here', surfaces: ['O'], detail: 'amalgam' });
  it('is asked about when something priced fits, else waits for a price', () => {
    const c = start();
    const { charge } = doing(c, filling(c));
    expect(charge([])).toBeNull();
    expect(charge([], { ask: false })).toEqual(crown('review', 'filling_amalgam'));
    const veneer = start();
    const bare = doing(veneer, () => veneer.add(11, 'veneer', { status: 'done_here' }));
    expect(bare.charge([])).toEqual(crown('no_price', null, 1, [11]));
  });
  it('is what the dentist picks of the list, whatever fits, or nothing', () => {
    const c = start();
    const { charge } = doing(c, filling(c));
    const pick = (answer: ChargeAnswer) => charge([], { answers: [answer] });
    expect(pick({ serviceId: 'filling_one', count: 2 })).toEqual(
      crown('service', 'filling_one', 2),
    );
    expect(pick({ free: true })).toEqual(crown('free', null));
    expect(pick({ serviceId: 'gone' })).toBeNull();
    expect(charge([], { ask: false, answers: [{ serviceId: 'gone' }] })).toEqual(
      crown('review', 'filling_amalgam'),
    );
  });
  it('is the treatment planned beside the chart when one fits it', () => {
    const c = start();
    const scaling = {
      ...{ kind: 'add' as const, item: 'scaling' as const, said: { status: 'done_here' as const } },
      parts: [
        { recordId: 'mouth', tooth: null, beside: false, area: 'mouth' as const, role: null },
      ],
      groupId: null,
    };
    const { charge } = doing(c, () => c.go(scaling));
    const plan = item('s', [], { treatment: treatment('scaling'), per: 'visit' });
    expect(charge([plan])).toEqual(crown('item', 's', 1, [null as unknown as number]));
    expect(charge([])).toBeNull();
  });
});
