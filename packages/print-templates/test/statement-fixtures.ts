// A doctor's statement for the tests of its paper (A-12-06): names from the synthetic generator, and
// amounts that are only there to be printed, so that none is the sum of the others.
import type { Money, Payout, Statement } from '@shifa/contracts';
import { createRandom, fullName, generatePersonName } from '@shifa/testing';
import type { StatementPaper } from '../src/index.ts';
import { usd } from './report-fixtures.ts';

const random = createRandom(2027_01_13);
const person = (sex: 'male' | 'female') =>
  fullName(generatePersonName(random, { sex, region: 'aleppo', adult: true }));
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const syp = (minor: number): Money => ({ currency: 'SYP', minor: String(minor) });

const RULE: Statement['rules'][number] = {
  pct: '40',
  effectiveFrom: '2026-01-01',
  lab: 'full',
  labPct: null,
  byName: person('female'),
  at: '2026-01-01T07:00:00.000Z',
};

export const linesOf = (count: number): Statement['lines'] =>
  Array.from({ length: count }, (_, i) => ({
    receiptId: id(100 + i),
    invoiceId: id(1100 + i),
    patientName: person(i % 2 === 0 ? 'female' : 'male'),
    service: ['تنظيف وتلميع', 'حشوة ضوئية', 'تاج زيركون'][i % 3] ?? '',
    on: `2026-11-${String(1 + (i % 28)).padStart(2, '0')}`,
    collected: usd(10_000 + i),
    labCost: usd(i % 3 === 2 ? 6_500 : 0),
    pct: '40',
    share: usd(4_000 + i),
    own: i % 2 === 0 ? syp(130_000_000) : usd(10_000 + i),
  }));

const payout = (n: number, over: Partial<Payout> = {}): Payout => ({
  id: id(2000 + n),
  at: '2026-12-03T09:00:00.000Z',
  byName: person('male'),
  source: 'drawer',
  sessionId: id(3000),
  amount: usd(50_000),
  rate: '1',
  baseEquivalent: usd(50_000),
  fraction: usd(0),
  note: null,
  reverses: null,
  reversedBy: null,
  ...over,
});

/** Approved, paid in part, with a payout reversed and an amount of an earlier month. */
export function statement(over: Partial<Statement> = {}): Statement {
  return {
    memberId: id(1),
    name: `د. ${person('male')}`,
    active: true,
    month: '2026-11',
    state: 'partly_paid',
    rule: RULE,
    collected: usd(283_100),
    share: usd(100_244),
    paid: usd(50_000),
    remaining: usd(50_244),
    blockedBy: null,
    version: 7,
    allowed: ['pay', 'reverse', 'show_live'],
    ladder: {
      collected: usd(283_100),
      labCost: usd(26_000),
      afterLab: usd(257_100),
      pct: '40',
      own: usd(102_840),
      adjustments: usd(-96),
      carriedIn: usd(-2_500),
      total: usd(100_244),
      carriedOut: usd(0),
    },
    rules: [RULE],
    lines: linesOf(3),
    lineCount: 3,
    nextCursor: null,
    adjustments: [
      {
        month: '2026-10',
        causeKey: 'refund',
        on: '2026-11-08',
        invoiceId: id(1200),
        patientName: person('female'),
        service: 'تنظيف وتلميع',
        amount: usd(-96),
      },
    ],
    payouts: [
      payout(1),
      payout(2, {
        amount: syp(130_000_000),
        rate: '13000',
        baseEquivalent: usd(10_000),
        reversedBy: id(2003),
      }),
      payout(3, {
        amount: syp(-130_000_000),
        rate: '13000',
        baseEquivalent: usd(-10_000),
        reverses: id(2002),
        note: 'سُلّمت لشخص آخر',
      }),
    ],
    checks: null,
    approval: { byName: person('female'), at: '2026-12-02T22:30:00.000Z' },
    liveForDoctor: false,
    ...over,
  };
}

export const paperOf = (over: Partial<Statement> = {}): StatementPaper => ({
  statement: statement(over),
  clinicName: 'عيادة الياسمين',
  maker: person('female'),
  madeAt: '2026-12-03T08:30:00.000Z',
});
