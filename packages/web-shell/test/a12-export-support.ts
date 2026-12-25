// The clinic behind «تصدير بيانات العيادة» (slice A-12-06; drawing `A12Export`, approved 2026-12-24):
// an export in each state, the page's answer, and a fake API that serves a part in ranges. Synthetic
// names only.
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { must } from './a03-support.ts';
import { MY_CLINICS } from './a06-support.ts';
import { type Member, memberAs, reportsApi } from './a12-reporting-api.ts';
import { APPROVER, at, DOCTOR_B, ID, NOW } from './a12-reporting-support.ts';
import { errorAnswer, type FakeApi, json } from './support.ts';

export type ExportJob = Schemas['ExportJob'];
export type ExportPage = Schemas['ClinicExportPage'];

export const EXPORT_API = '/api/clinic/exports';
export const EXPORT_PAGE = '/settings/export';
export const JOB_ID = ID(600);
const OWNER = { memberId: ID(601), name: APPROVER };
export const OTHER_OWNER = { memberId: ID(602), name: DOCTOR_B };

export const part = (n: number, bytes = 200_000_000): ExportJob['parts'][number] => ({
  n,
  name: `shifa-export-2026-12-02.zip.${String(n).padStart(3, '0')}`,
  bytes,
  sha256: String(n).repeat(64),
  downloadedAt: null,
});

const STATES: Record<ExportJob['state'], Partial<ExportJob>> = {
  waiting: { place: 1, allowed: ['cancel'] },
  running: {
    step: 'files',
    done: 812,
    total: 1904,
    progressPct: 46,
    allowed: ['cancel'],
  },
  stopped: { allowed: ['restart', 'cancel'] },
  ready: {
    parts: [part(1), part(2), part(3, 148_000_000)],
    progressPct: 100,
    readyAt: at('09:52'),
    expiresAt: at('09:52', '2026-12-05'),
    allowed: ['download', 'delete'],
  },
  failed: { endedAt: at('09:40') },
  deleted: { parts: [part(1)], endedAt: at('09:40'), endedBy: OWNER },
  expired: { parts: [part(1)], endedAt: at('09:40'), expiresAt: at('09:40') },
};

export const job = (state: ExportJob['state'], extra: Partial<ExportJob> = {}): ExportJob => ({
  id: JOB_ID,
  state,
  startedBy: OWNER,
  startedAt: at('09:10'),
  withFiles: true,
  clinical: true,
  place: null,
  step: null,
  done: 0,
  total: 0,
  progressPct: 0,
  parts: [],
  readyAt: null,
  expiresAt: null,
  endedAt: null,
  endedBy: null,
  mine: true,
  allowed: [],
  ...STATES[state],
  ...extra,
});

export const exportPage = (extra: Partial<ExportPage> = {}): ExportPage => ({
  contents: { clinical: true, hasFiles: true },
  estimate: {
    withFiles: { bytes: 548_000_000, parts: 3 },
    withoutFiles: { bytes: 9_000_000, parts: 1 },
  },
  nextAllowedAt: null,
  current: null,
  log: [],
  ...extra,
});

export const notices = {
  items: [{ exportId: JOB_ID, startedBy: OTHER_OWNER, startedAt: at('09:10') }],
};

export function exporter(member: Member = 'owner'): SessionView {
  const session = memberAs(member);
  return member === 'owner'
    ? { ...session, permissions: [...session.permissions, 'clinic.export'] }
    : session;
}

/** The owner of a clinic that is suspended: no clinic in the session, one page open. */
export const suspendedOwner = (exportAllowed = true): SessionView => ({
  ...exporter(),
  tenantId: null,
  branchId: null,
  roles: [],
  permissions: [],
  suspended: true,
  exportAllowed,
});

export const suspendedClinic = () => ({
  ...must(MY_CLINICS.clinics[0], 'clinic'),
  status: 'suspended',
  selectable: false,
  exportOnly: true,
});

export function exportApi(
  page: ExportPage = exportPage(),
  session: SessionView = exporter(),
): FakeApi {
  const api = reportsApi();
  api.session = session;
  if (session.suspended)
    api.answers['/api/me/clinics'] = () =>
      json(200, { clinics: [suspendedClinic()], invitations: [] });
  api.answers[EXPORT_API] = (body) =>
    body === undefined ? json(200, page) : json(202, job('waiting'));
  api.answers[`${EXPORT_API}/notices`] = () => json(200, { items: [] });
  return api;
}

/**
 * Serves part `n` in the ranges asked for. `lose` answers the range at that place with nothing, once,
 * as a cut line does; `expireAt` ends the first link there, as after its five minutes.
 */
export function servePart(
  api: FakeApi,
  n: number,
  bytes: Uint8Array,
  { lose, expireAt }: { lose?: number; expireAt?: number } = {},
) {
  const seen = { links: 0, ranges: [] as string[] };
  let lost = false;
  api.answers[`${EXPORT_API}/${JOB_ID}/parts/${String(n)}/link`] = () => {
    seen.links += 1;
    return json(200, {
      url: `/clinic/exports/content/token-${String(seen.links)}`,
      expiresAt: new Date(Date.parse(NOW) + 300_000).toISOString(),
    });
  };
  const fetch = api.fetch;
  api.fetch = (request) => {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith(`${EXPORT_API}/content/`)) return fetch(request);
    const range = request.headers.get('range') ?? '';
    const [from = 0, to = 0] = range.slice('bytes='.length).split('-').map(Number);
    if (expireAt !== undefined && from >= expireAt && pathname.endsWith('token-1'))
      return Promise.resolve(errorAnswer(404, 'not_found'));
    if (lose !== undefined && from >= lose && !lost) {
      lost = true;
      return Promise.reject(new TypeError('network'));
    }
    seen.ranges.push(range);
    return Promise.resolve(
      new Response(bytes.slice(from, to + 1), {
        status: 206,
        headers: { 'content-type': 'application/octet-stream' },
      }),
    );
  };
  return seen;
}
