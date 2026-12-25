// Every request first (slice A-11a-03, ADR-0010): the host names the clinic, so
// `najjar.<site>/dr-2` is drawn by `app/s/[address]/[doctor]`; `/api/public/*` goes to the API, and
// only what the site's own pages ask for (a patient's own requests: `lib/patient-api.ts`, A-11a-05);
// the headers keep other sites' scripts and frames out.
import type { PublicClinic } from '@shifa/contracts';
import { type NextRequest, NextResponse } from 'next/server';
import { ask, clinicPath, doctorPath } from './lib/ask.ts';
import { env } from './lib/env.ts';
import { HANDOVER, handOver } from './lib/handover.ts';
import { askAsPatient, isPatientRoute } from './lib/patient-api.ts';
import { placeOf } from './lib/site.ts';

export const config = {
  // Next's own files need neither a clinic nor a policy.
  matcher: ['/((?!_next/static/|icon\\.svg$|robots\\.txt$).*)'],
};

/** What a page may ask of the API: a photo and the map's tiles, and to count one visit. */
const READS =
  /^\/public\/(?:clinics\/[a-z0-9-]{1,63}\/doctors\/[a-z0-9-]{1,40}\/photo\/[0-9a-f-]{36}|map\/tiles\/\d{1,2}\/\d{1,5}\/\d{1,5})$/;
const VISIT = /^\/public\/clinics\/[a-z0-9-]{1,63}\/visits$/;

const ASKED = ['accept', 'user-agent', 'x-forwarded-for', 'sec-fetch-site'];
const ANSWERED = [
  'content-type',
  'cache-control',
  'x-content-type-options',
  'x-robots-tag',
  'retry-after',
];
const PATIENCE = 8000;

const picked = (from: Headers, names: readonly string[]): Headers => {
  const out = new Headers();
  for (const name of names) {
    const value = from.get(name);
    if (value !== null) out.set(name, value);
  }
  return out;
};

/** A patient's own request: from the clinic's address, or a deletion from the platform's own. */
async function asPatient(request: NextRequest, path: string): Promise<NextResponse> {
  const place = placeOf(request.headers.get('host'), env().site);
  if (place.kind === 'unknown') return new NextResponse(null, { status: 404 });
  const headers = picked(request.headers, ASKED);
  try {
    const address = place.kind === 'clinic' ? place.address : null;
    const answer = await askAsPatient(request, { path, address, headers });
    return new NextResponse(answer.body, answer);
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}

/**
 * A request of our own with a few of the visitor's headers and never their body. Not
 * `NextResponse.rewrite()`: that sends a GET's body on without its length, and the API reads it as
 * the next visitor's request; it also names the API's address in the answer.
 */
async function toApi(request: NextRequest, path: string): Promise<NextResponse> {
  const { method } = request;
  if (isPatientRoute(method, path)) return asPatient(request, path);
  const allowed = (method === 'GET' && READS.test(path)) || (method === 'POST' && VISIT.test(path));
  if (!allowed) return new NextResponse(null, { status: 404 });
  try {
    const answer = await fetch(`${env().api}${path}`, {
      method,
      headers: picked(request.headers, ASKED),
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(PATIENCE),
    });
    const body = answer.status === 204 ? null : await answer.arrayBuffer();
    return new NextResponse(body, {
      status: answer.status,
      headers: picked(answer.headers, ANSWERED),
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}

function policy(nonce: string): string {
  // `next dev` compiles in the browser with eval.
  const dev = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
  return [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev}`,
    "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/** No page has this address: Next answers 404 with app/not-found.tsx, its words in the document. */
const NONE = '/none';

/** A doctor's page, and the booking under it. */
const DOCTOR = /^\/([a-z0-9-]{1,40})(?:\/book)?$/;
/** The clinic's other pages: «الخصوصية» and «مواعيدي». */
const CLINICS = ['/', '/privacy', '/my'];

/** The platform's own: «الخصوصية» and «احذف حسابك في شفاء». */
const PLATFORMS = ['/privacy', '/delete-account'];

/** The read a page of this clinic begins with; undefined for an address no page has. */
function firstRead(address: string, pathname: string): string | undefined {
  if (CLINICS.includes(pathname)) return clinicPath(address);
  const slug = DOCTOR.exec(pathname)?.[1];
  return slug === undefined ? undefined : doctorPath(address, slug);
}

interface Drawn {
  to: string;
  read?: string;
}

/**
 * A doctor's printed link while the clinic's page is stopped (criterion 43): the API answers 404
 * for the doctor, and the visitor needs the clinic's phone. Drawn here, by the clinic's address of
 * today, never redirected: the link works again when the page does.
 */
async function stoppedClinic(address: string, asked: Headers): Promise<Drawn | null> {
  try {
    let home = address;
    let answer = await ask(clinicPath(home), asked);
    if (answer && 'movedTo' in answer) {
      home = answer.movedTo;
      answer = await ask(clinicPath(home), asked);
    }
    if (!answer || !('found' in answer)) return null;
    if ((answer.found as PublicClinic).state !== 'stopped') return null;
    return { to: `/s/${home}`, read: handOver(clinicPath(home), Promise.resolve(answer)) };
  } catch {
    return null;
  }
}

/** Where the page of this request is drawn, and the answer it begins with. */
async function drawnAt(request: NextRequest): Promise<Drawn> {
  const { pathname } = request.nextUrl;
  const place = placeOf(request.headers.get('host'), env().site);
  if (place.kind === 'platform' && PLATFORMS.includes(pathname)) return { to: pathname };
  const path = place.kind === 'clinic' ? firstRead(place.address, pathname) : undefined;
  if (place.kind !== 'clinic' || path === undefined) return { to: NONE };
  const answer = ask(path, request.headers);
  // A read that failed is the page's to show.
  const missing = await answer.then(
    (a) => a === null,
    () => false,
  );
  if (missing) {
    const stopped =
      path === clinicPath(place.address)
        ? null
        : await stoppedClinic(place.address, request.headers);
    return stopped ?? { to: NONE };
  }
  return {
    to: `/s/${place.address}${pathname === '/' ? '' : pathname}`,
    read: handOver(path, answer),
  };
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith('/api/')) return toApi(request, pathname.slice('/api'.length));

  const { to, read } = await drawnAt(request);
  const url = request.nextUrl.clone();
  url.pathname = to;

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = policy(nonce);
  const headers = new Headers(request.headers);
  headers.set('content-security-policy', csp);
  headers.delete('cookie');
  // Ours alone: a visitor's own header of this name goes no further.
  headers.delete(HANDOVER);
  if (read !== undefined) headers.set(HANDOVER, read);
  const response = NextResponse.rewrite(url, { request: { headers } });
  response.headers.set('content-security-policy', csp);
  response.headers.set('referrer-policy', 'no-referrer');
  response.headers.set('x-content-type-options', 'nosniff');
  response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('cache-control', 'private, no-store');
  return response;
}
