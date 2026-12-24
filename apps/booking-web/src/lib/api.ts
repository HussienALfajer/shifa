// The site's reads of the API (slice A-11a-03): the public routes only, without a session. An
// address that moved says where to; one nobody has is null; anything else is thrown, and the
// visitor sees that the page could not be opened (a 5xx, so a search engine keeps what it knew).
import type { PrivacyText, PublicClinic, PublicDoctorPage, PublicNextList } from '@shifa/contracts';
import { headers } from 'next/headers';
import { cache } from 'react';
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
async function visitor(): Promise<Record<string, string>> {
  const asked = await headers();
  const out: Record<string, string> = { accept: 'application/json' };
  for (const name of ['user-agent', 'x-forwarded-for']) {
    const value = asked.get(name);
    if (value !== null) out[name] = value;
  }
  return out;
}

const MOVED = /^\/public\/clinics\/([a-z0-9-]{1,63})$/;

async function read<T>(path: string): Promise<Read<T>> {
  const response = await fetch(`${env().api}${path}`, {
    headers: await visitor(),
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(PATIENCE),
  });
  if (response.status === 200) return { found: (await response.json()) as T };
  if (response.status === 404) return null;
  const to = MOVED.exec(response.headers.get('location') ?? '')?.[1];
  if (response.status === 301 && to !== undefined) return { movedTo: to };
  throw new SiteUnavailable(response.status);
}

const clinicPath = (address: string) => `/public/clinics/${encodeURIComponent(address)}`;

/** Once per request: the page and its title read the same answer. */
export const readClinic = cache((address: string) => read<PublicClinic>(clinicPath(address)));

export const readDoctor = cache((address: string, slug: string, branch: string | undefined) =>
  read<PublicDoctorPage>(
    `${clinicPath(address)}/doctors/${encodeURIComponent(slug)}${branch === undefined ? '' : `?branch=${encodeURIComponent(branch)}`}`,
  ),
);

/** The nearest times by themselves; none when they cannot be read (the doctors stand). */
export const readNext = cache(async (address: string): Promise<PublicNextList['doctors']> => {
  try {
    const answer = await read<PublicNextList>(`${clinicPath(address)}/next`);
    return answer && 'found' in answer ? answer.found.doctors : [];
  } catch {
    return [];
  }
});

export const readPrivacy = cache(() => read<PrivacyText>('/public/privacy'));
