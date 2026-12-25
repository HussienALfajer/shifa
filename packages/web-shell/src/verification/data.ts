// The reads and writes of a doctor's own verification and appearance (slice A-11a-03; the screen
// contract's rows of `A11Verify` and `A11Profile`). They are the person's, the same in every clinic,
// so their keys start with the person. Every write carries a `commandId`.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { type ClinicalResult, clinicalResult } from '../clinical/data.ts';
import { useShell } from '../providers.tsx';
import { FRESH, type Refused, refusedOf, useCommandId } from '../public-page/data.ts';
import type { SessionView } from '../session.ts';

export type Verification = Schemas['VerificationState'];
export type Details = Schemas['VerificationDetails'];
export type PaperKind = Schemas['PaperKind'];
export type Profile = Schemas['DoctorPublicProfile'];
export type ProfileClinic = Schemas['ProfileClinic'];

export const verificationKey = (userId: string) => ['me', userId, 'verification'] as const;
export const publicProfileKey = (userId: string) => ['me', userId, 'public-profile'] as const;

export const isDoctor = (session: SessionView | undefined): boolean =>
  session?.support === null && session.roles.some((r) => r.role === 'doctor');

export function useVerification(enabled = true) {
  const { shell } = useShell();
  const userId = useSignedIn()?.userId ?? '';
  return useQuery({
    queryKey: verificationKey(userId),
    queryFn: async (): Promise<Verification> => {
      const { data } = await shell.api.GET('/me/verification');
      if (!data) throw new Error('GET /me/verification failed');
      return data;
    },
    enabled: enabled && userId !== '',
    ...FRESH,
  });
}

export function usePublicProfile(enabled = true) {
  const { shell } = useShell();
  const userId = useSignedIn()?.userId ?? '';
  return useQuery({
    queryKey: publicProfileKey(userId),
    queryFn: async (): Promise<Profile> => {
      const { data } = await shell.api.GET('/me/public-profile');
      if (!data) throw new Error('GET /me/public-profile failed');
      return data;
    },
    enabled: enabled && userId !== '',
    ...FRESH,
  });
}

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

/** A write that answers what `key` holds; anything refused is read again. */
export function useOwnWrite<T>(key: readonly unknown[]) {
  const queryClient = useQueryClient();
  const command = useCommandId();
  const [busy, setBusy] = useState<string | null>(null);
  const [refused, setRefused] = useState<Refused | null>(null);

  async function send(
    name: string,
    what: unknown,
    ask: (commandId: string) => Promise<Answer<T>>,
  ): Promise<ClinicalResult<T>> {
    setBusy(name);
    setRefused(null);
    const id = command.of([name, what]);
    const result = await clinicalResult(() => ask(id));
    if (result.kind !== 'noAnswer') command.settled();
    if (result.kind === 'ok') queryClient.setQueryData(key, result.value);
    else {
      setRefused(refusedOf(result));
      if (result.kind === 'refused') {
        await queryClient.invalidateQueries({ queryKey: key, exact: true });
      }
    }
    setBusy(null);
    return result;
  }
  return {
    busy,
    refused,
    clear: () => {
      setRefused(null);
    },
    send,
  };
}
