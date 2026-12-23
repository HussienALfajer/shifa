// «بانتظار التوقيع»'s reads (slice A-07-12; the screen contract's rows of that name): one's own drafts
// with the new addenda, and the owner's counts by doctor. Neither holds a word of a note. Read at
// each opening and after what this page itself changes.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { useShell } from '../../providers.tsx';
import { useQueueSignals } from '../../realtime/index.ts';
import { clinicalKey } from '../data.ts';
import type { ClinicalText } from '../text.ts';

export type UnsignedVisits = Schemas['UnsignedVisits'];
export type UnsignedVisit = Schemas['UnsignedVisit'];
export type AddendumNotice = Schemas['AddendumNotice'];
export type UnsignedByDoctor = Schemas['UnsignedByDoctor'];

const QUIET = {
  staleTime: 0,
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export function useUnsigned(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'unsigned', 'own'],
    queryFn: async (): Promise<UnsignedVisits> => {
      const { data } = await shell.api.GET('/clinical/visits/unsigned');
      if (!data) throw new Error('GET /clinical/visits/unsigned failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...QUIET,
  });
}

/**
 * Runs `read` when a doctor's list of the branch changed, or may have while nothing was heard. The
 * session does not say one's member id, so another doctor's change reads once too.
 */
export function useUnsignedSignal(enabled: boolean, read: () => void): void {
  const run = () => {
    if (enabled) read();
  };
  useQueueSignals((signal) => {
    if (signal.kind === 'clinical.unsigned') run();
  }, run);
}

export function useUnsignedByDoctor(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'unsigned', 'by-doctor'],
    queryFn: async (): Promise<UnsignedByDoctor> => {
      const { data } = await shell.api.GET('/clinical/visits/unsigned/by-doctor');
      if (!data) throw new Error('GET /clinical/visits/unsigned/by-doctor failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...QUIET,
  });
}

/** «منذ 11 س», «منذ يوم و10 س», «منذ يومين», «منذ 20 يومًا». */
export function ageWords(text: ClinicalText, hours: number): string {
  if (hours < 1) return text('unsignedAgeNew');
  if (hours < 24) return text('unsignedAgeHours', { count: hours });
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return days === 1 && rest > 0
    ? text('unsignedAgeDay', { count: rest })
    : text('unsignedAgeDays', { count: days });
}
