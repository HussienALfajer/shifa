// «ما يراه المريض» of a signed visit (slice A-11b-06; the screen contract's `A11bRelease` rows). The read
// is audited as the visit's is: once per opening, then only when this screen knows that something
// moved. A write answers what the patient sees of that one thing, put into what was read, here and in
// the document viewer.
import type { Schemas } from '@shifa/api-client-ts';
import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import {
  type ClinicalResult,
  clinicalKey,
  clinicalResult,
  type Visit,
} from '../../clinical/data.ts';
import { type DocumentView, documentKey } from '../../clinical/documents/data.ts';
import { useShell } from '../../providers.tsx';
import { useWrite } from '../use-write.ts';

export type VisitRelease = Schemas['VisitRelease'];
export type Release = Schemas['Release'];
export type IssuedDocument = Schemas['IssuedDocument'];
export type ReleasedAttachment = Schemas['ReleasedAttachment'];
export type ReleasedTeeth = Schemas['ReleasedTeeth'];
export type TeethCopyPreview = Schemas['TeethCopyPreview'];
export type MouthCopy = Schemas['MouthCopy'];
type ToothVersion = Schemas['ToothVersion'];
export type SummaryWords = Schemas['VisitSummaryDraft'];
export interface Paper {
  kind: 'document' | 'attachment';
  id: string;
  version: number;
}

const releasesKey = (tenantId: string) => [...clinicalKey(tenantId), 'release'] as const;
const releaseKey = (tenantId: string, visitId: string) =>
  [...releasesKey(tenantId), visitId] as const;

/** Of a signed visit, once per opening of its page: the cards and the visit's bar take the same read. */
export function useVisitRelease(tenantId: string, visit: Visit) {
  const isSigned = visit.state === 'signed';
  const { shell } = useShell();
  const read = useQuery({
    queryKey: releaseKey(tenantId, visit.id),
    queryFn: async (): Promise<VisitRelease> => {
      const { data } = await shell.api.GET('/clinical/visits/{id}/release', {
        params: { path: { id: visit.id } },
      });
      if (!data) throw new Error('GET /clinical/visits/:id/release failed');
      return data;
    },
    enabled: tenantId !== '' && isSigned,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  // An addendum or a file joined the visit: what the patient sees may need another look.
  const now = `${String(visit.version)} ${String(visit.attachments.length)}`;
  const seen = useRef(now);
  const { refetch } = read;
  const isRead = read.data !== undefined;
  useEffect(() => {
    if (seen.current === now) return;
    seen.current = now;
    // Just signed, it is read for the first time by itself.
    if (isRead) void refetch();
  }, [now, refetch, isRead]);
  return read;
}

export type ReleaseRead = ReturnType<typeof useVisitRelease>;

/** Puts one paper's new state wherever it is shown. */
function put(queryClient: QueryClient, tenantId: string, paper: Paper, release: Release): void {
  const of = <T extends { id: string; release: Release }>(rows: T[]) =>
    rows.map((row) => (row.id === paper.id ? { ...row, release } : row));
  queryClient.setQueriesData<VisitRelease>({ queryKey: releasesKey(tenantId) }, (old) =>
    old === undefined
      ? old
      : paper.kind === 'attachment'
        ? { ...old, attachments: of(old.attachments) }
        : { ...old, documents: of(old.documents), older: of(old.older) },
  );
  if (paper.kind === 'document') {
    queryClient.setQueryData<DocumentView>(documentKey(tenantId, paper.id), (old) =>
      old === undefined ? old : { ...old, release },
    );
  }
}

/** Why a press changed nothing, as every card of what the patient sees says it. */
export type ReleaseRefusal =
  | 'stale'
  | 'archived'
  | 'fileHidden'
  | 'wrongPatient'
  | 'notSigned'
  | 'unsettled'
  | 'lost'
  | 'refused';

export function refusalOf(
  result: Exclude<ClinicalResult<unknown>, { kind: 'ok' }>,
): ReleaseRefusal {
  if (result.kind === 'noAnswer') return 'lost';
  if (result.status === 404) return 'stale';
  switch (result.code) {
    case 'stale':
      return 'stale';
    case 'patient_archived':
      return 'archived';
    case 'file_hidden':
      return 'fileHidden';
    case 'already_cancelled':
      return 'wrongPatient';
    case 'not_signed':
      return 'notSigned';
    case 'teeth_unsettled':
      return 'unsettled';
    default:
      return 'refused';
  }
}

export const REFUSAL_WORD = {
  stale: 'releaseStale',
  archived: 'releaseArchived',
  fileHidden: 'releaseFileHidden',
  wrongPatient: 'releaseWrongPatient',
  notSigned: 'releaseNotSigned',
  // Said by the card of the teeth itself.
  unsettled: 'refused',
  lost: 'lost',
  refused: 'refused',
} as const satisfies Record<ReleaseRefusal, string>;

/** Shows a paper or a file to the patient, or takes it back. */
export function useSetRelease(tenantId: string) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const { busy, send } = useWrite();
  return {
    /** The id of the paper whose press is on its way. */
    busy,
    set: async (paper: Paper, shown: boolean): Promise<ReleaseRefusal | null> => {
      const { id, version } = paper;
      const params = { path: { id } };
      const result = await send(id, [shown, version], (commandId) => {
        const body = { commandId, shown, expectVersion: version };
        return paper.kind === 'document'
          ? shell.api.PUT('/clinical/documents/{id}/release', { params, body })
          : shell.api.PUT('/clinical/attachments/{id}/release', { params, body });
      });
      if (result.kind === 'ok') {
        put(queryClient, tenantId, paper, result.value);
        return null;
      }
      if (result.kind === 'refused') {
        await queryClient.invalidateQueries({ queryKey: releasesKey(tenantId) });
        if (paper.kind === 'document')
          await queryClient.invalidateQueries({ queryKey: documentKey(tenantId, id) });
      }
      return refusalOf(result);
    },
  };
}

export function useSummaryWrites(tenantId: string, visitId: string) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const { busy, send } = useWrite();
  const params = { path: { id: visitId } };
  const key = releaseKey(tenantId, visitId);
  const refused = async (result: Exclude<ClinicalResult<unknown>, { kind: 'ok' }>) => {
    if (result.kind === 'refused' && result.status !== 400)
      await queryClient.invalidateQueries({ queryKey: key });
    return refusalOf(result);
  };
  return {
    busy,
    /** The text prepared from the visit; nothing of it is kept before it is sent. */
    prepare: async (): Promise<SummaryWords | ReleaseRefusal> => {
      const result = await send('prepare', [], () =>
        shell.api.POST('/clinical/visits/{id}/release/draft', { params }),
      );
      return result.kind === 'ok' ? result.value : refused(result);
    },
    send: async (words: SummaryWords, expectVersion: number): Promise<ReleaseRefusal | null> => {
      const result = await send('send', [words, expectVersion], (commandId) =>
        shell.api.PUT('/clinical/visits/{id}/release/summary', {
          params,
          body: { commandId, ...words, expectVersion },
        }),
      );
      if (result.kind !== 'ok') return refused(result);
      queryClient.setQueryData<VisitRelease>(key, (old) =>
        old === undefined
          ? old
          : { ...old, summary: { ...words, release: result.value }, addendumAfter: null },
      );
      return null;
    },
    withdraw: async (expectVersion: number): Promise<ReleaseRefusal | null> => {
      const result = await send('withdraw', [expectVersion], (commandId) =>
        shell.api.POST('/clinical/visits/{id}/release/summary/withdraw', {
          params,
          body: { commandId, expectVersion },
        }),
      );
      if (result.kind !== 'ok') return refused(result);
      queryClient.setQueryData<VisitRelease>(key, (old) =>
        old?.summary
          ? { ...old, summary: { ...old.summary, release: result.value }, addendumAfter: null }
          : old,
      );
      return null;
    },
  };
}

/** The teeth in what the patient sees: sent again and again as one thing, over what they have. */
export function useTeethWrites(tenantId: string, visitId: string) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const { busy, send } = useWrite();
  const params = { path: { id: visitId } };
  const key = releaseKey(tenantId, visitId);
  const ended = async (result: ClinicalResult<Release>): Promise<ReleaseRefusal | null> => {
    if (result.kind !== 'ok') {
      if (result.kind === 'refused' && result.status !== 400)
        await queryClient.invalidateQueries({ queryKey: key });
      return refusalOf(result);
    }
    const release = result.value;
    queryClient.setQueryData<VisitRelease>(key, (old) =>
      old?.teeth ? { ...old, teeth: { release, changes: [] } } : old,
    );
    return null;
  };
  return {
    busy,
    send: async (versions: ToothVersion[], expectVersion: number) =>
      ended(
        await send('send', [versions, expectVersion], (commandId) =>
          shell.api.PUT('/clinical/visits/{id}/release/teeth', {
            params,
            body: { commandId, versions, expectVersion },
          }),
        ),
      ),
    withdraw: async (expectVersion: number) =>
      ended(
        await send('withdraw', [expectVersion], (commandId) =>
          shell.api.POST('/clinical/visits/{id}/release/teeth/withdraw', {
            params,
            body: { commandId, expectVersion },
          }),
        ),
      ),
  };
}

/** The copy as the patient would get it now, prepared once per opening of its preview. */
export function useTeethCopy(tenantId: string, visitId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'teeth-copy', visitId],
    queryFn: async (): Promise<TeethCopyPreview | ReleaseRefusal> => {
      const result = await clinicalResult(() =>
        shell.api.POST('/clinical/visits/{id}/release/teeth/preview', {
          params: { path: { id: visitId } },
        }),
      );
      if (result.kind === 'ok') return result.value;
      if (result.kind === 'refused' && result.status !== 429) return refusalOf(result);
      throw new Error('POST /clinical/visits/:id/release/teeth/preview failed');
    },
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
