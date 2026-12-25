// Fixtures of «الصفحة العامة», «الملصق», «الحجز عبر الإنترنت» and a branch's place (slice A-11a-03;
// drawings `A11PublicPage`, `A11Poster`, `A11Online`, `A11Pin`, approved 2026-12-24): a page that its
// writes change as the server does. Typed from the generated client and parsed with the contracts by
// the tests that use them. Synthetic names and the `00` phones only.
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { AID, BRANCH } from './a04-support.ts';
import { a05dSession, STAMP } from './a05d-support.ts';
import { errorAnswer, type FakeApi, fakeApi, json } from './support.ts';

export type PublicPage = Schemas['PublicPage'];
export type PageDoctor = Schemas['PublicPageDoctor'];
export type Listing = Schemas['Listing'];
export type OnlineRule = Schemas['OnlineRule'];
export type Branch = Schemas['Branch'];

export const PUBLIC_PAGE = '/settings/public-page';
export const POSTER_PAGE = '/settings/poster';
export const ONLINE_PAGE = '/settings/online-booking';
export const JAMILIYA = AID(870);
export const BRANCHES = [
  { id: BRANCH, name: 'فرع الشهباء' },
  { id: JAMILIYA, name: 'فرع الجميلية' },
];
const SHAHBA = { id: BRANCH, name: 'فرع الشهباء' };
export const VISIT_SERVICE = AID(871);
export const FOLLOW_SERVICE = AID(872);
export const PLACE_PAGE = `/branches/${BRANCH}/place`;

type CheckKey = Listing['checks'][number]['key'];
const KEYS: CheckKey[] = ['verified', 'agreed', 'has_week', 'clinic_published', 'entitled'];
/** Everything holds but what is named, with its detail. */
export const listing = (
  missing: Partial<Record<CheckKey, Listing['checks'][number]['detail']>> = {},
): Listing => ({
  listed: Object.keys(missing).length === 0,
  since: Object.keys(missing).length === 0 ? STAMP : null,
  checks: KEYS.map((key) => ({ key, ok: !(key in missing), detail: missing[key] ?? null })),
});
export const UNPUBLISHED = { clinic_published: 'never' } as const;

export const pageDoctor = (extra: Partial<PageDoctor> = {}): PageDoctor => ({
  memberId: AID(110),
  name: 'سامر حداد',
  specialty: 'general',
  slug: 'dr-1',
  branches: [SHAHBA],
  listing: listing(),
  fee: {
    serviceId: VISIT_SERVICE,
    fell: false,
    shown: { kind: 'service', name: 'المعاينة', amount: '15000000', currency: 'SYP' },
  },
  hidden: { photo: false, text: false },
  hasPhoto: true,
  text: 'طب الأسرة منذ 2010.',
  ...extra,
});

export const publicPage = (extra: Partial<PublicPage> = {}): PublicPage => ({
  state: 'published',
  address: 'najjar',
  site: 'https://shifa.example',
  movedFrom: null,
  checks: [
    { key: 'doctor_ready', ok: true },
    { key: 'branch_address', ok: true },
    { key: 'public_phone', ok: true },
    { key: 'schedule', ok: true },
  ],
  doctors: [
    pageDoctor(),
    pageDoctor({
      memberId: AID(111),
      name: 'لينا العلي',
      specialty: 'dental',
      slug: 'dr-2',
      branches: BRANCHES,
      fee: { serviceId: null, fell: false, shown: { kind: 'at_clinic' } },
      hasPhoto: false,
      text: null,
    }),
    pageDoctor({
      memberId: AID(113),
      name: 'منى زيدان',
      specialty: null,
      slug: null,
      branches: [{ id: JAMILIYA, name: 'فرع الجميلية' }],
      listing: listing({ verified: 'in_review', agreed: null }),
      fee: { serviceId: null, fell: false, shown: { kind: 'at_clinic' } },
    }),
  ],
  services: [
    { id: VISIT_SERVICE, name: 'المعاينة', amount: '15000000', currency: 'SYP' },
    { id: FOLLOW_SERVICE, name: 'المراجعة', amount: '1500', currency: 'USD' },
  ],
  onlineBookings: 0,
  version: 4,
  ...extra,
});

/** Before the first publishing: no address, and every doctor waits for the page. */
export const draftPage = (extra: Partial<PublicPage> = {}): PublicPage => {
  const page = publicPage();
  return {
    ...page,
    state: 'never',
    address: null,
    version: 0,
    doctors: page.doctors.map((d) =>
      d.listing.listed ? { ...d, listing: listing(UNPUBLISHED) } : d,
    ),
    ...extra,
  };
};

export const onlineRule = (extra: Partial<OnlineRule> = {}): OnlineRule => ({
  scheduleId: AID(880),
  doctor: { memberId: AID(110), name: 'سامر حداد' },
  branch: SHAHBA,
  modes: ['slots'],
  on: true,
  typeIds: [AID(890), AID(891)],
  daysAhead: 30,
  noticeHours: 2,
  maxPerShift: null,
  deadlineHours: 4,
  approval: false,
  listing: listing(),
  types: [
    { id: AID(890), name: 'استشارة جديدة', minutes: 15, bring: 'أي تحاليل سابقة', version: 1 },
    { id: AID(891), name: 'مراجعة', minutes: 10, bring: null, version: 0 },
    { id: AID(892), name: 'تصوير بالأمواج', minutes: 30, bring: null, version: 0 },
  ],
  version: 2,
  ...extra,
});
export const QUEUE_RULE = onlineRule({
  scheduleId: AID(881),
  doctor: { memberId: AID(112), name: 'باسل الخطيب' },
  modes: ['queue'],
});
export const HIDDEN_RULE = onlineRule({
  scheduleId: AID(882),
  doctor: { memberId: AID(113), name: 'منى زيدان' },
  branch: { id: JAMILIYA, name: 'فرع الجميلية' },
  on: false,
  version: 0,
  listing: listing({ verified: 'not_sent', agreed: null }),
});

export const placed = (extra: Partial<Branch> = {}): Branch => ({
  id: BRANCH,
  name: 'فرع الشهباء',
  address: 'حلب، الشهباء، شارع النيل',
  phone: null,
  archivedAt: null,
  memberCount: 4,
  city: null,
  area: null,
  timeZone: 'Asia/Damascus',
  updatedAt: STAMP,
  pin: { lat: 36.2204, lng: 37.1201 },
  landmark: 'قرب صيدلية النيل',
  publicPhone: '+963210001234',
  placeCheck: { state: 'waiting', note: null },
  ...extra,
});

export type A11Role = 'owner' | 'doctor' | 'reception' | 'support';

export function a11Session(role: A11Role): SessionView {
  const base = a05dSession(role);
  const owns = role === 'owner' || role === 'support';
  return {
    ...base,
    // The owner's pages are the clinic's, whatever branch.
    branchId: owns ? null : base.branchId,
    permissions: [
      ...base.permissions,
      'booking.online.manage',
      ...(owns ? ['public.page.manage'] : []),
      ...(role === 'doctor' ? ['schedules.manage_own'] : []),
    ],
  };
}

export interface A11Bench {
  api: FakeApi;
  page: PublicPage;
  rules: OnlineRule[];
  branches: Branch[];
  /** Addresses other clinics have. */
  taken: string[];
}

type Body = Record<string, unknown>;
const STALE = () => errorAnswer(409, 'stale');

/** The routes of these pages over one state; a test changes the state or an answer. */
export function a11Bench(role: A11Role = 'owner', start: Partial<A11Bench> = {}): A11Bench {
  const api = fakeApi(a11Session(role));
  const bench: A11Bench = {
    api,
    page: publicPage(),
    rules: [onlineRule(), QUEUE_RULE, HIDDEN_RULE],
    branches: [
      placed(),
      placed({
        id: JAMILIYA,
        name: 'فرع الجميلية',
        pin: null,
        placeCheck: null,
        publicPhone: null,
      }),
    ],
    taken: [],
    ...start,
  };
  const { answers } = api;
  const save = (change: (body: Body) => Partial<PublicPage>) => (sent: unknown) => {
    const body = sent as Body;
    if (body['expectVersion'] !== bench.page.version) return STALE();
    bench.page = { ...bench.page, ...change(body), version: bench.page.version + 1 };
    return json(200, bench.page);
  };
  answers['/api/me/clinics'] = () =>
    json(200, {
      clinics: [
        {
          tenantId: api.session?.tenantId,
          name: 'مجمع النجار الطبي',
          solo: false,
          roles: [role === 'reception' ? 'receptionist' : role],
          branches: BRANCHES,
        },
      ],
      invitations: [],
    });
  answers['/api/branches'] = () => json(200, { active: bench.branches, archived: [] });
  answers['/api/public-page'] = () => json(200, bench.page);
  answers['/api/public-page/address/check'] = (body) => {
    const { address } = body as { address: string };
    const free = !bench.taken.includes(address);
    return json(200, { address, free, reason: free ? null : 'taken' });
  };
  answers['/api/public-page/publish'] = save((body) => ({
    state: 'published',
    address: (body['address'] as string | undefined) ?? bench.page.address,
    doctors: bench.page.doctors.map((d) =>
      d.listing.checks.every((c) => c.ok || c.key === 'clinic_published')
        ? { ...d, listing: listing() }
        : d,
    ),
  }));
  answers['/api/public-page/stop'] = save(() => ({ state: 'stopped' }));
  answers['/api/public-page/figures'] = () =>
    json(200, {
      since: '2026-12-12T09:00:00.000Z',
      visits: 412,
      booked: 38,
      cancelledByPatient: 4,
    });
  answers['/api/public-page/poster'] = () =>
    json(200, {
      address: bench.page.address,
      site: bench.page.site,
      clinicName: 'مجمع النجار الطبي',
      phone: '+963210001234',
      doctors: bench.page.doctors.flatMap((d) =>
        d.slug !== null && d.specialty !== null
          ? [{ slug: d.slug, name: d.name, specialty: d.specialty }]
          : [],
      ),
    });
  for (const { memberId } of bench.page.doctors) {
    const one = (change: (body: Body, d: PageDoctor) => Partial<PageDoctor>) =>
      save((body) => ({
        doctors: bench.page.doctors.map((d) =>
          d.memberId === memberId ? { ...d, ...change(body, d) } : d,
        ),
      }));
    answers[`/api/public-page/doctors/${memberId}/fee`] = one(({ serviceId }) => {
      const service = bench.page.services.find((s) => s.id === serviceId);
      return {
        fee: {
          serviceId: service?.id ?? null,
          fell: false,
          shown: service
            ? {
                kind: 'service',
                name: service.name,
                amount: service.amount,
                currency: service.currency,
              }
            : { kind: 'at_clinic' },
        },
      };
    });
    answers[`/api/public-page/doctors/${memberId}/hidden`] = one(({ photo, text }) => ({
      hidden: { photo: photo === true, text: text === true },
    }));
  }
  answers['/api/booking/online-rules'] = (_, url) =>
    json(200, {
      items: bench.rules.filter((r) => r.branch.id === url.searchParams.get('branchId')),
    });
  for (const { scheduleId } of bench.rules) {
    answers[`/api/booking/online-rules/${scheduleId}`] = (sent) => {
      const { commandId, expectVersion, ...fields } = sent as Body & Partial<OnlineRule>;
      const now = bench.rules.find((r) => r.scheduleId === scheduleId);
      if (!commandId || !now || now.version !== expectVersion) return STALE();
      const next = { ...now, ...fields, version: now.version + 1 };
      bench.rules = bench.rules.map((r) => (r === now ? next : r));
      return json(200, next);
    };
    answers[`/api/booking/online-rules/${scheduleId}/online-count`] = () =>
      json(200, { booked: 11, requests: 2 });
  }
  for (const id of new Set(bench.rules.flatMap((r) => r.types.map((t) => t.id)))) {
    answers[`/api/booking/types/${id}/bring`] = (sent) => {
      const { bring } = sent as { bring: string | null };
      const change = (t: OnlineRule['types'][number]) =>
        t.id === id ? { ...t, bring, version: t.version + 1 } : t;
      bench.rules = bench.rules.map((r) => ({ ...r, types: r.types.map(change) }));
      return json(
        200,
        bench.rules[0]?.types.find((t) => t.id === id),
      );
    };
  }
  for (const { id } of bench.branches) {
    answers[`/api/branches/${id}`] = (sent) => {
      const { expectedUpdatedAt, ...changes } = sent as Body & Partial<Branch>;
      const now = bench.branches.find((b) => b.id === id);
      if (!now || now.updatedAt !== expectedUpdatedAt) return STALE();
      const next: Branch = {
        ...now,
        ...changes,
        updatedAt: new Date(Date.parse(now.updatedAt) + 60_000).toISOString(),
        placeCheck: { state: 'waiting', note: null },
      };
      bench.branches = bench.branches.map((b) => (b === now ? next : b));
      return json(200, next);
    };
  }
  answers['/api/realtime/token'] = () => errorAnswer(503, 'unavailable');
  return bench;
}
