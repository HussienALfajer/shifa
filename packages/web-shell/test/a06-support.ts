// Fixtures of the A-06 rates and setup screens (slice A-06-10; drawings `A06Rates`,
// `A06RateAdmin` on "Shifa Screens · Clinic web", approved 2026-12-11): a clinic with two branches
// (الشهباء: SYP, TRY and USD; اعزاز: TRY and USD), the members who read and set rates (owner,
// accountant, receptionist, a support session), and the answers of the billing routes, typed from
// the contracts so a contract change breaks them. Synthetic names only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { createRandom, generatePersonName } from '@shifa/testing';
import { onlineManager } from '@tanstack/react-query';
import { flush, type Rendered, renderShell } from './render.tsx';
import { type FakeApi, fakeApi, json, SESSION } from './support.ts';

export type RatesNow = Schemas['RatesNow'];
export type RateNow = Schemas['RateNow'];
export type BillingRate = Schemas['BillingRate'];
export type BillingContext = Schemas['BillingContext'];
export type RateHistory = Schemas['RateHistory'];
export type MySession = Schemas['MySession'];
export type UnpaidInvoiceItem = Schemas['UnpaidInvoiceItem'];

const random = createRandom(2026_12_14);
const name = (sex: 'male' | 'female') => {
  const n = generatePersonName(random, { sex, adult: true, region: 'aleppo' });
  return `${n.given} ${n.family}`;
};

/** Up to 99 as they always were; four digits from 100 (A-12-06). */
export const ID = (n: number) =>
  `6c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d${n < 100 ? '3e' : ''}${String(n).padStart(n < 100 ? 2 : 4, '0')}`;
export const TENANT = ID(1);
export const SHAHBA = ID(2);
export const AZAZ = ID(3);
export const SHAHBA_NAME = 'فرع الشهباء';
export const AZAZ_NAME = 'فرع اعزاز';
export const CLINIC_NAME = 'مجمع النجار الطبي';

export const ACCOUNTANT = name('female');
export const AZAZ_ACCOUNTANT = name('female');
export const CASHIER = name('female');
export const DOCTOR = `د. ${name('male')}`;
export const PATIENT_A = name('female');
export const PATIENT_B = name('male');
export const OTHER_CASHIER = name('female');

/** 10:40 in Damascus on Wednesday 2 December 2026. */
export const NOW = '2026-12-02T07:40:00.000Z';
/** `HH:mm` in Damascus as a UTC instant of 2 December 2026. */
export const at = (time: string, day = '2026-12-02') => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const [y = 2026, mo = 12, d = 2] = day.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h - 3, m)).toISOString();
};

type Role = 'owner' | 'accountant' | 'receptionist' | 'support' | 'assistant';

const ALL_BILLING = [
  'billing.view',
  'billing.charge',
  'billing.cash.session',
  'billing.rates.manage',
  'billing.rates.override',
  'billing.discount.above_limit',
  'billing.refund',
  'billing.void',
  'billing.cash.approve',
  'billing.setup.manage',
];

const PERMISSIONS: Record<Exclude<Role, 'support'>, string[]> = {
  owner: ['queue.view', 'queue.manage', 'patients.view', ...ALL_BILLING],
  accountant: [
    'queue.view',
    'billing.view',
    'billing.charge',
    'billing.cash.session',
    'billing.rates.manage',
    'billing.rates.override',
    'billing.discount.above_limit',
    'billing.refund',
    'billing.void',
    'billing.cash.approve',
  ],
  receptionist: [
    'queue.view',
    'queue.manage',
    'patients.view',
    'billing.view',
    'billing.charge',
    'billing.cash.session',
  ],
  assistant: ['queue.view'],
};

export function sessionAs(role: Role, branchId: string | null = SHAHBA): SessionView {
  const base: SessionView = {
    ...SESSION,
    tenantId: TENANT,
    branchId,
    roles: [{ role: role === 'support' ? 'owner' : role, tenantId: TENANT, branchId: null }],
    permissions: PERMISSIONS[role === 'support' ? 'owner' : role],
  };
  if (role !== 'support') return base;
  return {
    ...base,
    platformAdmin: true,
    support: {
      grantId: ID(90),
      clinicName: CLINIC_NAME,
      reason: 'سعر الصرف لا يظهر في الاستقبال',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      now: new Date().toISOString(),
    },
  };
}

export const MY_CLINICS = {
  clinics: [
    {
      tenantId: TENANT,
      name: CLINIC_NAME,
      status: 'active',
      selectable: true,
      roles: ['owner'],
      tenantWide: true,
      lastActiveAt: NOW,
      solo: false,
      branches: [
        { id: SHAHBA, name: SHAHBA_NAME },
        { id: AZAZ, name: AZAZ_NAME },
      ],
    },
  ],
  invitations: [],
};

export function context(branchId = SHAHBA, extra: Partial<BillingContext> = {}): BillingContext {
  return {
    branchId,
    timeZone: 'Asia/Damascus',
    enabled: branchId === AZAZ ? ['TRY', 'USD'] : ['SYP', 'TRY', 'USD'],
    base: 'USD',
    cashUnits: [
      { currency: 'SYP', unit: '10', notes: ['10', '25', '50', '100', '200', '500'] },
      { currency: 'TRY', unit: '1', notes: ['5', '10', '20', '50', '100', '200'] },
      { currency: 'USD', unit: '1', notes: ['1', '5', '10', '20', '50', '100'] },
    ],
    rounding: 'nearest_patient_favour',
    sypDisplay: true,
    staleHours: 8,
    confirmChangePct: '10',
    overrideMaxPct: '3',
    discountLimitPct: '10',
    closeThresholdUnits: 2,
    receiptWidth: '80',
    session: null,
    expenseCategories: [],
    ...extra,
  };
}

export function rate(n: number, extra: Partial<BillingRate> = {}): BillingRate {
  return {
    id: ID(20 + n),
    currency: 'SYP',
    base: 'USD',
    receive: '145.25',
    give: '144.50',
    effectiveAt: at('09:05'),
    scope: 'clinic',
    branchId: null,
    authorName: ACCOUNTANT,
    source: 'manual',
    note: null,
    reason: null,
    changePct: '0.52',
    endsBranchOverride: false,
    enteredAt: at('09:05'),
    ...extra,
  };
}

export const SYP_RATE = rate(1);
export const TRY_RATE = rate(2, {
  currency: 'TRY',
  receive: '41.80',
  give: '41.80',
  changePct: '0.24',
});

export function tile(current: BillingRate, extra: Partial<RateNow> = {}): RateNow {
  return {
    currency: current.currency,
    state: 'fresh',
    current,
    clinicRate: null,
    lastRateBeforeToday: null,
    ...extra,
  };
}

export function ratesNow(extra: Partial<RatesNow> = {}): RatesNow {
  return {
    branchId: SHAHBA,
    base: 'USD',
    enabled: ['SYP', 'TRY', 'USD'],
    rates: [tile(SYP_RATE), tile(TRY_RATE)],
    next: [],
    staleHours: 8,
    serverTime: NOW,
    ...extra,
  };
}

/** No rate entered today: yesterday's struck through (gap 3). */
export function noneToday(when = at('17:40', '2026-12-01')): RatesNow {
  return ratesNow({
    serverTime: at('08:40'),
    rates: [
      tile(SYP_RATE, {
        state: 'none_today',
        current: null,
        lastRateBeforeToday: rate(5, { effectiveAt: when }),
      }),
      tile(TRY_RATE, {
        state: 'none_today',
        current: null,
        lastRateBeforeToday: rate(6, {
          currency: 'TRY',
          receive: '41.70',
          give: '41.70',
          effectiveAt: when,
        }),
      }),
    ],
  });
}

/** Azaz: TRY with the branch's own rate and the clinic's beside it (gap 7). */
export function azazNow(): RatesNow {
  return ratesNow({
    branchId: AZAZ,
    enabled: ['TRY', 'USD'],
    rates: [
      tile(
        rate(7, {
          currency: 'TRY',
          receive: '41.50',
          give: '41.30',
          scope: 'branch',
          branchId: AZAZ,
          effectiveAt: at('08:50'),
          authorName: AZAZ_ACCOUNTANT,
        }),
        { clinicRate: TRY_RATE },
      ),
    ],
  });
}

export function mySession(extra: Partial<MySession> = {}): MySession {
  return {
    session: {
      id: ID(40),
      member: { memberId: ID(41), name: CASHIER },
      branchId: SHAHBA,
      deviceLabel: null,
      openedAt: at('08:32'),
      branchDay: '2026-12-02',
      closedAt: null,
      countedAt: null,
      state: 'open',
      perCurrency: [
        {
          currency: 'SYP',
          float: { currency: 'SYP', minor: '5000000' },
          saleCount: 14,
          refundCount: 0,
          expenses: { currency: 'SYP', minor: '0' },
          safeDeposits: { currency: 'SYP', minor: '0' },
          floatAdjustments: { currency: 'SYP', minor: '0' },
          doctorPayouts: { currency: 'SYP', minor: '0' },
          counted: null,
        },
      ],
      roundingTotal: { currency: 'USD', minor: '0' },
      receiptCount: 14,
      approval: null,
      remindedAt: null,
      version: 3,
    },
    movements: [
      {
        id: ID(42),
        photo: null,
        at: at('10:31'),
        kind: 'sale',
        currency: 'SYP',
        nonCash: false,
        ref: null,
        categoryId: null,
        note: null,
        byName: CASHIER,
      },
      {
        id: ID(43),
        photo: null,
        at: at('09:12'),
        kind: 'sale',
        currency: 'SYP',
        nonCash: false,
        ref: null,
        categoryId: null,
        note: null,
        byName: CASHIER,
      },
    ],
    lastClose: null,
    ...extra,
  };
}

export function unpaid(n: number, extra: Partial<UnpaidInvoiceItem> = {}): UnpaidInvoiceItem {
  return {
    id: ID(60 + n),
    number: `2026-00018${String(n)}`,
    state: 'issued',
    patient: { id: ID(70 + n), displayName: PATIENT_A, fileNumber: 10233 },
    doctor: { memberId: ID(80), name: DOCTOR },
    balance: { currency: 'SYP', minor: '150000' },
    equivalents: {
      items: [
        { currency: 'USD', minor: '1033' },
        { currency: 'TRY', minor: '43167' },
      ],
      ratesAt: at('09:05'),
    },
    createdAt: at('09:30'),
    ...extra,
  };
}

export const UNPAID = [
  unpaid(1),
  unpaid(2, {
    number: null,
    state: 'draft',
    patient: { id: ID(72), displayName: PATIENT_B, fileNumber: 10288 },
    balance: { currency: 'USD', minor: '20000' },
  }),
];

export const BILLING = '/billing';
export const RATES = '/billing/rates';
export const QUEUE = '/queue';

/** The routes' default answers for a member; tests override `api.answers` per case. */
export function billingApi(role: Role = 'accountant', branchId: string | null = SHAHBA): FakeApi {
  // A support session, as the API gives it: no branch, and no membership in GET /me/clinics.
  const support = role === 'support';
  const api = fakeApi(sessionAs(role, support ? null : branchId));
  api.answers['/api/me/clinics'] = () => json(200, support ? { clinics: [] } : MY_CLINICS);
  api.answers['/api/branches'] = () =>
    json(200, { active: MY_CLINICS.clinics[0]?.branches ?? [], archived: [] });
  api.answers['/api/billing/context'] = (_b, url) =>
    json(200, context(url.searchParams.get('branchId') ?? SHAHBA));
  api.answers['/api/billing/rates/now'] = (_b, url) =>
    json(200, url.searchParams.get('branchId') === AZAZ ? azazNow() : ratesNow());
  api.answers['/api/billing/sessions/mine'] = () => json(200, mySession());
  api.answers['/api/billing/invoices'] = () => json(200, { items: UNPAID });
  api.answers['/api/billing/rates'] = (body) =>
    body === undefined
      ? json(200, {
          items: [
            SYP_RATE,
            rate(3, {
              receive: '144.50',
              give: '144.00',
              changePct: '-0.35',
              effectiveAt: at('17:40', '2026-12-01'),
            }),
          ],
          nextCursor: null,
          total: 2,
          current: SYP_RATE,
        } satisfies RateHistory)
      : json(201, { rate: rate(9, { receive: '146.00', give: '145.20' }), now: ratesNow() });
  // No Centrifugo behind the fake: the pages poll (A-05-05).
  api.answers['/api/realtime/token'] = () =>
    json(503, { error: { code: 'unavailable', message: 'Error' } });
  return api;
}

let current: Rendered | undefined;

export async function openPage(api: FakeApi, path: string): Promise<HTMLElement> {
  onlineManager.setOnline(true);
  current = await renderShell('clinic', api, path);
  await flush(150);
  return current.container;
}

export async function closePage(): Promise<void> {
  await current?.unmount();
  current = undefined;
}

export const routerOf = () => {
  if (!current) throw new Error('no page');
  return current.router;
};

/** The value, or the test fails naming what was missing. */
export function must<T>(value: T | null | undefined, what = 'element'): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`);
  return value;
}

export const one = (selector: string, root: ParentNode = document): HTMLElement =>
  must(root.querySelector<HTMLElement>(selector), selector);

export function buttonNamed(root: ParentNode, words: string): HTMLButtonElement {
  const found = [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.getAttribute('aria-label') === words || b.textContent.trim() === words,
  );
  return must(found, `button ${words}`);
}

export const hasButton = (root: ParentNode, words: string) =>
  [...root.querySelectorAll('button')].some(
    (b) => b.getAttribute('aria-label') === words || b.textContent.trim() === words,
  );

/** Request lines (`/api/billing/rates?currency=SYP…`) to `path`. */
export const requestsTo = (api: FakeApi, path: string) =>
  api.requested.filter((r) => r.startsWith(`/api${path}?`) || r === `/api${path}`);

export const bodiesOf = (api: FakeApi, path: string) => api.bodies[`/api${path}`] ?? [];
