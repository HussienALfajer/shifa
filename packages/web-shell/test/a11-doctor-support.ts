// Fixtures of «توثيق حسابي» and «ظهوري للمرضى» (slice A-11a-03; drawings `A11Verify`, `A11Profile`,
// approved 2026-12-24): a doctor whose papers arrive in chunks and whose writes change the state as
// the server does. Synthetic names only; the papers are a few bytes with a true first line.
import type { Schemas } from '@shifa/api-client-ts';
import { AID } from './a04-support.ts';
import { type A11Role, a11Bench, listing } from './a11-page-support.ts';
import { errorAnswer, type FakeApi, json } from './support.ts';

export type Verification = Schemas['VerificationState'];
export type Profile = Schemas['DoctorPublicProfile'];
export type PaperKind = Schemas['PaperKind'];

export const VERIFY_PAGE = '/account/verification';
export const PROFILE_PAGE = '/account/public-profile';
export const HERE = AID(1);
export const DALAL = AID(860);
const KINDS: PaperKind[] = ['identity', 'degree', 'licence'];
const HOUR = 60 * 60_000;
export const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
/** A date `days` from now, as the platform's day. */
export const inDays = (days: number) =>
  new Date(Date.now() + days * 24 * HOUR).toISOString().slice(0, 10);

export const details = (
  extra: Partial<Schemas['VerificationDetails']> = {},
): Schemas['VerificationDetails'] => ({
  name: 'سامر عبد الله حداد',
  specialty: 'general',
  licenceNumber: 'AL-20418',
  licenceEndsOn: '2029-06-30',
  ...extra,
});

type Paper = Verification['papers'][number];
export const papers = (
  state: Paper['state'],
  other: Partial<Record<PaperKind, Partial<Paper>>> = {},
): Paper[] =>
  KINDS.map((kind) => ({
    kind,
    state,
    note: null,
    uploadedAt: state === 'missing' ? null : ago(20),
    ...other[kind],
  }));

export const verification = (extra: Partial<Verification> = {}): Verification => ({
  state: 'not_sent',
  submittedAt: null,
  verifiedAt: null,
  approved: null,
  pending: null,
  papers: papers('missing'),
  reason: null,
  licenceEndsIn: null,
  version: 0,
  allowed: ['upload', 'send'],
  ...extra,
});
export const verified = (extra: Partial<Verification> = {}): Verification =>
  verification({
    state: 'verified',
    submittedAt: '2026-12-18T09:00:00.000Z',
    verifiedAt: '2026-12-20T09:00:00.000Z',
    approved: details(),
    papers: papers('accepted'),
    version: 3,
    ...extra,
  });
export const NOTE = 'رقم الترخيص غير مقروء. صوّر الورقة كاملة في ضوء النهار.';
export const returnedLicence = (extra: Partial<Verification> = {}): Verification =>
  verification({
    state: 'returned',
    submittedAt: ago(20),
    pending: { state: 'returned', sentAt: ago(20), details: details() },
    papers: papers('in_review', { licence: { state: 'returned', note: NOTE } }),
    version: 2,
    ...extra,
  });
export const inReview = (extra: Partial<Verification> = {}): Verification =>
  verification({
    state: 'in_review',
    submittedAt: ago(20),
    pending: { state: 'in_review', sentAt: ago(20), details: details() },
    papers: papers('in_review'),
    version: 1,
    allowed: [],
    ...extra,
  });

export type ProfileClinic = Schemas['ProfileClinic'];
export const profileClinic = (extra: Partial<ProfileClinic> = {}): ProfileClinic => ({
  clinicId: HERE,
  name: 'مجمع النجار الطبي',
  agreed: true,
  listing: listing(),
  hiddenByClinic: { photo: false, text: false },
  page: 'https://najjar.shifa.example/dr-1',
  onlineBookings: 11,
  ...extra,
});
export const otherClinic = (extra: Partial<ProfileClinic> = {}): ProfileClinic =>
  profileClinic({
    clinicId: DALAL,
    name: 'مركز دلال لطب الأسنان',
    agreed: false,
    listing: listing({ agreed: null, clinic_published: 'never' }),
    page: null,
    onlineBookings: 0,
    ...extra,
  });
export const profile = (extra: Partial<Profile> = {}): Profile => ({
  text: 'طبيب عام. يستقبل البالغين والأطفال، ويتابع الضغط والسكري والأمراض المزمنة.',
  photo: null,
  clinics: [profileClinic(), otherClinic()],
  version: 5,
  ...extra,
});

export const CHUNK = 1024 * 1024;

export interface DoctorBench {
  api: FakeApi;
  verification: Verification;
  profile: Profile;
  /** Every request about a paper or a photo, in order. */
  sent: string[];
  /** The photo's bytes as they arrived. */
  photo: Uint8Array | null;
  /** Answers instead of the server, or null to let it answer. */
  before: (call: string) => Response | null | Promise<Response | null>;
}

type Body = Record<string, unknown>;

export function doctorBench(
  start: Partial<DoctorBench> = {},
  role: A11Role = 'doctor',
): DoctorBench {
  const { api } = a11Bench(role);
  const bench: DoctorBench = {
    api,
    verification: verified(),
    profile: profile(),
    sent: [],
    photo: null,
    before: () => null,
    ...start,
  };
  const uploads = new Map<string, { kind: PaperKind; size: number; offset: number }>();
  const mismatch = (offset: number) =>
    json(409, { error: { code: 'offset_mismatch', message: 'x', offset } });

  async function paper(request: Request, path: string): Promise<Response> {
    if (path === '/api/me/verification/papers') {
      const { kind, size } = (await request.json()) as Schemas['StartPaperRequest'];
      const uploadId = AID(700 + uploads.size);
      uploads.set(uploadId, { kind, size, offset: 0 });
      return json(200, {
        uploadId,
        size,
        chunkSize: CHUNK,
        offset: 0,
        expiresAt: '2099-01-01T00:00:00.000Z',
      });
    }
    const [id = '', action, at] = path.replace('/api/me/verification/papers/', '').split('/');
    const kept = uploads.get(id);
    if (!kept) return errorAnswer(404, 'not_found');
    if (action === 'commit') {
      if (kept.offset < kept.size) return mismatch(kept.offset);
      bench.verification = {
        ...bench.verification,
        papers: bench.verification.papers.map((p) =>
          p.kind === kept.kind
            ? { ...p, state: 'ready', note: null, uploadedAt: new Date().toISOString() }
            : p,
        ),
      };
      return json(200, bench.verification);
    }
    if (Number(at) !== kept.offset) return mismatch(kept.offset);
    kept.offset += (await request.arrayBuffer()).byteLength;
    return json(200, { offset: kept.offset });
  }

  const plain = api.fetch;
  api.fetch = async (request) => {
    const { pathname } = new URL(request.url);
    const call = `${request.method} ${pathname.replace(/^\/api/, '')}`;
    const papersRoute = pathname.startsWith('/api/me/verification/papers');
    const photoRoute = pathname === '/api/me/public-profile/photo';
    if (!papersRoute && !photoRoute) return plain(request);
    bench.sent.push(call);
    const early = await bench.before(call);
    if (early) return early;
    if (papersRoute) return paper(request, pathname);
    if (request.method === 'DELETE') bench.photo = null;
    else bench.photo = new Uint8Array(await request.arrayBuffer());
    bench.profile = {
      ...bench.profile,
      photo: bench.photo ? 'data:image/jpeg;base64,/9j/' : null,
      version: bench.profile.version + 1,
    };
    return json(200, bench.profile);
  };

  const { answers } = api;
  const name = 'سامر حداد';
  answers['/api/me'] = () =>
    json(200, {
      userId: api.session?.userId,
      name,
      phoneE164: '+963940000100',
      passwordChangedAt: null,
    });
  answers['/api/me/verification'] = () => json(200, bench.verification);
  answers['/api/me/verification/submit'] = (sent) => {
    const { commandId, expectVersion, ...said } = sent as Schemas['SubmitVerificationRequest'];
    if (!commandId || expectVersion !== bench.verification.version)
      return errorAnswer(409, 'stale');
    bench.verification = {
      ...bench.verification,
      state: bench.verification.state === 'verified' ? 'verified' : 'in_review',
      pending: { state: 'in_review', sentAt: new Date().toISOString(), details: said },
      papers: bench.verification.papers.map((p) =>
        p.state === 'accepted' ? p : { ...p, state: 'in_review', note: null },
      ),
      version: expectVersion + 1,
      allowed: [],
    };
    return json(200, bench.verification);
  };
  answers['/api/me/public-profile'] = () => json(200, bench.profile);
  const save = (change: (body: Body) => Partial<Profile>) => (sent: unknown) => {
    const body = sent as Body;
    if (body['expectVersion'] !== bench.profile.version) return errorAnswer(409, 'stale');
    bench.profile = {
      ...bench.profile,
      ...change(body),
      version: bench.profile.version + 1,
    };
    return json(200, bench.profile);
  };
  answers['/api/me/public-profile/text'] = save((body) => ({
    text: body['text'] as string | null,
  }));
  for (const { clinicId } of bench.profile.clinics)
    answers[`/api/me/public-profile/clinics/${clinicId}`] = save(({ agreed }) => ({
      clinics: bench.profile.clinics.map((c) => {
        if (c.clinicId !== clinicId) return c;
        const checks = c.listing.checks.map((k) =>
          k.key === 'agreed' ? { ...k, ok: agreed === true } : k,
        );
        const listed = checks.every((k) => k.ok);
        return {
          ...c,
          agreed: agreed === true,
          listing: { listed, since: listed ? new Date().toISOString() : null, checks },
          page: listed ? c.page : null,
        };
      }),
    }));
  return bench;
}

const HEADS = {
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  pdf: [0x25, 0x50, 0x44, 0x46, 0x2d],
};
/** A file that begins as its kind does; `other` begins as nothing known. */
export function fileOf(kind: 'png' | 'pdf' | 'other', bytes = 64): File {
  const content = new Uint8Array(bytes);
  if (kind !== 'other') content.set(HEADS[kind]);
  return new File([content], `ورقة.${kind}`);
}
