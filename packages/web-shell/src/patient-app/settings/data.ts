// The settings of «تطبيق المريض» (slice A-11b-06; the screen contract's `A11bAppSettings` rows): read at
// each opening, saved whole over the version they were read at. They hold no patient's data.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useShell } from '../../providers.tsx';
import { useWrite } from '../use-write.ts';
import { type Values, valuesOf } from './model.ts';

export type AppSettings = Schemas['PatientAppSettings'];
export type Saved = 'saved' | 'stale' | 'lost' | 'refused';

const settingsKey = (tenantId: string) => ['clinic', tenantId, 'patient-app-settings'] as const;

export function useAppSettings(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: settingsKey(tenantId),
    queryFn: async (): Promise<AppSettings> => {
      const { data } = await shell.api.GET('/settings/patient-app');
      if (!data) throw new Error('GET /settings/patient-app failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    staleTime: 0,
    gcTime: 0,
    retry: false,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** A colleague's newer version is read before the answer, so the page already shows it. */
export function useSaveAppSettings(tenantId: string) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const { busy, send } = useWrite();
  async function save(read: AppSettings, values: Values): Promise<Saved> {
    const body = { ...valuesOf(values), expectVersion: read.version };
    const result = await send('save', body, (commandId) =>
      shell.api.PUT('/settings/patient-app', { body: { commandId, ...body } }),
    );
    if (result.kind === 'ok') {
      queryClient.setQueryData(settingsKey(tenantId), result.value);
      return 'saved';
    }
    if (result.kind === 'noAnswer') return 'lost';
    if (result.code !== 'stale') return 'refused';
    await queryClient.refetchQueries({ queryKey: settingsKey(tenantId) });
    return 'stale';
  }
  return { busy: busy !== null, save };
}
