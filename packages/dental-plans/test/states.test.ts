// The table of spec B-02a criterion 10, line by line, with the records each plan leaves free; the last
// day (12), a treatment that can no longer be done (15), answers of three values (24).
import { describe, expect, it } from 'vitest';
import {
  type Answer,
  type Held,
  heldRecords,
  heldTogether,
  type ItemState,
  type OfferedItem,
  type PlanState,
  stateOfItem,
  stateOfPlan,
  withChoicesMade,
} from '../src/index.ts';

const LAST = '2027-01-28';
const on = (today: string, stopped = false) => ({ stopped, validUntil: LAST, today });
const said = (answer: Answer, more: Partial<OfferedItem> = {}): OfferedItem => ({
  answer,
  doneOn: null,
  cancelled: false,
  recordEnded: false,
  ...more,
});

describe('a treatment', () => {
  it.each<[string, OfferedItem, string, ItemState]>([
    ['nobody answered', said('open'), LAST, 'offered'],
    ['the day after the last', said('open'), '2027-01-29', 'expired'],
    ['accepted', said('yes'), LAST, 'accepted'],
    ['accepted, long after the last day', said('yes'), '2028-01-01', 'accepted'],
    ['refused', said('no'), '2027-01-29', 'declined'],
    ['its tooth was extracted', said('yes', { recordEnded: true }), LAST, 'impossible'],
    ['extracted before an answer', said('open', { recordEnded: true }), LAST, 'impossible'],
    ['refused, then extracted', said('no', { recordEnded: true }), LAST, 'declined'],
    ['done', said('yes', { doneOn: '2027-01-05', recordEnded: true }), LAST, 'done'],
    ['done without a yes', said('open', { doneOn: '2027-01-05' }), LAST, 'done'],
    ['taken off', said('yes', { cancelled: true }), LAST, 'cancelled'],
  ])('%s', (_, item, today, state) => {
    expect(stateOfItem(item, on(today))).toBe(state);
  });

  it('is cancelled with its plan, but stays done', () => {
    expect(stateOfItem(said('yes'), on(LAST, true))).toBe('cancelled');
    expect(stateOfItem(said('yes', { doneOn: LAST }), on(LAST, true))).toBe('done');
  });
});

const all = ({ firm, loose }: Held) => [...firm, ...loose];
/** `16 accepted`, with `/g` for one of the choices `g`. */
const items = (...of: string[]) =>
  of.map((text) => {
    const [record = '', rest = ''] = text.split(' ');
    const [state, groupId] = rest.split('/');
    return {
      state: state as ItemState,
      recordIds: [record],
      choice: groupId === undefined ? null : { groupId },
    };
  });

describe('a plan and what it holds', () => {
  it.each<[string, string[], PlanState, string[]]>([
    ['all accepted', ['a accepted', 'b accepted'], 'accepted', ['a', 'b']],
    ['accepted and offered', ['a accepted', 'b offered'], 'part', ['a', 'b']],
    ['accepted and refused', ['a accepted', 'b declined'], 'part', ['a']],
    ['accepted, the rest expired', ['a accepted', 'b expired'], 'part', ['a']],
    ['accepted and done', ['a accepted', 'b done'], 'accepted', ['a']],
    ['one choice accepted', ['a accepted/g', 'b declined/g'], 'accepted', ['a']],
    [
      'a choice done, another treatment waits',
      ['a done/g', 'b declined/g', 'c accepted'],
      'accepted',
      ['c'],
    ],
    ['no choice taken', ['a declined/g', 'b declined/g', 'c accepted'], 'part', ['c']],
    ['offered', ['a offered', 'b offered'], 'offered', ['a', 'b']],
    ['offered, one refused', ['a offered', 'b declined'], 'offered', ['a', 'b']],
    ['done, one still offered', ['a done', 'b offered'], 'offered', ['b']],
    ['all done', ['a done', 'b done'], 'completed', []],
    ['done, the rest refused', ['a done', 'b declined'], 'completed', []],
    ['done, the rest expired', ['a done', 'b expired'], 'completed', []],
    ['done, the rest impossible', ['a done', 'b impossible'], 'completed', []],
    ['refused', ['a declined', 'b declined'], 'declined', []],
    ['expired', ['a expired', 'b expired'], 'expired', []],
    ['refused and expired', ['a declined', 'b expired'], 'expired', []],
    ['refused, the rest impossible', ['a declined', 'b impossible'], 'declined', []],
    ['nothing left', ['a impossible', 'b cancelled'], 'stopped', []],
    ['an impossible one beside an accepted', ['a impossible', 'b accepted'], 'accepted', ['b']],
  ])('%s', (_, of, state, held) => {
    const known = items(...of);
    expect(stateOfPlan(known, { stopped: false, offered: true })).toBe(state);
    expect(all(heldRecords({ stopped: false, state, items: known, draft: [] }))).toEqual(held);
  });

  it('is over when all of it was treated by other work, unless something was refused', () => {
    const [treated, gone, no] = items('a impossible', 'b impossible', 'c declined');
    if (!treated || !gone || !no) throw new Error('three treatments');
    const beside = { ...treated, doneBeside: true };
    const of = (...known: Parameters<typeof stateOfPlan>[0][number][]) =>
      stateOfPlan(known, { stopped: false, offered: true });
    expect([of(beside, gone), of(gone), of(beside, no)]).toEqual([
      ...['completed', 'stopped', 'declined'],
    ]);
  });

  it('is accepted while an invoice has what can no longer be done', () => {
    const [gone, done] = items('a impossible', 'b done');
    if (!gone || !done) throw new Error('two treatments');
    const known = [{ ...gone, charged: {} }, done];
    expect(stateOfPlan(known, { stopped: false, offered: true })).toBe('accepted');
    expect(stateOfPlan(known, { stopped: true, offered: true })).toBe('stopped');
  });

  it('the other choices of one that was done are refused, whoever said so', () => {
    const known = items('a done/g', 'a offered/g', 'b expired/g', 'c offered/h', 'd offered');
    expect(withChoicesMade(known).map((i) => i.state)).toEqual([
      ...['done', 'declined', 'declined', 'offered', 'offered'],
    ]);
    // On the record that was treated it reads as treated beside; one that is charged stays.
    const [made, other] = items('a done/g', 'a impossible/g');
    if (!made || !other) throw new Error('two choices');
    const beside = { ...other, doneBeside: true };
    const all = [made, other, beside, { ...beside, charged: {} }];
    expect(withChoicesMade(all).map((i) => i.state)).toEqual([
      ...['done', 'impossible', 'declined', 'impossible'],
    ]);
  });

  it('stopped by a member holds nothing, whatever was accepted', () => {
    const known = items('a cancelled', 'b done');
    const state = stateOfPlan(known, { stopped: true, offered: true });
    expect(state).toBe('stopped');
    const draft = [{ recordIds: ['c'] }];
    expect(all(heldRecords({ stopped: true, state, items: known, draft }))).toEqual([]);
    // One with nothing left that nobody stopped holds what is added to it.
    expect(all(heldRecords({ stopped: false, state, items: known, draft }))).toEqual(['c']);
  });

  it('a draft holds its records, and so does a change of what was offered', () => {
    expect(stateOfPlan([], { stopped: false, offered: false })).toBe('draft');
    const draft = [{ recordIds: ['a', 'b'] }];
    expect(all(heldRecords({ stopped: false, state: 'draft', items: [], draft }))).toEqual([
      'a',
      'b',
    ]);
    const over = { stopped: false, state: 'expired', items: items('c expired'), draft } as const;
    expect(all(heldRecords(over))).toEqual(['a', 'b']);
  });

  it('what was refused gives way to the plan that took it, however it waits again', () => {
    const plan = (state: PlanState, ...of: string[]) =>
      heldRecords({ stopped: false, state, items: items(...of), draft: [] });
    const waits = plan('offered', 'a offered', 'b declined');
    const took = plan('offered', 'b offered');
    expect(heldTogether([took, waits]).map((h) => [...h])).toEqual([['b'], ['a']]);
    expect(heldTogether([waits, took]).map((h) => [...h])).toEqual([['a'], ['b']]);
    // Refused in both: with the newer one.
    const both = [plan('offered', 'c offered', 'b declined'), waits];
    expect(heldTogether(both).map((h) => [...h])).toEqual([['c', 'b'], ['a']]);
  });
});
