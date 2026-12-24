// Every request first (slice A-11a-03, ADR-0010): the host names the clinic, so
// `najjar.<site>/dr-2` is drawn by `app/s/[address]/[doctor]`; `/api/public/*` goes to the API, and
// only what the site's own pages ask for; the headers keep other sites' scripts and frames out.
import { type NextRequest, NextResponse } from 'next/server';
import { env } from './lib/env.ts';
import { placeOf } from './lib/site.ts';

export const config = {
  // Next's own files need neither a clinic nor a policy.
  matcher: ['/((?!_next/static/|icon\\.svg$|robots\\.txt$).*)'],
};

/** What a page may ask of the API: a photo and the map's tiles, and to count one visit. */
const READS =
  /^\/public\/(?:clinics\/[a-z0-9-]{1,63}\/doctors\/[a-z0-9-]{1,40}\/photo\/[0-9a-f-]{36}|map\/tiles\/\d{1,2}\/\d{1,5}\/\d{1,5})$/;
const VISIT = /^\/public\/clinics\/[a-z0-9-]{1,63}\/visits$/;

function toApi(request: NextRequest, path: string): NextResponse {
  const allowed =
    (request.method === 'GET' && READS.test(path)) ||
    (request.method === 'POST' && VISIT.test(path));
  if (!allowed) return new NextResponse(null, { status: 404 });
  const headers = new Headers();
  for (const name of ['accept', 'user-agent', 'x-forwarded-for', 'sec-fetch-site']) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  return NextResponse.rewrite(new URL(path, env().api), { request: { headers } });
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

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith('/api/')) return toApi(request, pathname.slice('/api'.length));

  const place = placeOf(request.headers.get('host'), env().site);
  const url = request.nextUrl.clone();
  if (place.kind === 'clinic') {
    url.pathname = `/s/${place.address}${pathname === '/' ? '' : pathname}`;
  } else if (place.kind === 'unknown' || pathname !== '/privacy') {
    // No page there: Next answers 404 with app/not-found.tsx.
    url.pathname = '/none';
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = policy(nonce);
  const headers = new Headers(request.headers);
  headers.set('content-security-policy', csp);
  headers.delete('cookie');
  const response = NextResponse.rewrite(url, { request: { headers } });
  response.headers.set('content-security-policy', csp);
  response.headers.set('referrer-policy', 'no-referrer');
  response.headers.set('x-content-type-options', 'nosniff');
  response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set('cache-control', 'private, no-store');
  return response;
}
