// The reads and writes of «قوالبي وباقاتي» and of a bundle on a visit (slice A-08-07; the screen
// contract's «قوالبي وباقاتي» and «تطبيق باقة» rows). Names no patient; a preview is an audited read of
// the visit, so it is asked for once per opening of the dialog and again only when it went stale.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import type { ShellClient } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalKey, clinicalResult } from '../data.ts';
import {
  type Editing,
  type PlanBundle,
  partsInput,
  type RxTemplate,
  type TemplateDraft,
  templateLines,
} from './model.ts';

export type BundlePreview = Schemas['BundlePreview'];
export type VisitPlan = Schemas['VisitPlan'];
export type PlanBundles = Schemas['PlanBundles'];
export type PlatformTemplates = Schemas['PlatformRxTemplates'];
type Api = ShellClient['api'];

const FRESH = {
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

/** One's own bundles, or those the clinic's other doctors share. */
export function usePlanBundles(tenantId: string, scope: 'mine' | 'shared', enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'bundles', scope],
    queryFn: async (): Promise<PlanBundles> => {
      const { data } = await shell.api.GET('/clinical/bundles', { params: { query: { scope } } });
      if (!data) throw new Error('GET /clinical/bundles failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...FRESH,
  });
}

export function usePlatformTemplates(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'platform-rx-templates'],
    queryFn: async (): Promise<PlatformTemplates> => {
      const { data } = await shell.api.GET('/clinical/rx-templates');
      if (!data) throw new Error('GET /clinical/rx-templates failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...FRESH,
  });
}

/** What is kept over; null: a new one. */
export interface Base {
  id: string;
  version: number;
}
export const baseOf = (editing: Editing): Base | null =>
  editing.from === 'own' ? { id: editing.item.id, version: editing.item.version } : null;

/** Keeps a template or a bundle: a new one by its command, one's own over the version read. */
export function keep(
  api: Api,
  kind: Editing['kind'],
  draft: TemplateDraft,
  { base, commandId }: { base: Base | null; commandId: string },
): Promise<ClinicalResult<RxTemplate | PlanBundle>> {
  const name = draft.name.trim();
  if (kind === 'template') {
    const lines = templateLines(draft.lines);
    if (base === null)
      return clinicalResult(() =>
        api.POST('/me/prescription-templates', { body: { commandId, name, lines } }),
      );
    return clinicalResult(() =>
      api.PUT('/me/prescription-templates/{id}', {
        params: { path: { id: base.id } },
        body: { expectVersion: base.version, name, lines },
      }),
    );
  }
  const { shared } = draft;
  const parts = partsInput(draft);
  if (base === null)
    return clinicalResult(() =>
      api.POST('/clinical/bundles', { body: { commandId, name, shared, parts } }),
    );
  return clinicalResult(() =>
    api.PUT('/clinical/bundles/{id}', {
      params: { path: { id: base.id } },
      body: { expectVersion: base.version, name, shared, parts },
    }),
  );
}

/** The version the server holds now; null when it is gone, undefined when it did not answer. */
export async function versionNow(
  api: Api,
  kind: Editing['kind'],
  id: string,
): Promise<Base | null | undefined> {
  const result: ClinicalResult<{ items: Base[] }> = await (kind === 'template'
    ? clinicalResult(() => api.GET('/me/prescription-templates'))
    : clinicalResult(() => api.GET('/clinical/bundles', { params: { query: { scope: 'mine' } } })));
  if (result.kind !== 'ok') return undefined;
  const found = result.value.items.find((i) => i.id === id);
  return found === undefined ? null : { id, version: found.version };
}

export function remove(
  api: Api,
  kind: Editing['kind'],
  { id, version: expectVersion }: Base,
): Promise<ClinicalResult<unknown>> {
  const params = { path: { id }, query: { expectVersion } };
  return kind === 'template'
    ? clinicalResult(() => api.DELETE('/me/prescription-templates/{id}', { params }))
    : clinicalResult(() => api.DELETE('/clinical/bundles/{id}', { params }));
}
