// What the pages read (slice A-11a-03): each read once per request, the first one taken from the
// proxy, which asked it already (`handover.ts`).
import type { PrivacyText, PublicClinic, PublicDoctorPage, PublicNextList } from '@shifa/contracts';
import { headers } from 'next/headers';
import { cache } from 'react';
import { ask, clinicPath, doctorPath, type Read } from './ask.ts';
import { HANDOVER, takeOver } from './handover.ts';

async function read<T>(path: string): Promise<Read<T>> {
  const asked = await headers();
  const answer = takeOver(asked.get(HANDOVER), path) ?? ask(path, asked);
  return (await answer) as Read<T>;
}

export const readClinic = cache((address: string) => read<PublicClinic>(clinicPath(address)));

export const readDoctor = cache((address: string, slug: string, branch: string | undefined) =>
  read<PublicDoctorPage>(
    `${doctorPath(address, slug)}${branch === undefined ? '' : `?branch=${encodeURIComponent(branch)}`}`,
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
