// Fixtures of «إعدادات الفوترة» and «الأسعار والخدمات» (slice A-06-10 checkpoint 3; drawings
// `A06Settings`, `A06PriceList` on "Shifa Screens · Clinic web", approved 2026-12-11): the
// clinic's billing settings (الشهباء with three currencies and the Turkish lira held by an open
// drawer; اعزاز with two), its price list and one service's history, typed from the contracts.
// Synthetic names only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import { createRandom, generatePersonName } from '@shifa/testing';
import { AZAZ, billingApi, ID, mySession, NOW, SHAHBA } from './a06-support.ts';
import { type FakeApi, json } from './support.ts';

export type BillingSettings = Schemas['BillingSettings'];
export type Service = Schemas['Service'];
export type ServiceDetail = Schemas['ServiceDetail'];
export type ServicePage = Schemas['ServicePage'];
export type AppointmentType = Schemas['AppointmentType'];

const random = createRandom(2026_12_15);
const name = (sex: 'male' | 'female') => {
  const n = generatePersonName(random, { sex, adult: true, region: 'aleppo' });
  return `${n.given} ${n.family}`;
};

export const OWNER = name('male');
export const SECOND_CASHIER = name('female');
export const SETTINGS = '/billing/settings';
export const SERVICES = '/billing/services';

export function settings(extra: Partial<BillingSettings> = {}): BillingSettings {
  return {
    branches: [
      { branchId: SHAHBA, enabled: ['SYP', 'TRY', 'USD'], lockedOn: ['TRY'] },
      { branchId: AZAZ, enabled: ['TRY', 'USD'], lockedOn: [] },
    ],
    cashUnits: [
      { currency: 'SYP', unit: '10', notes: ['10', '25', '50', '100', '200', '500'] },
      { currency: 'TRY', unit: '1', notes: ['5', '10', '20', '50', '100', '200'] },
      { currency: 'USD', unit: '1', notes: ['1', '5', '10', '20', '50', '100'] },
    ],
    rounding: 'nearest_patient_favour',
    base: { currency: 'USD', locked: true, firstPostingAt: '2026-09-01T06:00:00.000Z' },
    sypDisplay: true,
    staleHours: 8,
    confirmChangePct: '10',
    overrideMaxPct: '3',
    discountLimitPct: '10',
    closeThresholdUnits: 2,
    offerDays: 30,
    expenseCategories: [
      { id: ID(50), label: 'قرطاسية', archived: false, useCount: 12 },
      { id: ID(51), label: 'نظافة', archived: false, useCount: 4 },
    ],
    updatedAt: '2026-11-28T08:00:00.000Z',
    updatedByName: OWNER,
    version: 4,
    ...extra,
  };
}

/** Before the first invoice: the base can still change. */
export const UNLOCKED = settings({
  base: { currency: 'USD', locked: false, firstPostingAt: null },
});

/** The branch day's drawers, for the names of those that hold a currency. */
export function sessionDay(): Schemas['SessionDay'] {
  const open = mySession().session;
  if (!open) throw new Error('no session');
  return {
    branchId: SHAHBA,
    date: '2026-12-02',
    timeZone: 'Asia/Damascus',
    day: [],
    roundingTotal: { currency: 'USD', minor: '0' },
    nonCash: { currency: 'USD', minor: '0' },
    sessions: [open, { ...open, id: ID(44), member: { memberId: ID(45), name: SECOND_CASHIER } }],
  };
}

export const CONSULT_TYPE = ID(30);
export const ECG_TYPE = ID(31);

function apptType(id: string, typeName: string, service: string | null): AppointmentType {
  return {
    id,
    name: typeName,
    durationMinutes: 20,
    bufferMinutes: 0,
    colour: 'teal',
    doctorIds: null,
    doctorNames: [],
    roomIds: [],
    roomNames: [],
    roomBranchIds: [],
    usedCount: 0,
    lastUsedAt: null,
    futureCount: 0,
    archivedAt: null,
    updatedAt: NOW,
    defaultServiceId: service,
  };
}

export function service(n: number, extra: Partial<Service> = {}): Service {
  return {
    id: ID(10 + n),
    name: `خدمة ${String(n)}`,
    code: null,
    currency: 'SYP',
    price: { currency: 'SYP', minor: '100000' },
    branchPrices: [],
    appointmentTypeIds: [],
    active: true,
    dental: null,
    usedCount: 0,
    updatedAt: '2026-11-28T08:00:00.000Z',
    updatedByName: OWNER,
    version: 3,
    ...extra,
  };
}

export const CONSULT = service(1, {
  name: 'كشف عام',
  code: 'D10',
  price: { currency: 'SYP', minor: '150000' },
  appointmentTypeIds: [CONSULT_TYPE],
  usedCount: 140,
});
export const FILLING = service(2, {
  name: 'حشوة ضوئية',
  code: 'F20',
  currency: 'USD',
  price: { currency: 'USD', minor: '2500' },
  branchPrices: [{ branchId: AZAZ, price: { currency: 'USD', minor: '2000' } }],
});
export const XRAY = service(3, {
  name: 'صورة شعاعية',
  active: false,
  price: { currency: 'SYP', minor: '50000' },
});
export const SERVICES_LIST = [CONSULT, FILLING, XRAY];

export const TYPES = [
  apptType(CONSULT_TYPE, 'استشارة جديدة', CONSULT.id),
  apptType(ECG_TYPE, 'تخطيط قلب', null),
];

export function detail(extra: Partial<ServiceDetail> = {}): ServiceDetail {
  return {
    ...CONSULT,
    history: [
      {
        at: '2026-11-28T08:00:00.000Z',
        byName: OWNER,
        kind: 'price',
        branchId: null,
        from: { currency: 'SYP', minor: '125000' },
        to: { currency: 'SYP', minor: '150000' },
      },
      {
        at: '2026-09-01T08:00:00.000Z',
        byName: OWNER,
        kind: 'created',
        branchId: null,
        from: null,
        to: { currency: 'SYP', minor: '125000' },
      },
    ],
    draftsAffected: 3,
    ...extra,
  };
}

export const servicePage = (items = SERVICES_LIST): ServicePage => ({
  items,
  total: items.length,
  nextCursor: null,
});

/** The setup routes' default answers on top of the rates' (`billingApi`). */
export function setupApi(role: Parameters<typeof billingApi>[0] = 'owner'): FakeApi {
  const api = billingApi(role, SHAHBA);
  api.answers['/api/billing/settings'] = (body) =>
    json(200, body === undefined ? settings() : settings({ version: 5 }));
  api.answers['/api/billing/settings/base'] = () =>
    json(200, settings({ base: { currency: 'SYP', locked: false, firstPostingAt: null } }));
  api.answers['/api/billing/sessions'] = () => json(200, sessionDay());
  api.answers['/api/billing/services/search'] = () => json(200, servicePage());
  api.answers[`/api/billing/services/${CONSULT.id}`] = (body) =>
    json(200, body === undefined ? detail() : { ...CONSULT, version: 4, moved: [] });
  api.answers[`/api/billing/services/${FILLING.id}`] = () =>
    json(200, { ...FILLING, history: [], draftsAffected: 0 });
  api.answers['/api/billing/services'] = () =>
    json(201, { ...service(9, { name: 'تنظيف أسنان' }), moved: [] });
  api.answers['/api/scheduling/appointment-types'] = () =>
    json(200, { items: TYPES, counts: { active: TYPES.length, archived: 0 } });
  api.answers['/api/billing/commission-rules'] = (body) => {
    if (body === undefined) return json(200, { doctors: DOCTORS });
    const sent = body as { memberId: string; pct: string; effectiveFrom: string; lab: LabMode };
    const doctor = DOCTORS.find((d) => d.memberId === sent.memberId) ?? SAMER;
    const rule = commissionRule(sent.pct, sent.effectiveFrom, sent.lab);
    return json(201, { ...doctor, current: rule, history: [rule, ...doctor.history] });
  };
  return api;
}

// «عمولة الأطباء» (drawing `A06Commission`): three doctors with rules, one without.
export type CommissionDoctor = Schemas['CommissionDoctor'];
type LabMode = Schemas['CommissionRule']['lab'];
export const COMMISSION = '/billing/commission';

export function commissionRule(
  pct: string,
  effectiveFrom: string,
  lab: LabMode = 'off',
  labPct: string | null = null,
): Schemas['CommissionRule'] {
  return { pct, effectiveFrom, lab, labPct, byName: OWNER, at: `${effectiveFrom}T06:00:00.000Z` };
}

function doctor(n: number, extra: Partial<CommissionDoctor>): CommissionDoctor {
  return {
    memberId: ID(80 + n),
    name: `د. ${name(n % 2 === 0 ? 'female' : 'male')}`,
    specialty: null,
    branchNames: ['فرع الشهباء'],
    joinedAt: '2026-01-10',
    current: null,
    history: [],
    approvedThrough: null,
    earliestFrom: extra.joinedAt ?? '2026-01-10',
    collectedSinceJoin: [],
    ...extra,
  };
}

const SAMER_RULE = commissionRule('40', '2026-09-01');
export const SAMER = doctor(1, {
  specialty: 'طب عام',
  current: SAMER_RULE,
  history: [SAMER_RULE, commissionRule('35', '2026-06-01')],
});
const BASEL_RULE = commissionRule('35', '2026-11-01', 'full');
export const BASEL = doctor(3, { specialty: 'أسنان', current: BASEL_RULE, history: [BASEL_RULE] });
const HALA_RULE = commissionRule('30', '2026-10-01', 'percent', '50');
export const HALA = doctor(2, {
  specialty: 'أسنان',
  branchNames: ['فرع اعزاز'],
  current: HALA_RULE,
  history: [HALA_RULE],
});
export const YAZAN = doctor(5, {
  specialty: 'أطفال',
  branchNames: ['فرع الشهباء', 'فرع اعزاز'],
  joinedAt: '2026-11-20',
  collectedSinceJoin: [{ currency: 'USD', minor: '62000' }],
});
export const DOCTORS = [SAMER, BASEL, HALA, YAZAN];
