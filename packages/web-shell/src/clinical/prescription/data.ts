// The prescription screen's reads and writes (slice A-08-06; the screen contract's «الوصفة» and
// «قوالبي وباقاتي» rows). A draft is read once per opening and then only when its signal says it
// changed: each read is audited. Ids only in keys and URLs; drugs, searches and reasons in bodies.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { ShellClient } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import { clinicalKey, clinicalResult } from '../data.ts';
import type { AckAnswer, DraftAnswer } from './draft-saver.ts';
import type { Seen } from './draft-types.ts';
import type { Dose, Drug, SaveRequest } from './model.ts';

export type PrescriptionPage = Schemas['PrescriptionPage'];
export type DrugStart = Schemas['DrugStart'];
export type LastPrescription = Schemas['LastPrescription'];
export type RxTemplate = Schemas['MyRxTemplate'];

type Api = ShellClient['api'];

const ONCE = {
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const rxKey = (tenantId: string, ...rest: string[]) =>
  [...clinicalKey(tenantId), 'prescription', ...rest] as const;

/** Why there is no draft to show: not there, not this member's to read, or issued meanwhile. */
export class NoDraft extends Error {
  constructor(
    readonly why: 'missing' | 'denied' | 'issued',
    /** What it was issued as. */
    readonly documentId: string | null = null,
  ) {
    super(why);
  }
}

export function usePrescription(tenantId: string, id: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: rxKey(tenantId, id),
    queryFn: async (): Promise<PrescriptionPage> => {
      const result = await clinicalResult(() =>
        shell.api.GET('/clinical/prescriptions/{id}', { params: { path: { id } } }),
      );
      if (result.kind === 'ok') return result.value;
      if (result.kind === 'refused') {
        if (result.code === 'document_issued')
          throw new NoDraft('issued', result.error.documentId ?? null);
        if (result.status === 403) throw new NoDraft('denied');
        if (result.status === 404 || result.status === 400) throw new NoDraft('missing');
      }
      throw new Error('GET /clinical/prescriptions/:id failed');
    },
    enabled: tenantId !== '',
    ...ONCE,
  });
}

/** One's favourites and latest drugs, and whether the platform's list is live. */
export function useDrugStart(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: rxKey(tenantId, 'drugs'),
    queryFn: async (): Promise<DrugStart> => {
      const { data } = await shell.api.GET('/clinical/drugs/start');
      if (!data) throw new Error('GET /clinical/drugs/start failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...ONCE,
  });
}

/** The chart's last issued prescription; null when there is none. */
export function useLastPrescription(tenantId: string, patientId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: rxKey(tenantId, 'last', patientId),
    queryFn: async (): Promise<LastPrescription | null> => {
      const { data, response } = await shell.api.GET('/clinical/patients/{id}/last-prescription', {
        params: { path: { id: patientId } },
      });
      if (response.status === 404) return null;
      if (!data) throw new Error('GET /clinical/patients/:id/last-prescription failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...ONCE,
  });
}

const templatesKey = (tenantId: string) => rxKey(tenantId, 'templates');

export function useRxTemplates(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: templatesKey(tenantId),
    queryFn: async (): Promise<Schemas['MyRxTemplates']> => {
      const { data } = await shell.api.GET('/me/prescription-templates');
      if (!data) throw new Error('GET /me/prescription-templates failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...ONCE,
  });
}

/** Puts a template just saved among those shown. */
export function useTemplateAdded(tenantId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    (template: RxTemplate) => {
      queryClient.setQueryData<Schemas['MyRxTemplates']>(templatesKey(tenantId), (old) =>
        old === undefined
          ? old
          : { ...old, items: [...old.items.filter((t) => t.id !== template.id), template] },
      );
    },
    [queryClient, tenantId],
  );
}

/** «احفظها كجرعتي المعتادة»: stars the drug with this dose. */
export function useUsualDose(tenantId: string) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  return async (drug: Drug, dose: Dose): Promise<'done' | 'limit' | 'failed'> => {
    const result = await clinicalResult(() =>
      shell.api.PUT('/me/favourite-drugs/{source}/{drugId}', {
        params: { path: { source: drug.source, drugId: drug.id } },
        body: { dose },
      }),
    );
    if (result.kind === 'refused' && result.code === 'limit_reached') return 'limit';
    if (result.kind !== 'ok') return 'failed';
    queryClient.setQueryData<DrugStart>(rxKey(tenantId, 'drugs'), (old) => {
      if (old === undefined) return old;
      const here = old.favourites.some((f) => sameDrug(f.drug, drug));
      return {
        ...old,
        favourites: here
          ? old.favourites.map((f) => (sameDrug(f.drug, drug) ? { drug, dose } : f))
          : [...old.favourites, { drug, dose }],
      };
    });
    return 'done';
  };
}

export const sameDrug = (a: Pick<Drug, 'source' | 'id'>, b: Pick<Drug, 'source' | 'id'>) =>
  a.source === b.source && a.id === b.id;

/** 429 and a session the shell renews or ends say nothing about the draft: it goes again. */
const passing = (status: number) => status === 429 || status === 401;

export const draftSender =
  (api: Api, id: string) =>
  async (body: SaveRequest): Promise<DraftAnswer> => {
    const result = await clinicalResult(() =>
      api.PUT('/clinical/prescriptions/{id}', { params: { path: { id } }, body }),
    );
    if (result.kind === 'ok') return { kind: 'saved', prescription: result.value };
    if (result.kind === 'noAnswer' || passing(result.status)) return { kind: 'none' };
    const { prescription } = result.error;
    if (result.code === 'stale' && prescription) return { kind: 'stale', prescription };
    return { kind: 'refused', closed: result.status !== 400 };
  };

export const acknowledger =
  (api: Api, id: string, lineId: string, reason: string) =>
  async (expectVersion: number, seen: Seen): Promise<AckAnswer> => {
    const result = await clinicalResult(() =>
      api.PUT('/clinical/prescriptions/{id}/lines/{lineId}/acknowledgement', {
        params: { path: { id, lineId } },
        body: { expectVersion, reason, seen },
      }),
    );
    if (result.kind === 'ok') {
      const { line, version, updatedAt } = result.value;
      return { kind: 'done', line, version, at: updatedAt };
    }
    if (result.kind === 'noAnswer') return { kind: 'failed' };
    const { prescription } = result.error;
    if (result.code === 'stale' && prescription) return { kind: 'stale', prescription };
    return { kind: result.reasons.includes('nothing_to_acknowledge') ? 'nothing' : 'failed' };
  };

/**
 * Deletes one's draft as the question showed it; one already gone is done, and one changed since
 * (`changed`) stays, to be asked about again.
 */
export async function discardDraft(
  api: Api,
  { id, updatedAt }: Pick<Schemas['PrescriptionDraft'], 'id' | 'updatedAt'>,
): Promise<'done' | 'changed' | 'failed'> {
  const read = await clinicalResult(() =>
    api.GET('/clinical/prescriptions/{id}', { params: { path: { id } } }),
  );
  if (read.kind === 'refused')
    return read.status === 404 || read.code === 'document_issued' ? 'done' : 'failed';
  if (read.kind === 'noAnswer') return 'failed';
  // Each change of a draft moves this time on, whatever the clock says.
  if (read.value.prescription.updatedAt !== updatedAt) return 'changed';
  const result = await clinicalResult(() =>
    api.DELETE('/clinical/prescriptions/{id}', {
      params: {
        path: { id },
        query: { expectVersion: read.value.prescription.version },
      },
    }),
  );
  if (result.kind === 'ok') return 'done';
  if (result.kind === 'noAnswer') return 'failed';
  if (result.status === 404) return 'done';
  return result.code === 'stale' ? 'changed' : 'failed';
}
