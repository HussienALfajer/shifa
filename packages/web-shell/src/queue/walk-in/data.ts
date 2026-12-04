// «مراجع بدون موعد»'s reads and write (slice A-05-14; screen contract row `A05WalkIn`): the
// branch's doctors with a shift today and where a walk-in would go now
// (`GET /queue/walk-in-options`, read again when the drawer opens and after a refusal), and
// `POST /queue/walk-ins` with a chart or a new one (one transaction). The write keeps its
// `commandId` until it is answered, so a retry after a lost answer is the same command; ids only
// in keys and URLs, names and phones in the body only.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { useShell } from '../../providers.tsx';
import { queueKey, queueResult } from '../data.ts';

export type WalkInDoctor = Schemas['QueueWalkInDoctor'];
export type WalkInResult = Schemas['AddWalkInResult'];
export type NewPatient = Schemas['CreatePatientRequest'];
export type Candidate = Schemas['DuplicateCandidate'];

export const walkInKey = (tenantId: string, branchId: string) =>
  [...queueKey(tenantId), 'walk-in-options', branchId] as const;

export function useWalkInOptions(tenantId: string, branchId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: walkInKey(tenantId, branchId),
    queryFn: async () => {
      const { data } = await shell.api.GET('/queue/walk-in-options', {
        params: { query: { branchId } },
      });
      if (!data) throw new Error('GET /queue/walk-in-options failed');
      return data.doctors;
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export interface WalkInSend {
  commandId: string;
  deviceTime: string;
  branchId: string;
  doctorMemberId: string;
  typeId: string;
  patient: { patientId: string } | { newPatient: NewPatient };
}

export function useWalkInWrites() {
  const { shell } = useShell();
  return {
    add: ({ patient, ...rest }: WalkInSend) =>
      queueResult(() => shell.api.POST('/queue/walk-ins', { body: { ...rest, ...patient } })),
    /** A-03's check while the quick registration is typed (`POST /patients/duplicates`). */
    duplicates: async (draft: {
      givenName: string;
      familyName: string;
      contactPhone: string;
    }): Promise<Candidate[]> => {
      try {
        const { data } = await shell.api.POST('/patients/duplicates', { body: draft });
        return data?.candidates ?? [];
      } catch {
        return [];
      }
    },
  };
}
