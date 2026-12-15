// Fixtures of «صندوقي» and «الصناديق» (slice A-06-12; drawings `A06Drawer` as redrawn and approved
// 2026-12-15 (OD-196, OD-197, OD-220, OD-221) and `A06Sessions`): a cashier's session in each state,
// blind before the count (counts of sales and refunds, no amounts) and full after it, its
// movements, and the branch day. Synthetic names only (`@shifa/testing`, through a06-support).
import type { Schemas } from '@shifa/api-client-ts';
import { ACCOUNTANT, at, CASHIER, ID, SHAHBA } from './a06-support.ts';

export type Session = Schemas['Session'];
export type SessionCurrency = Schemas['SessionCurrency'];
export type SessionMovement = Schemas['SessionMovement'];
export type MySession = Schemas['MySession'];
export type SessionDay = Schemas['SessionDay'];

export const DRAWER = '/billing/drawer';
export const SESSIONS = '/billing/sessions';
export const SESSION_ID = ID(40);
export const STATIONERY = ID(50);
export const HOSPITALITY = ID(51);

type Cur = 'SYP' | 'TRY' | 'USD';
const m = (currency: Cur, minor: string) => ({ currency, minor });

/** Before the count: the own cashier sees counts of sales and refunds, never their amounts. */
export const BLIND: SessionCurrency[] = [
  {
    currency: 'SYP',
    float: m('SYP', '500000'),
    saleCount: 9,
    refundCount: 1,
    expenses: m('SYP', '150000'),
    safeDeposits: m('SYP', '1000000'),
    floatAdjustments: m('SYP', '0'),
    counted: null,
  },
  {
    currency: 'TRY',
    float: m('TRY', '50000'),
    saleCount: 3,
    refundCount: 0,
    expenses: m('TRY', '0'),
    safeDeposits: m('TRY', '0'),
    floatAdjustments: m('TRY', '0'),
    counted: null,
  },
  {
    currency: 'USD',
    float: m('USD', '5000'),
    saleCount: 6,
    refundCount: 1,
    expenses: m('USD', '0'),
    safeDeposits: m('USD', '20000'),
    floatAdjustments: m('USD', '0'),
    counted: null,
  },
];

/** After the count: expected, difference and the threshold flag per currency (TRY over it). */
export const COUNTED: SessionCurrency[] = [
  {
    currency: 'SYP',
    float: m('SYP', '500000'),
    sales: m('SYP', '1422000'),
    refunds: m('SYP', '73000'),
    expenses: m('SYP', '150000'),
    safeDeposits: m('SYP', '1000000'),
    floatAdjustments: m('SYP', '0'),
    expected: m('SYP', '699000'),
    counted: m('SYP', '698000'),
    difference: m('SYP', '-1000'),
    overThreshold: false,
  },
  {
    currency: 'TRY',
    float: m('TRY', '50000'),
    sales: m('TRY', '170000'),
    refunds: m('TRY', '0'),
    expenses: m('TRY', '0'),
    safeDeposits: m('TRY', '0'),
    floatAdjustments: m('TRY', '0'),
    expected: m('TRY', '220000'),
    counted: m('TRY', '218000'),
    difference: m('TRY', '-2000'),
    overThreshold: true,
  },
  {
    currency: 'USD',
    float: m('USD', '5000'),
    sales: m('USD', '23000'),
    refunds: m('USD', '1000'),
    expenses: m('USD', '0'),
    safeDeposits: m('USD', '20000'),
    floatAdjustments: m('USD', '0'),
    expected: m('USD', '7000'),
    counted: m('USD', '7000'),
    difference: m('USD', '0'),
    overThreshold: false,
  },
];

export function session(extra: Partial<Session> = {}): Session {
  return {
    id: SESSION_ID,
    member: { memberId: ID(41), name: CASHIER },
    branchId: SHAHBA,
    deviceLabel: null,
    openedAt: at('08:32'),
    branchDay: '2026-12-02',
    closedAt: null,
    countedAt: null,
    state: 'open',
    perCurrency: BLIND,
    roundingTotal: m('USD', '9'),
    receiptCount: 18,
    approval: null,
    remindedAt: null,
    version: 7,
    ...extra,
  };
}

export const awaiting = (extra: Partial<Session> = {}) =>
  session({ state: 'awaiting_approval', countedAt: at('17:40'), perCurrency: COUNTED, ...extra });

export const closed = (extra: Partial<Session> = {}) =>
  session({
    state: 'closed',
    countedAt: at('17:40'),
    closedAt: at('17:52'),
    perCurrency: COUNTED,
    approval: { byName: ACCOUNTANT, at: at('17:52'), note: 'باقٍ أُعطي مرتين' },
    nonCash: m('SYP', '222625'),
    ...extra,
  });

const move = (
  n: number,
  time: string,
  kind: SessionMovement['kind'],
  currency: Cur,
  amount: string | null,
  extra: Partial<SessionMovement> = {},
): SessionMovement => ({
  id: ID(n),
  at: at(time),
  kind,
  currency,
  ...(amount === null ? {} : { amount: m(currency, amount) }),
  nonCash: false,
  ref: null,
  categoryId: null,
  note: null,
  byName: CASHIER,
  ...extra,
});

/** Oldest first, as the API sends them; sale and refund amounts absent before the count. */
export const BLIND_MOVES: SessionMovement[] = [
  move(30, '09:58', 'safe_deposit', 'SYP', '-1000000'),
  move(31, '10:05', 'expense', 'SYP', '-150000', { categoryId: STATIONERY, note: 'ورق طابعة' }),
  move(32, '10:20', 'refund', 'SYP', null, { ref: '2026-000177' }),
  move(33, '10:52', 'sale', 'USD', null, { ref: '2026-000185' }),
  move(34, '10:52', 'change', 'SYP', '-3000', { ref: '2026-000185' }),
];

export const FULL_MOVES: SessionMovement[] = BLIND_MOVES.map((x) =>
  x.kind === 'refund'
    ? { ...x, amount: m('SYP', '-73000') }
    : x.kind === 'sale'
      ? { ...x, amount: m('USD', '1000') }
      : x,
);

export function mine(extra: Partial<MySession> = {}): MySession {
  return { session: session(), movements: BLIND_MOVES, lastClose: null, ...extra };
}

export const CATEGORIES = [
  { id: STATIONERY, label: 'قرطاسية' },
  { id: HOSPITALITY, label: 'ضيافة' },
];
