// The vitals dialog's read (slice A-07-12; the screen contract's «العلامات الحيوية» rows). It holds
// the chart's last sets, so each one writes an audit row: read once per opening, kept nowhere.
import { useQuery } from '@tanstack/react-query';
import { isSupport } from '../../guard.ts';
import { useShell } from '../../providers.tsx';
import type { SessionView } from '../../session.ts';
import { clinicalKey } from '../data.ts';
import type { VitalsContext } from './model.ts';

/** Who records vitals: the assistant and the doctor, never a support session. */
export const recordsVitals = (session: SessionView | undefined): boolean =>
  session !== undefined &&
  !isSupport(session) &&
  session.permissions.includes('clinical.intake.write');

export function useVitalsContext(tenantId: string, patientId: string, visitId: string | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'vitals', patientId, visitId],
    queryFn: async (): Promise<VitalsContext> => {
      const { data } = await shell.api.GET('/clinical/vitals/context', {
        params: { query: { patientId, ...(visitId === null ? {} : { visitId }) } },
      });
      if (!data) throw new Error('GET /clinical/vitals/context failed');
      return data;
    },
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
