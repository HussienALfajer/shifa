// What a patient's browser may ask of the API through this site (slice A-11a-05): the holds, the proof
// of the phone and the patient's own bookings, one line per route. The two cookies of the patient go
// both ways on these routes and nowhere else: no page sees them, and no other cookie passes. A
// request that changes something comes from this very address, with a small JSON body or none.
import { env } from './env.ts';

const ID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const SLUG = '[a-z0-9-]{1,40}';
const at = (path: string) => new RegExp(`^${path}$`);

interface Route {
  path: RegExp;
  methods: readonly string[];
  /** The query keys that pass; any other is dropped. */
  query?: readonly string[];
  /** The clinic of this address is written into the query: «مواعيدي» of its own site only. */
  ownClinic?: true;
  /** Only from the platform's own address, where no other of these routes answers. */
  platform?: true;
}

const ROUTES: readonly Route[] = [
  {
    path: at(`/public/clinics/[a-z0-9-]{1,63}/doctors/${SLUG}/free-time`),
    methods: ['GET'],
    query: ['branch', 'typeId', 'from', 'days'],
  },
  { path: at('/public/privacy'), methods: ['GET'] },
  { path: at('/public/holds'), methods: ['POST'] },
  { path: at(`/public/holds/${ID}`), methods: ['GET', 'DELETE'] },
  { path: at(`/public/holds/${ID}/extend`), methods: ['POST'] },
  { path: at('/patient/sign-in'), methods: ['POST'] },
  { path: at(`/patient/sign-in/${ID}`), methods: ['GET'] },
  { path: at(`/patient/sign-in/${ID}/birth-year`), methods: ['POST'] },
  { path: at('/patient/session'), methods: ['GET', 'DELETE'] },
  { path: at('/patient/bookings'), methods: ['POST'] },
  { path: at('/patient/bookings/review'), methods: ['POST'] },
  { path: at('/patient/appointments'), methods: ['GET'], query: ['cursor'], ownClinic: true },
  { path: at(`/patient/appointments/${ID}`), methods: ['GET'] },
  { path: at(`/patient/appointments/${ID}/(?:move|cancel)`), methods: ['POST'] },
  { path: at(`/patient/appointments/${ID}/turn`), methods: ['GET'] },
  { path: at('/patient/account/restore'), methods: ['POST'] },
  { path: at('/public/account-deletion'), methods: ['POST'], platform: true },
  { path: at(`/public/account-deletion/${ID}`), methods: ['GET'], platform: true },
  {
    path: at(`/public/account-deletion/${ID}/(?:claim|identity-claim|birth-year|confirm)`),
    methods: ['POST'],
    platform: true,
  },
];

const COOKIES = ['__Host-shifa.patient', '__Host-shifa.proof'];
const MAX_BODY = 8192;
/** A booking waits for a busy calendar longer than a page does. */
const PATIENCE = 15_000;

export const isPatientRoute = (method: string, path: string): boolean =>
  ROUTES.some((r) => r.methods.includes(method) && r.path.test(path));

const own = (cookies: string | null): string =>
  (cookies ?? '')
    .split(';')
    .map((part) => part.trim())
    .filter((part) => COOKIES.includes(part.slice(0, part.indexOf('='))))
    .join('; ');

const empty = (status: number): Response => new Response(null, { status });

function queryOf(route: Route, asked: URLSearchParams, address: string | null): string {
  const out = new URLSearchParams();
  for (const key of route.query ?? []) {
    const value = asked.get(key);
    if (value !== null) out.set(key, value);
  }
  if (route.ownClinic && address !== null) out.set('address', address);
  const text = out.toString();
  return text === '' ? '' : `?${text}`;
}

/** The browser says where a changing request comes from; an old one says so by `origin` alone. */
function isForeign(headers: Headers): boolean {
  const origin = headers.get('origin');
  if (origin === null) return false;
  try {
    return new URL(origin).host !== headers.get('host');
  } catch {
    return true;
  }
}

/** The JSON of the request, undefined without one, or the status that refuses it. */
async function bodyOf(request: Request): Promise<string | number | undefined> {
  const type = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) return 413;
  const text = await request.text();
  if (text === '') return undefined;
  if (type !== 'application/json') return 415;
  return Buffer.byteLength(text) > MAX_BODY ? 413 : text;
}

export interface PatientAsk {
  path: string;
  /** The clinic this address belongs to; null at the platform's own. */
  address: string | null;
  /** The visitor's own headers that pass. */
  headers: Headers;
}

/** The answer's body, its status and the patient's cookies; the caller adds the site's headers. */
export async function askAsPatient(
  request: Request,
  { path, address, headers }: PatientAsk,
): Promise<Response> {
  const { method } = request;
  const route = ROUTES.find((r) => r.methods.includes(method) && r.path.test(path));
  if (route === undefined || (route.platform ?? false) !== (address === null)) return empty(404);
  const changes = method !== 'GET';
  if (changes && isForeign(request.headers)) return empty(403);
  const body = changes ? await bodyOf(request) : undefined;
  if (typeof body === 'number') return empty(body);
  const cookie = own(request.headers.get('cookie'));
  if (cookie !== '') headers.set('cookie', cookie);
  if (body !== undefined) headers.set('content-type', 'application/json');
  const query = queryOf(route, new URL(request.url).searchParams, address);
  const answer = await fetch(`${env().api}${path}${query}`, {
    method,
    headers,
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(PATIENCE),
    ...(body === undefined ? {} : { body }),
  });
  const none = answer.status === 204 || answer.status === 304;
  const out = new Response(none ? null : await answer.arrayBuffer(), { status: answer.status });
  for (const name of ['content-type', 'retry-after']) {
    const value = answer.headers.get(name);
    if (value !== null) out.headers.set(name, value);
  }
  out.headers.set('cache-control', 'no-store');
  for (const line of answer.headers.getSetCookie()) {
    if (COOKIES.includes(line.slice(0, line.indexOf('=')))) out.headers.append('set-cookie', line);
  }
  return out;
}
