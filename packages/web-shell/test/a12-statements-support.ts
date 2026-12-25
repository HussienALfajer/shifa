// The clinic behind «كشوف الأطباء» and «كشفي» (slice A-12-06; drawings `A12Statements`,
// `A12MyStatement`, approved 2026-12-24): a statement in each state and a fake API that answers with
// them. No total is the sum of its lines on purpose: a page that adds anything up shows another
// figure. Parsed with the contracts by a12-statements-contract.test.ts. Synthetic names only.
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { type Member, memberAs, reportsApi } from './a12-reporting-api.ts';
import {
  APPROVER,
  at,
  CASHIER_1,
  DOC_A,
  DOC_B,
  DOCTOR_A,
  DOCTOR_B,
  ID,
  m,
  PATIENT_1,
  PATIENT_2,
} from './a12-reporting-support.ts';
import { type FakeApi, json } from './support.ts';

export type Statement = Schemas['Statement'];
export type StatementHead = Schemas['StatementHead'];
export type StatementList = Schemas['StatementList'];
export type Payout = Schemas['Payout'];
export type Preview = Schemas['PayoutPreview'];

export const LIST_API = '/api/commissions/statements';
export const MINE_API = '/api/commissions/mine';
export const ONE_API = `${LIST_API}/${DOC_A}/2026-11`;
export const LIST_PAGE = '/reports/statements';
export const ONE_PAGE = `${LIST_PAGE}/${DOC_A}/2026-11`;

export const RULE: Schemas['CommissionRule'] = {
  pct: '40',
  effectiveFrom: '2026-01-01',
  lab: 'full',
  labPct: null,
  byName: APPROVER,
  at: '2026-01-01T07:00:00.000Z',
};

const line = (n: number): Statement['lines'][number] => ({
  receiptId: ID(200 + n),
  invoiceId: ID(300 + n),
  patientName: n % 2 === 0 ? PATIENT_1 : PATIENT_2,
  service: `خدمة ${String(n)}`,
  on: '2026-11-05',
  collected: m('10000'),
  labCost: m('0'),
  pct: '40',
  share: m('4000'),
  own: m('130000000', 'SYP'),
});
export const LINES = Array.from({ length: 3 }, (_, i) => line(i));
export const linesOf = (count: number) => Array.from({ length: count }, (_, i) => line(i));

/** November, ended and waiting for its approval. */
export function statement(extra: Partial<Statement> = {}): Statement {
  return {
    memberId: DOC_A,
    name: DOCTOR_A,
    active: true,
    month: '2026-11',
    state: 'ready',
    rule: RULE,
    collected: m('283100'),
    share: m('102744'),
    // As the API answers before the approval: nothing is owed yet. Null is a support session's.
    paid: m('0'),
    remaining: m('0'),
    blockedBy: null,
    version: 0,
    allowed: ['approve', 'show_live'],
    ladder: {
      collected: m('283100'),
      labCost: m('26000'),
      afterLab: m('257100'),
      pct: '40',
      own: m('102840'),
      adjustments: m('-96'),
      carriedIn: m('0'),
      total: m('102744'),
      carriedOut: m('0'),
    },
    rules: [RULE],
    lines: LINES,
    lineCount: LINES.length,
    nextCursor: null,
    adjustments: [
      {
        month: '2026-10',
        causeKey: 'refund',
        on: '2026-11-08',
        invoiceId: ID(310),
        patientName: PATIENT_1,
        service: 'تنظيف',
        amount: m('-96'),
      },
    ],
    payouts: [],
    checks: { openSessions: [], missingLabCost: [], matchesReport: true },
    approval: null,
    liveForDoctor: false,
    ...extra,
  };
}

export const payout = (n: number, extra: Partial<Payout> = {}): Payout => ({
  id: ID(400 + n),
  at: at('12:00', '2026-12-02'),
  byName: CASHIER_1,
  source: 'drawer',
  sessionId: ID(500),
  amount: m('50000'),
  rate: '1',
  baseEquivalent: m('50000'),
  fraction: m('0'),
  note: null,
  reverses: null,
  reversedBy: null,
  ...extra,
});

export const approved = (extra: Partial<Statement> = {}): Statement =>
  statement({
    state: 'approved',
    version: 4,
    allowed: ['pay', 'reverse', 'show_live'],
    paid: m('0'),
    remaining: m('102744'),
    payouts: [],
    checks: null,
    approval: { byName: APPROVER, at: at('09:00', '2026-12-02') },
    ...extra,
  });

export const partlyPaid = (extra: Partial<Statement> = {}): Statement =>
  approved({
    state: 'partly_paid',
    version: 5,
    paid: m('50000'),
    remaining: m('52744'),
    payouts: [payout(1)],
    ...extra,
  });

export const preview = (extra: Partial<Preview> = {}): Preview => ({
  source: 'drawer',
  currency: 'USD',
  rateId: null,
  rate: '1',
  rounded: m('102700'),
  baseEquivalent: m('102700'),
  fraction: m('44'),
  closes: true,
  drawerHolds: m('500000'),
  version: 4,
  ...extra,
});

export const headOf = ({
  memberId,
  name,
  active,
  month,
  state,
  rule,
  collected,
  share,
  paid,
  remaining,
  blockedBy,
  version,
  allowed,
}: Statement): StatementHead => ({
  memberId,
  name,
  active,
  month,
  state,
  rule,
  collected,
  share,
  paid,
  remaining,
  blockedBy,
  version,
  allowed,
});

export const list = (extra: Partial<StatementList> = {}): StatementList => ({
  month: '2026-11',
  items: [
    headOf(statement()),
    { ...headOf(partlyPaid()), memberId: DOC_B, name: DOCTOR_B, allowed: ['pay'] },
  ],
  totals: {
    share: m('300100'),
    paid: m('70200'),
    remaining: m('60300'),
    awaiting: m('102744'),
  },
  months: ['2026-12', '2026-11', '2026-10'],
  ...extra,
});

export const mine = (extra: Partial<Schemas['MyStatements']> = {}): Schemas['MyStatements'] => ({
  items: [
    {
      month: '2026-11',
      state: 'partly_paid',
      share: m('102744'),
      paid: m('50000'),
      remaining: m('52744'),
    },
    { month: '2026-10', state: 'paid', share: m('88000'), paid: m('88000'), remaining: m('0') },
  ],
  live: null,
  ...extra,
});

const KEYS: Record<Member, readonly string[]> = {
  owner: ['commissions.view', 'commissions.approve', 'commissions.pay', 'billing.cash.session'],
  accountant: ['commissions.view', 'commissions.pay', 'billing.cash.session'],
  receptionist: [],
  doctor: ['commissions.own'],
  assistant: ['commissions.own'],
  support: ['commissions.view'],
};

export function statementMember(member: Member): SessionView {
  // The assistant here is a doctor whose reports the owner closed: their own statement alone.
  const session: SessionView =
    member === 'assistant'
      ? { ...memberAs(member), roles: memberAs('doctor').roles }
      : memberAs(member);
  return { ...session, permissions: [...new Set([...session.permissions, ...KEYS[member]])] };
}

/** The reports' clinic, with its statements answered as the fixtures. */
export function statementsApi(member: Member = 'owner', one: Statement = statement()): FakeApi {
  const api = reportsApi(member);
  api.session = statementMember(member);
  api.answers[LIST_API] = () => json(200, list());
  api.answers[ONE_API] = () => json(200, one);
  api.answers[MINE_API] = () => json(200, mine());
  api.answers[`${MINE_API}/2026-11`] = () => json(200, { ...one, allowed: [] });
  api.answers[`${ONE_API}/payouts/preview`] = (body) => {
    const { source, currency } = body as { source: Preview['source']; currency: 'USD' };
    return json(200, preview({ source, currency, version: one.version }));
  };
  return api;
}
