// What a page is drawn from (slice A-11a-03): the read, or the 404, or the way to the new address.
import { publicPageUrl } from '@shifa/contracts';
import { headers } from 'next/headers';
import { notFound, permanentRedirect } from 'next/navigation';
import type { Read } from './ask.ts';
import { env } from './env.ts';
import { text } from './text.ts';
import type { Clock } from './time.ts';

/** `rest` keeps the doctor in a link printed before the address changed (criterion 44). */
export async function settled<T>(read: Promise<Read<T>>, rest?: string): Promise<T> {
  const answer = await read;
  if (answer === null) notFound();
  if ('movedTo' in answer) permanentRedirect(pageUrl(answer.movedTo, rest));
  return answer.found;
}

export const pageUrl = (address: string, slug?: string): string =>
  publicPageUrl(env().site, address, slug);

export const clockOf = (zone: string): Clock => ({ text, zone, now: new Date() });

export const agent = async (): Promise<string> => (await headers()).get('user-agent') ?? '';

/** One value of the query, never a list. */
export const one = (value: string | string[] | undefined): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined;
