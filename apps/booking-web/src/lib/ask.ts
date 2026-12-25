// One question to the API (slice A-11a-03): the public routes only, without a session. An address
// that moved says where to; one nobody has is null; anything else is thrown, and the visitor sees
// that the page could not be opened (a 5xx, so a search engine keeps what it knew).
import { env } from './env.ts';

/** The server gives up before the visitor does. */
const PATIENCE = 8000;

export class SiteUnavailable extends Error {
  constructor(status: number) {
    super(`the API answered ${String(status)}`);
    this.name = 'SiteUnavailable';
  }
}

export type Read<T> = { found: T } | { movedTo: string } | null;

/** The visitor's address and browser go along, for the API's own limits. */
function visitor(asked: Headers): Record<string, string> {
  const out: Record<string, string> = { accept: 'application/json' };
  for (const name of ['user-agent', 'x-forwarded-for']) {
    const value = asked.get(name);
    if (value !== null) out[name] = value;
  }
  return out;
}

const MOVED = /^\/public\/clinics\/([a-z0-9-]{1,63})$/;

export async function ask(path: string, asked: Headers): Promise<Read<unknown>> {
  const url = `${env().api}${path}`;
  const response = await fetch(url, {
    headers: visitor(asked),
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(PATIENCE),
  });
  if (response.status === 200) return { found: (await response.json()) as unknown };
  // 409 `online_off`: nothing to book, as for a page that is not there.
  if (response.status === 404 || response.status === 409) return null;
  // The API names the new address beside the old one, as a relative link.
  const to = MOVED.exec(new URL(response.headers.get('location') ?? '', url).pathname)?.[1];
  if (response.status === 301 && to !== undefined) return { movedTo: to };
  throw new SiteUnavailable(response.status);
}

export const clinicPath = (address: string) => `/public/clinics/${encodeURIComponent(address)}`;

export const doctorPath = (address: string, slug: string) =>
  `${clinicPath(address)}/doctors/${encodeURIComponent(slug)}`;
