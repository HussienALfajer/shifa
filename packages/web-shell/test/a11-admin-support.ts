// Fixtures of «توثيق الأطباء» and of a clinic's public address on admin web (slice A-11a-03; drawings
// `A11VerifyQueue`, `A11VerifyOne`, `A11Address`, approved 2026-12-24): a queue, one request and one
// place that decisions change as the server does. Synthetic names; a paper is a plain picture.
import type { Schemas } from '@shifa/api-client-ts';
import { AID } from './a04-support.ts';
import { ago, details, inDays } from './a11-doctor-support.ts';
import { ACTIVE, adminApi } from './admin-support.ts';
import { errorAnswer, type FakeApi, json } from './support.ts';

export type Review = Schemas['VerificationReview'];
export type ReviewPaper = Schemas['ReviewPaper'];
export type PlaceReview = Schemas['PlaceReview'];
export type QueueItem = Schemas['VerificationItem'];
export type Address = Schemas['ClinicPublicAddress'];

export const QUEUE_PAGE = '/verification';
export const DOCTOR = AID(900);
export const TWIN = AID(901);
export const PLACE = AID(902);
export const ONE_PAGE = `/verification/${DOCTOR}`;
export const PLACE_REVIEW_PAGE = `/verification/places/${PLACE}`;
export const CLINIC_PAGE = `/clinics/${ACTIVE.id}`;
export const ADDRESS_API = `/platform/clinics/${ACTIVE.id}/public-address`;
export const ONE_API = `/platform/verifications/${DOCTOR}`;
export const PLACE_API = `/platform/places/${PLACE}`;
const NAJJAR = 'مجمع النجار الطبي';

/** A checkbox by its words. */
export function boxNamed(name: string): HTMLElement {
  const found = [...document.querySelectorAll<HTMLElement>('[role="checkbox"]')].find((box) =>
    (box.closest('label')?.textContent ?? '').includes(name),
  );
  if (!found) throw new Error(`no checkbox ${name}`);
  return found;
}

export const queueItem = (extra: Partial<QueueItem> = {}): QueueItem => ({
  id: DOCTOR,
  kind: 'first',
  name: 'منى إبراهيم زيدان',
  clinic: NAJJAR,
  city: 'حلب',
  since: ago(51),
  state: 'in_review',
  ...extra,
});
export const LISTS: Record<Schemas['VerificationListKey'], QueueItem[]> = {
  waiting: [
    queueItem(),
    queueItem({ id: TWIN, kind: 'resent', name: 'زياد مروان الحموي', since: ago(6) }),
    queueItem({ id: AID(903), kind: 'change', name: 'دلال محمد الأسعد', since: ago(4) }),
  ],
  places: [
    queueItem({
      id: PLACE,
      kind: 'place',
      name: 'فرع الشهباء',
      since: ago(22),
      state: 'waiting',
    }),
  ],
  licences: [
    queueItem({
      id: AID(904),
      kind: 'licence',
      name: 'وليد حسن المصري',
      since: `${inDays(10)}T00:00:00.000Z`,
      state: 'verified',
    }),
    queueItem({
      id: AID(905),
      kind: 'licence',
      name: 'هناء علي سلوم',
      since: `${inDays(26)}T00:00:00.000Z`,
      state: 'verified',
    }),
  ],
  all: [
    queueItem(),
    queueItem({ id: AID(904), name: 'وليد حسن المصري', state: 'verified' }),
    queueItem({ id: AID(906), name: 'رنا سمير قباني', state: 'returned' }),
    queueItem({ id: AID(907), name: 'فادي نبيل طحان', state: 'stopped' }),
  ],
};

export const sent = details({
  name: 'منى إبراهيم زيدان',
  licenceNumber: 'AL-20977',
  licenceEndsOn: '2028-06-30',
});
const KINDS = ['identity', 'degree', 'licence'] as const;
export const reviewPapers = (
  state: ReviewPaper['state'],
  other: Partial<Record<ReviewPaper['kind'], Partial<ReviewPaper>>> = {},
): ReviewPaper[] =>
  KINDS.map((kind, i) => ({
    id: AID(910 + i),
    kind,
    state,
    note: null,
    uploadedAt: ago(52),
    pages: 1,
    deleteAfter: null,
    deletedAt: null,
    ...other[kind],
  }));

export const review = (extra: Partial<Review> = {}): Review => ({
  id: DOCTOR,
  state: 'in_review',
  kind: 'first',
  sent,
  sentAt: ago(51),
  approved: null,
  verifiedAt: null,
  decided: null,
  reason: null,
  papers: reviewPapers('in_review'),
  clinics: [{ id: AID(920), name: NAJJAR }],
  openedBy: null,
  sameLicence: [],
  onlineBookings: 0,
  version: 1,
  ...extra,
});
export const verifiedReview = (extra: Partial<Review> = {}): Review =>
  review({
    state: 'verified',
    approved: sent,
    verifiedAt: ago(1),
    decided: { at: ago(1), byName: 'رامي الحلبي' },
    papers: reviewPapers('accepted', {
      identity: { deleteAfter: `${inDays(30)}T09:00:00.000Z` },
    }),
    version: 2,
    ...extra,
  });
export const stoppedReview = (extra: Partial<Review> = {}): Review =>
  verifiedReview({
    state: 'stopped',
    sent: null,
    sentAt: null,
    reason: 'أبلغتنا النقابة بإيقاف المزاولة حتى إشعار آخر.',
    version: 3,
    ...extra,
  });
/** A verified doctor who asks for another name, with a new identity. */
export const changeReview = (extra: Partial<Review> = {}): Review =>
  verifiedReview({
    kind: 'change',
    sent: { ...sent, name: 'منى إبراهيم الزيدان' },
    sentAt: ago(5),
    papers: [
      ...reviewPapers('in_review').slice(0, 1),
      ...reviewPapers('accepted')
        .slice(1)
        .map((p) => ({ ...p, uploadedAt: ago(800) })),
    ],
    ...extra,
  });
export const SAME: Review['sameLicence'][number] = {
  id: TWIN,
  name: 'منى الزيدان',
  clinic: 'مركز العصري الطبي',
  since: '2026-11-02T08:00:00.000Z',
};

export const placeReview = (extra: Partial<PlaceReview> = {}): PlaceReview => ({
  id: PLACE,
  state: 'waiting',
  clinic: NAJJAR,
  branch: 'فرع الشهباء',
  city: 'حلب',
  before: { address: 'حلب، الشهباء، شارع النيل', landmark: null, pin: { lat: 36.2, lng: 37.1 } },
  after: {
    address: 'حلب، الشهباء، شارع النيل، بناء الياسمين، الطابق 2',
    landmark: 'قرب صيدلية النيل',
    pin: { lat: 36.21, lng: 37.13 },
  },
  changedAt: ago(22),
  changedBy: 'هالة النجار',
  note: null,
  decided: null,
  version: 4,
  ...extra,
});

export const publicAddress = (extra: Partial<Address> = {}): Address => ({
  address: 'najjar',
  site: 'https://shifa.example',
  redirectsUntil: null,
  version: 3,
  ...extra,
});

/** An empty page with four lines, wider than high; the server's is a JPEG. */
const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#fff"/><path d="M60 80h480M60 160h400M60 240h480M60 320h300" stroke="#ccc" stroke-width="10"/></svg>`;

export interface AdminBench {
  api: FakeApi;
  review: Review;
  place: PlaceReview;
  address: Address;
  /** Papers opened, with their page: `licence?page=1`. */
  opened: string[];
  /** Answers instead of the server, or null to let it answer. */
  before: (path: string, body: unknown) => Response | null | Promise<Response | null>;
}

type Body = Record<string, unknown>;

export function adminBench(start: Partial<AdminBench> = {}): AdminBench {
  const api = adminApi([ACTIVE]);
  const bench: AdminBench = {
    api,
    review: review(),
    place: placeReview(),
    address: publicAddress(),
    opened: [],
    before: () => null,
    ...start,
  };
  const at = (path: string, answer: (body: Body | undefined, url: URL) => Response) => {
    api.answers[`/api${path}`] = async (body, url) =>
      (await bench.before(path, body)) ?? answer(body as Body | undefined, url);
  };
  const queue = (items: QueueItem[]) => ({
    counts: { waiting: 3, places: 1, licences: 2, all: 4 },
    items,
    next: null,
  });
  at('/platform/verifications', (_, url) =>
    json(
      200,
      queue(LISTS[(url.searchParams.get('list') ?? 'waiting') as Schemas['VerificationListKey']]),
    ),
  );
  at('/platform/verifications/search', (body) =>
    json(200, queue(LISTS.all.filter((i) => i.name.includes(String(body?.['name']))))),
  );
  at(ONE_API, () => json(200, bench.review));
  for (const paper of bench.review.papers)
    at(`${ONE_API}/papers/${paper.id}`, (_, url) => {
      bench.opened.push(`${paper.kind}${url.search}`);
      return new Response(PICTURE, { status: 200, headers: { 'content-type': 'image/svg+xml' } });
    });
  const decided = { at: new Date().toISOString(), byName: 'رامي الحلبي' };
  const decide = (action: string, change: (body: Body) => Partial<Review>) => {
    at(`${ONE_API}/${action}`, (body = {}) => {
      if (body['expectVersion'] !== bench.review.version) return errorAnswer(409, 'stale');
      bench.review = {
        ...bench.review,
        decided,
        ...change(body),
        version: bench.review.version + 1,
      };
      return json(200, bench.review);
    });
  };
  decide('return', ({ papers }) => ({
    state: bench.review.state === 'verified' ? 'verified' : 'returned',
    papers: bench.review.papers.map((p) => {
      const back = (papers as Schemas['ReturnedPaper'][]).find((r) => r.kind === p.kind);
      return back ? { ...p, state: 'returned', note: back.note } : p;
    }),
  }));
  decide('approve', ({ specialty }) => ({
    state: 'verified',
    approved: bench.review.sent && {
      ...bench.review.sent,
      specialty: specialty as Schemas['MedicalSpecialty'],
    },
    papers: reviewPapers('accepted'),
  }));
  decide('stop', ({ reason }) => ({
    state: 'stopped',
    sent: null,
    sentAt: null,
    reason: String(reason),
  }));
  decide('reopen', () => ({ state: 'not_sent', reason: null }));

  at(PLACE_API, () => json(200, bench.place));
  at(`${PLACE_API}/check`, (body = {}) => {
    bench.place = {
      ...bench.place,
      state: body['ok'] === true ? 'checked' : 'returned',
      note: (body['note'] as string | undefined) ?? null,
      version: bench.place.version + 1,
    };
    return json(200, bench.place);
  });
  at(ADDRESS_API, (body) => {
    if (body === undefined) return json(200, bench.address);
    const until = new Date();
    until.setMonth(until.getMonth() + 12);
    bench.address = {
      ...bench.address,
      address: String(body['address']),
      redirectsUntil: until.toISOString(),
      version: bench.address.version + 1,
    };
    return json(200, bench.address);
  });
  return bench;
}
