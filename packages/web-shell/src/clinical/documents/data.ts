// An issued document as the viewer reads it (slice A-08-06; the screen contract's «المستندات» row).
// Each read is audited, so one is read once per opening, and what this screen itself changes (a
// print, a cancelling) is put into what was read instead of reading it again.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useShell } from '../../providers.tsx';
import { clinicalKey, clinicalResult } from '../data.ts';
import type { DocumentHead } from './text.ts';
import { printedOnce } from './use-print.ts';

export type DocumentView = Schemas['DocumentView'];
export type CancelRequest = Schemas['CancelDocumentRequest'];

/** 403 or 404: not there, or not this member's to read. */
export class DocumentMissing extends Error {}

export const documentKey = (tenantId: string, id: string) =>
  [...clinicalKey(tenantId), 'document', id] as const;

export function useDocument(tenantId: string, id: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: documentKey(tenantId, id),
    queryFn: async (): Promise<DocumentView> => {
      const result = await clinicalResult(() =>
        shell.api.GET('/clinical/documents/{id}', { params: { path: { id } } }),
      );
      if (result.kind === 'ok') return result.value;
      if (result.kind === 'refused' && [400, 403, 404].includes(result.status))
        throw new DocumentMissing();
      throw new Error('GET /clinical/documents/:id failed');
    },
    enabled: tenantId !== '',
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** What this screen did to a document it shows. */
export function useDocumentChanges(tenantId: string, id: string) {
  const queryClient = useQueryClient();
  const change = useCallback(
    (next: (view: DocumentView) => DocumentView) => {
      queryClient.setQueryData<DocumentView>(documentKey(tenantId, id), (old) =>
        old === undefined ? old : next(old),
      );
    },
    [queryClient, tenantId, id],
  );
  return {
    printed: (at: string) => {
      change((view) => ({
        ...view,
        document: printedOnce(view.document, at),
        prints: [{ at, byName: null, copy: view.document.printed !== null }, ...view.prints],
      }));
    },
    /** The paper carries «ملغاة» from now on. */
    cancelled: (document: DocumentHead) => {
      // The cancelling may have taken it from the patient: what they see is read again.
      void queryClient.invalidateQueries({ queryKey: [...clinicalKey(tenantId), 'release'] });
      change((view) => ({
        ...view,
        document,
        page: {
          ...view.page,
          mark: {
            kind: 'cancelled',
            printedAt: null,
            cancelledAt: document.cancelled?.at ?? null,
            withdrawnOn: null,
          },
        },
      }));
    },
  };
}
