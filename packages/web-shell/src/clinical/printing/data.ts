// The reads of «هوية العيادة والطباعة» and «طباعتي» (slice A-08-08; the screen contract's rows of those
// names). A signature and a stamp are read by their doctor alone, held in memory while the page is
// open and dropped with it: never on the device, in a URL or in a log.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { useShell } from '../../providers.tsx';
import { clinicalKey } from '../data.ts';
import { dataUrlOf } from './picture-url.ts';

export type PrintSettings = Schemas['PrintSettings'];
export type PrintProfile = Schemas['PrintProfile'];
export type BlankSheet = Schemas['BlankSheet'];
export type ImageKind = Schemas['SigningImageKind'];

const QUIET = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false } as const;

export const printSettingsKey = (tenantId: string) =>
  [...clinicalKey(tenantId), 'print-settings'] as const;
export const printProfileKey = (tenantId: string) =>
  [...clinicalKey(tenantId), 'print-profile'] as const;

export function usePrintSettings(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: printSettingsKey(tenantId),
    queryFn: async (): Promise<PrintSettings> => {
      const { data } = await shell.api.GET('/clinic/print-settings');
      if (!data) throw new Error('GET /clinic/print-settings failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    staleTime: 0,
    // Read again at each opening; offline the read fails and says so.
    gcTime: 0,
    networkMode: 'always',
    ...QUIET,
  });
}

/** The saved logo as the papers take it; `fileId` names which, so a new one is read again. */
export function useSavedLogo(tenantId: string, fileId: string | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...printSettingsKey(tenantId), 'logo', fileId],
    queryFn: async (): Promise<string> => {
      const { data } = await shell.api.GET('/clinic/print-settings/logo', { parseAs: 'blob' });
      if (!data) throw new Error('GET /clinic/print-settings/logo failed');
      return dataUrlOf(new Blob([data], { type: 'image/png' }));
    },
    enabled: fileId !== null && tenantId !== '',
    staleTime: Number.POSITIVE_INFINITY,
    ...QUIET,
  });
}

export function usePrintProfile(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: printProfileKey(tenantId),
    queryFn: async (): Promise<PrintProfile> => {
      const { data } = await shell.api.GET('/me/print-profile');
      if (!data) throw new Error('GET /me/print-profile failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    staleTime: 0,
    gcTime: 0,
    networkMode: 'always',
    ...QUIET,
  });
}

/** One's own saved picture as it is printed. */
export function useMyImage(tenantId: string, kind: ImageKind, image: PrintProfile['signature']) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...printProfileKey(tenantId), kind, image?.fileId, image?.clean],
    queryFn: async (): Promise<string> => {
      const { data } = await shell.api.GET('/me/print-profile/images/{kind}', {
        params: { path: { kind } },
        parseAs: 'blob',
      });
      if (!data) throw new Error('GET /me/print-profile/images/:kind failed');
      return dataUrlOf(new Blob([data], { type: 'image/png' }));
    },
    enabled: image !== null && tenantId !== '',
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    ...QUIET,
  });
}

/** The letterhead around the doctor's own sample; null where it cannot be read (no branch). */
export function useMyLetterhead(tenantId: string, branchId: string | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...printProfileKey(tenantId), 'letterhead', branchId],
    queryFn: async (): Promise<BlankSheet | null> => {
      if (branchId === null) return null;
      const doctors = await shell.api.GET('/scheduling/doctors', {
        params: { query: { branchId } },
      });
      // A doctor of their own hours alone is answered only themselves.
      const doctorId = doctors.data?.doctors[0]?.memberId;
      if (doctorId === undefined) return null;
      const { data } = await shell.api.GET('/clinical/blank-sheet', {
        params: { query: { doctorId } },
      });
      return data ?? null;
    },
    enabled: tenantId !== '',
    staleTime: 60_000,
    ...QUIET,
  });
}
