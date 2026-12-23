// The chart's attachments (slice A-07-14; the screen contract's «المعرض والعارض» rows). The list and
// every link are audited reads: the list is read once per opening and again only when a signal or
// this screen's own write says it changed; filtering by type happens here. A file and its small
// picture stay in the memory of the page (criterion 55), and a link is asked for at each opening.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import type { ShellClient } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalKey, clinicalResult } from '../data.ts';

export type Attachment = Schemas['AttachmentSummary'];
export type AttachmentList = Schemas['AttachmentList'];
export type AttachContext = Schemas['AttachContext'];
export type HideReason = Schemas['HideReason'];
type Api = ShellClient['api'];

const QUIET = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: 0,
} as const;

export const attachmentsKey = (tenantId: string, patientId: string) =>
  [...clinicalKey(tenantId), 'attachments', patientId] as const;

export function useAttachments(tenantId: string, patientId: string, includeHidden: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...attachmentsKey(tenantId, patientId), includeHidden ? 'all' : 'visible'],
    queryFn: async (): Promise<AttachmentList> => {
      const { data } = await shell.api.GET('/clinical/patients/{id}/attachments', {
        params: {
          path: { id: patientId },
          query: includeHidden ? { includeHidden: 'true' } : {},
        },
      });
      if (!data) throw new Error('GET attachments failed');
      return data;
    },
    enabled: tenantId !== '',
    // The other view stays on the screen while this one comes.
    placeholderData: (before: AttachmentList | undefined) => before,
    ...QUIET,
  });
}

/** The visits a file can go to and the day's count: read at each opening of a form. */
export function useAttachContext(tenantId: string, patientId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'attach-context', patientId],
    queryFn: async (): Promise<AttachContext> => {
      const { data } = await shell.api.GET('/clinical/patients/{id}/attach-context', {
        params: { path: { id: patientId } },
      });
      if (!data) throw new Error('GET attach-context failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...QUIET,
  });
}

/** Its small picture, held in memory; null when there is none to show. */
export function useThumbnail(tenantId: string, id: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'thumbnail', id],
    queryFn: async (): Promise<Blob | null> => {
      const { data } = await shell.api.GET('/clinical/attachments/{id}/thumbnail', {
        params: { path: { id } },
        parseAs: 'blob',
      });
      return data ?? null;
    },
    enabled: enabled && tenantId !== '',
    ...QUIET,
  });
}

export type Opened = { kind: 'file'; blob: Blob } | { kind: 'gone' } | { kind: 'failed' };

/** Follows a link once: its last part is a token for this person, good for five minutes. */
export async function readLink(
  api: Api,
  url: string,
  mime: string,
  signal: AbortSignal,
): Promise<Opened> {
  const token = url.split('/').at(-1) ?? '';
  const { data } = await api.GET('/files/content/{token}', {
    params: { path: { token } },
    parseAs: 'blob',
    signal,
  });
  // Typed by what the server found in it, never by what an answer's header says.
  return data ? { kind: 'file', blob: new Blob([data], { type: mime }) } : { kind: 'failed' };
}

export async function openAttachment(
  api: Api,
  { id, mime }: Pick<Attachment, 'id' | 'mime'>,
  signal: AbortSignal,
): Promise<Opened> {
  try {
    const { data, response } = await api.POST('/clinical/attachments/{id}/link', {
      params: { path: { id } },
      signal,
    });
    if (response.status === 404 || response.status === 403) return { kind: 'gone' };
    if (!data) return { kind: 'failed' };
    return await readLink(api, data.url, mime, signal);
  } catch {
    return { kind: 'failed' };
  }
}

const at = (id: string) => ({ params: { path: { id } } });

export function attachmentWrites(api: Api) {
  return {
    change: (
      id: string,
      body: Schemas['ChangeAttachmentRequest'],
    ): Promise<ClinicalResult<Attachment>> =>
      clinicalResult(() => api.PATCH('/clinical/attachments/{id}', { ...at(id), body })),
    hide: (id: string, reason: HideReason, note: string): Promise<ClinicalResult<Attachment>> =>
      clinicalResult(() =>
        api.POST('/clinical/attachments/{id}/hide', {
          ...at(id),
          body: note.trim() === '' ? { reason } : { reason, note: note.trim() },
        }),
      ),
    restore: (id: string): Promise<ClinicalResult<Attachment>> =>
      clinicalResult(() => api.POST('/clinical/attachments/{id}/restore', at(id))),
  };
}
