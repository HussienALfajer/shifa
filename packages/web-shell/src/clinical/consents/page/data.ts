// The read of the page a patient signs (slice B-02-10; the B-02 screen contract's `page*` rows). The right
// to it is the locked session itself: no id and no token anywhere. Each read is audited, so it is read once
// per opening and again only when an answer was lost.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { useShell } from '../../../providers.tsx';

export type PatientPage = Schemas['ConsentPage'];
export type PageContent = Schemas['ConsentPageContent'];

/** The session is open again: another tab took the device back. */
export class NotLocked extends Error {}

export function usePatientPage(sessionId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: ['consent-page', sessionId] as const,
    queryFn: async (): Promise<PatientPage> => {
      const { data, response } = await shell.api.GET('/consent-page');
      if (response.status === 409) throw new NotLocked();
      if (!data) throw new Error('GET /consent-page failed');
      return data;
    },
    enabled: enabled && sessionId !== '',
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    // Asked at once also when the browser says it is offline: the page says so, and offers to try again.
    networkMode: 'always',
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
