// Rows and samples of the route matrix for doctors' verification, the public page, the online rules
// and the public site (spec A-11a; slice A-11a-02), kept beside route-matrix.rows.ts, which spreads
// them in. The matrix's clinic has published nothing, no doctor sent a paper and the app has no
// file storage: whoever passes the permission reaches 200, or the route's own 400, 404, 409 or 503.
import { randomUUID } from 'node:crypto';
import { schedule } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { type BookingDoctor, readDoctor } from './route-matrix.appointments.ts';
import type { Expected, Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';
import { DEVICE_ROUTES } from './route-matrix.online.ts';

const everyone = (status: Expected): MatrixRow => ({
  anonymous: status,
  owner: status,
  doctor: status,
  receptionist: status,
  assistant: status,
  accountant: status,
  platform_admin: status,
});
const nobody: MatrixRow = { ...everyone(403), anonymous: 401 };
/** `public.page.manage`: the owner. */
const owner = (status: Expected): MatrixRow => ({ ...nobody, owner: status });
/** `clinical.notes.write`: doctors, each on their own rows. */
const doctor = (status: Expected): MatrixRow => ({ ...nobody, doctor: status });
/** `booking.online.manage`: a doctor caller is not the sample's doctor. */
const rules = (status: Expected, anothers: Expected): MatrixRow => ({
  ...nobody,
  owner: status,
  receptionist: status,
  doctor: anothers,
});
/** @PlatformAdmin(): super admins only. */
const superAdmin = (status: Expected): MatrixRow => ({ ...nobody, platform_admin: status });

export const PUBLIC_ROWS: Matrix = {
  // «توثيق حسابي»
  'GET /me/verification': doctor(200),
  'POST /me/verification/papers': doctor(503),
  'PUT /me/verification/papers/:paperId/chunks/:offset': doctor(404),
  'POST /me/verification/papers/:paperId/commit': doctor(404),
  'POST /me/verification/submit': doctor(400),
  // «توثيق الأطباء»
  'GET /platform/verifications': superAdmin(200),
  'POST /platform/verifications/search': superAdmin(200),
  'GET /platform/verifications/:id': superAdmin(404),
  'GET /platform/verifications/:id/papers/:paperId': superAdmin(404),
  'POST /platform/verifications/:id/return': superAdmin(404),
  'POST /platform/verifications/:id/approve': superAdmin(404),
  'POST /platform/verifications/:id/stop': superAdmin(404),
  'POST /platform/verifications/:id/reopen': superAdmin(404),
  'GET /platform/places/:id': superAdmin(404),
  'POST /platform/places/:id/check': superAdmin(404),
  'GET /platform/clinics/:id/public-address': superAdmin(200),
  'PUT /platform/clinics/:id/public-address': superAdmin(409),
  // «الصفحة العامة»
  'GET /public-page': owner(200),
  'POST /public-page/address/check': owner(200),
  'POST /public-page/publish': owner(409),
  'POST /public-page/stop': owner(409),
  'PUT /public-page/doctors/:memberId/fee': owner(404),
  'PUT /public-page/doctors/:memberId/hidden': owner(404),
  'GET /public-page/figures': owner(200),
  'GET /public-page/poster': owner(409),
  // «ظهوري للمرضى»: 404, a clinic the caller is no doctor of; 409, a version already passed
  'GET /me/public-profile': doctor(200),
  'PUT /me/public-profile/clinics/:clinicId': doctor(404),
  'PUT /me/public-profile/text': doctor(200),
  'PUT /me/public-profile/photo': doctor(400),
  'DELETE /me/public-profile/photo': doctor(409),
  // «الحجز عبر الإنترنت»: what a patient brings is one text for every doctor of a type
  'GET /booking/online-rules': rules(200, 200),
  'PUT /booking/online-rules/:scheduleId': rules(200, 404),
  'GET /booking/online-rules/:scheduleId/online-count': rules(200, 404),
  'PUT /booking/types/:typeId/bring': rules(200, 403),
  // The public site
  'GET /public/clinics/:address': everyone(404),
  'GET /public/clinics/:address/next': everyone(404),
  'GET /public/clinics/:address/doctors/:slug': everyone(404),
  'GET /public/clinics/:address/doctors/:slug/photo/:photoId': everyone(404),
  'GET /public/clinics/:address/doctors/:slug/types': everyone(404),
  'GET /public/clinics/:address/doctors/:slug/free-time': everyone(404),
  'POST /public/clinics/:address/visits': everyone(404),
  'GET /public/privacy': everyone(200),
  'GET /public/map/tiles/:z/:x/:y': everyone(503),
};

/** Public routes under an address of the request (CREDENTIAL_ROUTES): the matrix asks for none's. */
export const PUBLIC_ADDRESS_ROUTES = [
  ...Object.keys(PUBLIC_ROWS).filter(
    (route) => route.includes('/public/clinics/') || route.includes('/public/map/'),
  ),
  ...DEVICE_ROUTES,
];

async function scheduleOf({ memberId }: BookingDoctor): Promise<string> {
  const [row] = await superuserDb(workerDatabaseName())
    .select({ id: schedule.id })
    .from(schedule)
    .where(eq(schedule.memberId, memberId));
  if (!row) throw new Error('the booking doctor has no schedule');
  return row.id;
}

const command = () => ({ commandId: randomUUID(), expectVersion: 0 });
const request = (rest = '') => `/platform/verifications/${randomUUID()}${rest}`;
const paper = (rest: string) => `/me/verification/papers/${randomUUID()}${rest}`;
const site =
  (rest = '') =>
  () => ({ url: `/public/clinics/no-such-clinic${rest}` });
const photoQuery = `commandId=${randomUUID()}&expectVersion=0`;
const FIELDS = {
  on: false,
  typeIds: [],
  daysAhead: 30,
  noticeHours: 2,
  maxPerShift: null,
  deadlineHours: 4,
  approval: false,
};

export const PUBLIC_SAMPLES: Readonly<Record<string, Sample>> = {
  'POST /me/verification/papers': () => ({
    body: { kind: 'licence', type: 'image/png', size: 10, sha256: 'a'.repeat(64) },
  }),
  'PUT /me/verification/papers/:paperId/chunks/:offset': () => ({
    url: paper('/chunks/0'),
    body: Buffer.from('chunk'),
    contentType: 'application/octet-stream',
  }),
  'POST /me/verification/papers/:paperId/commit': () => ({ url: paper('/commit') }),
  'POST /me/verification/submit': () => ({
    body: {
      ...command(),
      name: 'طبيب المصفوفة',
      specialty: 'dental',
      licenceNumber: '1234',
      licenceEndsOn: null,
    },
  }),
  'GET /platform/verifications': () => ({ url: '/platform/verifications?list=waiting' }),
  'POST /platform/verifications/search': () => ({ body: { name: 'طبيب' } }),
  'GET /platform/verifications/:id': () => ({ url: request() }),
  'GET /platform/verifications/:id/papers/:paperId': () => ({
    url: request(`/papers/${randomUUID()}`),
  }),
  'POST /platform/verifications/:id/return': () => ({
    url: request('/return'),
    body: { ...command(), papers: [{ kind: 'licence', note: 'غير واضحة' }] },
  }),
  'POST /platform/verifications/:id/approve': () => ({
    url: request('/approve'),
    body: { ...command(), specialty: 'dental' },
  }),
  'POST /platform/verifications/:id/stop': () => ({
    url: request('/stop'),
    body: { ...command(), reason: 'سبب تجريبي للمصفوفة' },
  }),
  'POST /platform/verifications/:id/reopen': () => ({
    url: request('/reopen'),
    body: { ...command(), reason: 'سبب تجريبي للمصفوفة' },
  }),
  'GET /platform/places/:id': () => ({ url: `/platform/places/${randomUUID()}` }),
  'POST /platform/places/:id/check': () => ({
    url: `/platform/places/${randomUUID()}/check`,
    body: { ...command(), ok: true },
  }),
  'GET /platform/clinics/:id/public-address': (ctx) => ({
    url: `/platform/clinics/${ctx.clinicId}/public-address`,
  }),
  'PUT /platform/clinics/:id/public-address': (ctx) => ({
    url: `/platform/clinics/${ctx.clinicId}/public-address`,
    body: { ...command(), address: 'matrix-clinic', reason: 'سبب تجريبي للمصفوفة' },
  }),
  'POST /public-page/address/check': () => ({ body: { address: 'matrix-clinic' } }),
  'POST /public-page/publish': () => ({ body: { ...command(), address: 'matrix-clinic' } }),
  'POST /public-page/stop': () => ({ body: command() }),
  'PUT /public-page/doctors/:memberId/fee': () => ({
    url: `/public-page/doctors/${randomUUID()}/fee`,
    body: { ...command(), serviceId: null },
  }),
  'PUT /public-page/doctors/:memberId/hidden': () => ({
    url: `/public-page/doctors/${randomUUID()}/hidden`,
    body: { ...command(), photo: true, text: false },
  }),
  'PUT /me/public-profile/clinics/:clinicId': (ctx) => ({
    url: `/me/public-profile/clinics/${ctx.clinicId}`,
    body: { ...command(), agreed: true },
  }),
  'PUT /me/public-profile/text': () => ({ body: { ...command(), text: 'نبذة قصيرة' } }),
  'PUT /me/public-profile/photo': () => ({
    url: `/me/public-profile/photo?${photoQuery}`,
    body: Buffer.from('not a picture'),
    contentType: 'application/octet-stream',
  }),
  'DELETE /me/public-profile/photo': () => ({
    url: `/me/public-profile/photo?commandId=${randomUUID()}&expectVersion=9`,
  }),
  'GET /booking/online-rules': async (ctx) => ({
    url: `/booking/online-rules?branchId=${(await readDoctor(ctx)).branchId}`,
  }),
  'PUT /booking/online-rules/:scheduleId': async (ctx) => ({
    url: `/booking/online-rules/${await scheduleOf(await ctx.bookingDoctor())}`,
    body: { ...command(), ...FIELDS },
  }),
  'GET /booking/online-rules/:scheduleId/online-count': async (ctx) => ({
    url: `/booking/online-rules/${await scheduleOf(await readDoctor(ctx))}/online-count`,
  }),
  'PUT /booking/types/:typeId/bring': async (ctx) => ({
    url: `/booking/types/${(await ctx.appointmentType()).id}/bring`,
    body: { ...command(), bring: 'صور الأشعة السابقة' },
  }),
  'GET /public/clinics/:address': site(),
  'GET /public/clinics/:address/next': site('/next'),
  'GET /public/clinics/:address/doctors/:slug': site('/doctors/d-1'),
  'GET /public/clinics/:address/doctors/:slug/photo/:photoId': site(
    `/doctors/d-1/photo/${randomUUID()}`,
  ),
  'GET /public/clinics/:address/doctors/:slug/types': site('/doctors/d-1/types'),
  'GET /public/clinics/:address/doctors/:slug/free-time': site(
    `/doctors/d-1/free-time?typeId=${randomUUID()}&from=2026-12-24`,
  ),
  'POST /public/clinics/:address/visits': site('/visits'),
  'GET /public/map/tiles/:z/:x/:y': () => ({ url: '/public/map/tiles/7/77/50' }),
};
