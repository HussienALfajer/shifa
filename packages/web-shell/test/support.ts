// A fake API for the shell tests: answers GET /auth/session from a mutable state and records
// every request, typed from the contracts so a contract change breaks the fixture.
import type {
  ConsentTexts,
  Home,
  PatientConsents,
  PatientPlans,
  SessionView,
  VisitRelease,
} from '@shifa/contracts';

export interface FakeApi {
  fetch: (input: Request) => Promise<Response>;
  /** The session the next GET /auth/session returns; null → 401 with `signedOutCode`. */
  session: SessionView | null;
  signedOutCode: string;
  /** Method and path of every request, in order. */
  calls: string[];
  /** Path and query string of every request, in order (ids and dates only, A-04). */
  requested: string[];
  /** The path of every request marked as the page's own, not the person's (A-13-03). */
  background: string[];
  /** Makes every request after this one answer 401 with this code. */
  endSession(code: string, reason?: string): void;
  /**
   * Answers by path (`/api/auth/sign-in`), given the parsed JSON body and the URL (its query);
   * checked first.
   */
  answers: Record<string, (body: unknown, url: URL) => Response | Promise<Response>>;
  /** The JSON body of every request that had one, by path, in order. */
  bodies: Record<string, unknown[]>;
}

export const SESSION: SessionView = {
  userId: '0b6f4c1e-4a43-4f0e-9f61-3c3b1f6f0a01',
  sessionId: '0b6f4c1e-4a43-4f0e-9f61-3c3b1f6f0a02',
  platformAdmin: false,
  mfa: 'verified',
  mfaRequired: false,
  tenantId: '0b6f4c1e-4a43-4f0e-9f61-3c3b1f6f0a03',
  branchId: null,
  roles: [],
  permissions: [],
  idleMinutes: 15,
  idleExpiresAt: '2026-11-24T10:15:00.000Z',
  absoluteExpiresAt: '2026-11-24T22:00:00.000Z',
  support: null,
};

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** One key per member and clinic, as the server derives it; synthetic. */
export function deviceKeyOf(session: SessionView | null): Response {
  if (!session?.tenantId) return json(403, { error: { code: 'forbidden', message: 'Forbidden' } });
  const { tenantId, userId } = session;
  const seed = `${userId}${tenantId}`.replaceAll('-', '');
  const bytes = Array.from({ length: 32 }, (_, i) => seed.charCodeAt((i * 7) % seed.length));
  return json(200, { tenantId, userId, key: btoa(String.fromCharCode(...bytes)) });
}

/** The home page of a member for whom nothing is shown and nothing waits. */
export const QUIET_HOME: Home = {
  branchId: null,
  day: '2026-12-03',
  timeZone: 'Asia/Damascus',
  generatedAt: '2026-12-03T07:49:00.000Z',
  main: 'queue',
  second: null,
  mine: null,
  queue: null,
  billing: null,
  planAnswers: null,
  received: false,
  waiting: [],
  branches: [],
  setup: null,
  failed: [],
};

const error = (code: string, reason?: string) =>
  json(401, { error: { code, message: 'Unauthorized', ...(reason ? { reason } : {}) } });

/** An error envelope with any status and extra fields (`until`, `reason`). */
export const errorAnswer = (status: number, code: string, extra: Record<string, unknown> = {}) =>
  json(status, { error: { code, message: 'Error', ...extra } });

export function fakeApi(session: SessionView | null = null): FakeApi {
  let ended: string | null = null;
  let endedReason: string | undefined;
  const api: FakeApi = {
    session,
    signedOutCode: 'unauthorized',
    calls: [],
    requested: [],
    background: [],
    answers: {},
    bodies: {},
    endSession: (code, reason) => {
      ended = code;
      endedReason = reason;
      api.session = null;
      api.signedOutCode = code;
    },
    fetch: async (request) => {
      const path = new URL(request.url).pathname;
      api.calls.push(`${request.method} ${path}`);
      const url = new URL(request.url);
      api.requested.push(`${url.pathname}${url.search}`);
      if (request.headers.get('x-shifa-background') === '1') api.background.push(url.pathname);
      const text = request.method === 'GET' ? '' : await request.clone().text();
      const body: unknown = text ? JSON.parse(text) : undefined;
      if (body !== undefined) (api.bodies[path] ??= []).push(body);
      const answer = api.answers[path];
      if (answer) return answer(body, new URL(request.url));
      if (path === '/api/auth/sign-out') {
        api.session = null;
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (ended !== null) return Promise.resolve(error(ended, endedReason));
      if (path === '/api/auth/session') {
        return Promise.resolve(
          api.session ? json(200, api.session) : error(api.signedOutCode, endedReason),
        );
      }
      // Every change of clinic or branch ends on the home page.
      if (path === '/api/home') return Promise.resolve(json(200, QUIET_HOME));
      // The member's own key of what the device keeps (A-07-16); a page asks once per session.
      if (path === '/api/me/device-key') return Promise.resolve(deviceKeyOf(api.session));
      // Every chart asks who follows it from the app (A-11b-06): nobody, for a member without the key.
      if (path.endsWith('/app-links')) {
        return Promise.resolve(json(200, { linked: false, count: null, card: null }));
      }
      // The teeth of a patient ask which plan each is in (B-02-03): none.
      if (/^\/api\/clinical\/patients\/[^/]+\/plans$/.test(path)) {
        const none = { plans: [], treatments: [], free: [], held: [], mayWrite: false };
        return Promise.resolve(json(200, none satisfies PatientPlans));
      }
      // Beside the plans stand the consents, and in a visit the clinic's texts for them (B-02-10): none.
      if (/^\/api\/clinical\/patients\/[^/]+\/consents$/.test(path)) {
        const none = { needs: [], consents: [], kinds: [], mayStart: false, mayWriteTexts: false };
        return Promise.resolve(json(200, none satisfies PatientConsents));
      }
      if (path === '/api/clinical/consent-texts') {
        return Promise.resolve(json(200, { kinds: [], mayWrite: false } satisfies ConsentTexts));
      }
      // A signed visit asks what its patient sees of it (A-11b-06): nothing yet.
      if (/^\/api\/clinical\/visits\/[^/]+\/release$/.test(path)) {
        const none = { summary: null, documents: [], attachments: [], older: [] };
        return Promise.resolve(
          json(200, {
            ...none,
            account: 'none',
            addendumAfter: null,
            teeth: null,
          } satisfies VisitRelease),
        );
      }
      return Promise.resolve(json(200, { clinics: [] }));
    },
  };
  return api;
}
