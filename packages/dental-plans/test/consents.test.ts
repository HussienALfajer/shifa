// The table of what a consent covers (spec B-02c criterion 11, 12 and the edge cases): which treatments
// and teeth, until when, and whose word is the last.
import { describe, expect, it } from 'vitest';
import {
  type ConsentDone,
  type ConsentGiven,
  type ConsentKind,
  type ConsentNamed,
  type ConsentNeeded,
  type ConsentWord,
  consentFor,
  consentKindOf,
  consentMonths,
  consentUntil,
  gravest,
} from '../src/index.ts';

const at = (day: string, hour = 9) => Date.parse(`${day}T00:00:00Z`) + hour * 3_600_000;
const named = (
  teeth: number[],
  kind: ConsentKind | null = 'extraction',
  more: Partial<ConsentNamed> = {},
): ConsentNamed => ({ planItemId: null, recordIds: [], area: null, teeth, kind, ...more });
const needs = (
  teeth: number[],
  kind: ConsentKind = 'extraction',
  more: Partial<ConsentNeeded> = {},
): ConsentNeeded => ({ planItemId: null, recordIds: [], area: null, teeth, kind, ...more });
const given = (
  on: string,
  items: ConsentNamed[],
  more: Partial<ConsentGiven> = {},
): ConsentGiven => ({
  id: `c-${on}`,
  kind: 'extraction',
  state: 'signed',
  on,
  at: at(on),
  adultOn: null,
  items,
  ...more,
});
const word = (
  need: ConsentNeeded,
  all: ConsentGiven[],
  today = '2027-01-10',
  done: ConsentDone[] = [],
): ConsentWord => consentFor(need, all, { today, done }).word;

describe('how long a consent covers', () => {
  it.each<[ConsentKind, string, string | null]>([
    ['extraction', '2027-01-02', '2027-07-02'],
    ['root_canal', '2026-08-31', '2027-02-28'],
    ['whitening', '2027-08-31', '2028-02-29'],
    ['implant', '2027-01-02', '2028-01-02'],
    ['implant', '2028-02-29', '2029-02-28'],
    ['orthodontics', '2027-01-02', null],
    ['general', '2027-01-02', null],
  ])('%s signed on %s: until %s', (kind, on, until) => {
    expect(consentUntil({ kind, on, adultOn: null })).toBe(until);
  });

  it('says for how many months, and that one without a limit has none', () => {
    expect(consentMonths('extraction')).toBe(6);
    expect(consentMonths('implant')).toBe(12);
    expect([consentMonths('general'), consentMonths('orthodontics')]).toEqual([null, null]);
  });

  it('covers its last day and not the next', () => {
    const all = [given('2027-01-02', [named([18])])];
    expect(word(needs([18]), all, '2027-07-02')).toBe('signed');
    expect(word(needs([18]), all, '2027-07-03')).toBe('old');
  });

  it('ends the day before the patient turns 18 when a guardian signed, whatever its kind', () => {
    const adultOn = '2027-03-01';
    expect(consentUntil({ kind: 'extraction', on: '2027-01-02', adultOn })).toBe('2027-02-28');
    expect(consentUntil({ kind: 'orthodontics', on: '2027-01-02', adultOn })).toBe('2027-02-28');
    expect(consentUntil({ kind: 'extraction', on: '2026-02-01', adultOn })).toBe('2026-08-01');
    const all = [given('2027-01-02', [named([18])], { adultOn })];
    expect(word(needs([18]), all, '2027-02-28')).toBe('signed');
    expect(word(needs([18]), all, '2027-03-01')).toBe('old');
  });
});

describe('what a consent covers', () => {
  const plan = { planItemId: 'p1' };
  it.each<[string, ConsentNeeded, ConsentNamed[], ConsentWord]>([
    ['nothing is signed', needs([18]), [], 'none'],
    ['the same tooth and treatment', needs([18]), [named([18])], 'signed'],
    ['another tooth', needs([28]), [named([18])], 'none'],
    ['another treatment of the same tooth', needs([18], 'root_canal'), [named([18])], 'none'],
    ['one signature for several', needs([28]), [named([18]), named([28])], 'signed'],
    ['a bridge named tooth by tooth', needs([14, 16]), [named([14]), named([16])], 'signed'],
    ['a bridge of which one tooth is new', needs([14, 16]), [named([14])], 'none'],
    [
      'the treatment of the plan itself',
      needs([18], 'extraction', plan),
      [named([18], 'extraction', plan)],
      'signed',
    ],
    [
      'the plan’s treatment, now on another tooth',
      needs([28], 'extraction', plan),
      [named([18], 'extraction', plan)],
      'none',
    ],
    [
      'the plan’s treatment, now of another kind',
      needs([18], 'implant', plan),
      [named([18], 'extraction', plan)],
      'none',
    ],
    [
      'one that needed no consent when it was signed',
      needs([18], 'extraction', plan),
      [named([18], null, plan)],
      'signed',
    ],
    ['no kind and no treatment in common', needs([18]), [named([18], null)], 'none'],
    [
      'the same record',
      needs([18], 'extraction', { recordIds: ['r1'] }),
      [named([18], 'extraction', { recordIds: ['r1'] })],
      'signed',
    ],
    [
      'the whole mouth',
      needs([], 'whitening', { area: 'mouth' }),
      [named([], 'whitening', { area: 'mouth' })],
      'signed',
    ],
    [
      'another part of the mouth',
      needs([], 'whitening', { area: 'upper' }),
      [named([], 'whitening', { area: 'lower' })],
      'none',
    ],
    [
      'the plan’s treatment that had no place until it was done',
      needs([], 'whitening', { ...plan, area: 'mouth' }),
      [named([], 'whitening', plan)],
      'signed',
    ],
    [
      'another general treatment of the same tooth',
      needs([11], 'general'),
      [named([11], 'general')],
      'none',
    ],
    [
      'another general treatment without a place',
      needs([], 'general'),
      [named([], 'general')],
      'none',
    ],
    [
      'the general treatment it names',
      needs([11], 'general', plan),
      [named([11], 'general', plan)],
      'signed',
    ],
    ['a treatment without a place, for one with', needs([], 'extraction'), [named([18])], 'none'],
  ])('%s', (_, need, items, expected) => {
    expect(word(need, items.length > 0 ? [given('2027-01-02', items)] : [])).toBe(expected);
  });

  it('covers a general text’s treatments without a limit', () => {
    const all = [given('2020-01-02', [named([18])], { kind: 'general' })];
    expect(word(needs([18]), all)).toBe('signed');
  });
});

describe('until it is done', () => {
  const done = (day: string, more: Partial<ConsentDone> = {}): ConsentDone => ({
    ...needs([18]),
    at: at(day, 12),
    ...more,
  });
  const all = [given('2027-01-02', [named([18], 'extraction', { recordIds: ['r1'] })])];

  it('asks again for the same treatment there after one was done', () => {
    expect(word(needs([18]), all, '2027-01-10', [done('2027-01-05')])).toBe('none');
    expect(word(needs([18]), all, '2027-01-10', [done('2027-01-05', { recordIds: ['r1'] })])).toBe(
      'none',
    );
  });
  it('is not spent by work done before it, unless it names that work', () => {
    expect(word(needs([18]), all, '2027-01-10', [done('2026-12-01')])).toBe('signed');
    const late = [done('2026-12-01', { recordIds: ['r1'] })];
    expect(word(needs([18]), all, '2027-01-10', late)).toBe('none');
  });
  it('still covers the work it names, taken back and done again', () => {
    const itself = needs([18], 'extraction', { recordIds: ['r1'] });
    expect(word(itself, all, '2027-01-10', [done('2027-01-05', { recordIds: ['r1'] })])).toBe(
      'signed',
    );
  });
  it('keeps covering the other teeth of the same signature', () => {
    const both = [given('2027-01-02', [named([18]), named([28])])];
    expect(word(needs([28]), both, '2027-01-10', [done('2027-01-05')])).toBe('signed');
  });
  it('goes on for a treatment of many visits', () => {
    const braces = [
      given('2026-01-02', [named([], 'orthodontics', { area: 'mouth' })], { kind: 'orthodontics' }),
    ];
    const step = done('2026-02-01', { teeth: [], area: 'mouth', kind: 'orthodontics' });
    const need = needs([], 'orthodontics', { area: 'mouth' });
    expect(word(need, braces, '2027-06-01', [step])).toBe('signed');
  });
});

describe('the patient’s last word', () => {
  const items = [named([18])];
  const signed = given('2027-01-02', items);
  const refused = given('2027-01-05', items, { state: 'refused' });
  it.each<[string, ConsentGiven[], ConsentWord]>([
    ['refused', [refused], 'refused'],
    ['signed, then refused', [signed, refused], 'refused'],
    ['refused, then signed', [given('2027-01-08', items), refused], 'signed'],
    ['withdrawn', [given('2027-01-05', items, { state: 'withdrawn' })], 'withdrawn'],
    [
      'withdrawn, though an earlier one was signed',
      [signed, given('2027-01-06', items, { state: 'withdrawn' })],
      'withdrawn',
    ],
    [
      'two of one day: the later',
      [given('2027-01-05', items, { at: at('2027-01-05', 15), id: 'late' }), refused],
      'signed',
    ],
  ])('%s', (_, all, expected) => {
    expect(word(needs([18]), all)).toBe(expected);
  });

  it('is an old signature while no other stands', () => {
    const old = given('2025-01-02', items);
    const stands = consentFor(needs([18]), [old], { today: '2027-01-10', done: [] });
    expect(stands).toEqual({ word: 'old', consent: old });
    // A lasting one beside it still covers.
    const general = given('2024-01-02', items, { kind: 'general' });
    const both = consentFor(needs([18]), [old, general], { today: '2027-01-10', done: [] });
    expect(both).toEqual({ word: 'signed', consent: general });
  });
  it('is not saved by what was signed before a refusal', () => {
    const general = given('2024-01-02', items, { kind: 'general' });
    const again = given('2026-02-01', items);
    const no = given('2025-01-01', items, { state: 'refused' });
    expect(word(needs([18]), [general, no, again], '2027-01-10')).toBe('old');
  });
});

it('says the gravest word of several works', () => {
  const of = (...words: ConsentWord[]) => gravest(words.map((w) => ({ word: w })))?.word ?? null;
  expect(of()).toBeNull();
  expect(of('signed', 'none')).toBe('none');
  expect(of('none', 'old', 'withdrawn')).toBe('withdrawn');
  expect(of('withdrawn', 'refused')).toBe('refused');
});

it('knows what the chart’s own work needs', () => {
  expect(consentKindOf('extracted')).toBe('extraction');
  expect(consentKindOf('root_canal')).toBe('root_canal');
  expect(consentKindOf('implant')).toBe('implant');
  expect(consentKindOf('filling')).toBeNull();
});
