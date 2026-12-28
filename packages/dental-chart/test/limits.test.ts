// A chart somebody filled on purpose (the slice's security review): it takes no more, can still be
// put right, and no press on it holds up the other clinics.
import { describe, expect, it } from 'vitest';
import { mouthOf, type ToothEvent, teethIn } from '../src/index.ts';
import { Chart } from './chart.ts';

const DONE = { status: 'done_here' } as const;
const first = () => new Chart().open('visit-0', '2026-01-01');
const QUARTERS = ['q1', 'q2', 'q3', 'q4'] as const;
type Area = (typeof QUARTERS)[number] | 'mouth' | 'upper' | 'lower';

const scaling = (c: Chart, areas: readonly Area[], status: 'planned' | 'done_here' = 'done_here') =>
  ({
    kind: 'add',
    item: 'scaling',
    said: { status },
    parts: areas.map((area) => ({
      ...{ recordId: c.id('s'), tooth: null, beside: false, area, role: null },
    })),
    groupId: null,
  }) as const;
const varnish = (c: Chart) =>
  ({
    kind: 'add',
    item: 'fluoride_varnish',
    said: DONE,
    parts: teethIn(c.mouth.teeth).map((tooth) => ({
      ...{ recordId: c.id('v'), tooth, beside: false, area: null, role: null },
    })),
    groupId: null,
  }) as const;

/** The events again and again, each time as other records, commands and visits, up to `size`. */
function fill(c: Chart, events: readonly ToothEvent[], size: number): Chart {
  const all = [...c.mouth.events];
  for (let i = 1; all.length + events.length <= size; i++) {
    const as = (id: string) => `${id}#${String(i)}`;
    for (const e of events) {
      const visitId = `visit-${String(1 + Math.floor(all.length / 900))}`;
      const own = { id: as(e.id), commandId: as(e.commandId), recordId: as(e.recordId), visitId };
      all.push({ ...e, ...own, ...(e.kind === 'undone' ? { undoes: as(e.undoes) } : {}) });
    }
  }
  c.mouth = mouthOf(all, 40);
  return c;
}
function timed(go: () => unknown): number {
  const from = performance.now();
  go();
  return performance.now() - from;
}
/** Of a loaded machine; the presses below take a tenth of it. */
const SOON = 1500;

describe('a full chart', () => {
  const full = () => {
    const c = first();
    c.go(scaling(c, QUARTERS));
    return fill(c, c.mouth.events, 5000).open('last', '2026-12-28');
  };
  it('takes no more', () => {
    const c = full();
    expect(c.mouth.events).toHaveLength(5000);
    expect(c.why(c.adding(16, 'crown'))).toBe('chart_full');
    expect(c.why({ kind: 'note', recordId: 'n', tooth: 16, text: 'ملاحظة' })).toBe('chart_full');
  });
  it('can still be put right', () => {
    const c = full();
    const [record] = c.mouth.records;
    c.go({ kind: 'mark_wrong', recordId: record?.id ?? '', reason: 'خطأ' });
    c.go({ kind: 'undo', recordId: record?.id ?? '' });
    expect(c.mouth.records[0]?.ended).toBeNull();
  });
  it('is not filled in one visit, which can take back what it wrote', () => {
    const c = first();
    c.go(scaling(c, QUARTERS));
    const { events } = c.mouth;
    c.mouth = mouthOf(
      fill(c, events, 1000).mouth.events.map((e) => ({ ...e, visitId: 'visit-0' })),
      40,
    );
    expect(c.why(c.adding(16, 'crown'))).toBe('chart_full');
    c.go({ kind: 'undo', recordId: c.mouth.records[0]?.id ?? '' });
    expect(c.mouth.events).toHaveLength(1004);
    c.open('next', '2026-01-02').add(16, 'crown');
  });
});

describe('a press on a nearly full chart holds nobody up', () => {
  it('the undo of a varnish of every tooth', () => {
    const c = first();
    c.go(varnish(c));
    const last = varnish(c);
    c.go(last);
    const from = c.mouth.events.length;
    c.go(scaling(c, ['mouth', 'upper', 'lower', ...QUARTERS]));
    fill(c, c.mouth.events.slice(from), 4800).open('visit-0', '2026-01-01');
    const recordId = last.parts[0]?.recordId ?? '';
    expect(timed(() => c.go({ kind: 'undo', recordId }))).toBeLessThan(SOON);
  });
  it('the undo of a scaling that had carried out the planned ones', () => {
    const c = first();
    c.go(scaling(c, ['mouth', 'upper', 'lower'], 'planned'));
    const from = c.mouth.events.length;
    c.go(scaling(c, QUARTERS));
    fill(c, c.mouth.events.slice(from), 4800).open('last', '2026-12-28');
    const last = scaling(c, ['mouth']);
    expect(timed(() => c.go(last))).toBeLessThan(SOON);
    const recordId = last.parts[0]?.recordId ?? '';
    expect(timed(() => c.go({ kind: 'undo', recordId }))).toBeLessThan(SOON);
    const planned = c.mouth.records.filter((r) => r.values.status === 'planned' && !r.ended);
    expect(planned).toHaveLength(3);
  });
  it('fifty changes of a record that was changed as often as a visit takes', () => {
    const c = first().caries(11, ['M', 'O', 'D', 'B', 'L', 'V']);
    c.add(11, 'filling', { ...DONE, surfaces: ['M', 'O', 'D', 'B', 'L', 'V'] });
    const { id: recordId } = c.record(11, 'filling');
    const change = (status: 'existing' | 'done_here') =>
      c.go({ kind: 'change', recordId, said: { status } });
    const from = c.mouth.events.length;
    change('existing');
    change('done_here');
    const twice = c.mouth.events.slice(from);
    const all = [...c.mouth.events];
    for (let i = 1; all.length + twice.length <= 800; i++) {
      const as = (id: string) => `${id}#${String(i)}`;
      const versions = new Map<string, number>();
      for (const e of all) versions.set(e.recordId, e.version);
      for (const e of twice) {
        const version = (versions.get(e.recordId) ?? 0) + 1;
        versions.set(e.recordId, version);
        const own = { id: as(e.id), commandId: as(e.commandId), version, visitId: 'visit-1' };
        all.push({ ...e, ...own, ...(e.kind === 'undone' ? { undoes: as(e.undoes) } : {}) });
      }
    }
    c.mouth = mouthOf(all, 40);
    c.open('visit-1', '2026-01-01');
    const press = () => {
      for (let i = 0; i < 25; i++) {
        change('existing');
        change('done_here');
      }
    };
    expect(timed(press)).toBeLessThan(SOON);
    expect(c.lines(11)).toEqual(['filling MODBLV']);
  });
});
