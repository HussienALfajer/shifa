// The report screens' reads and writes (slice A-08-07; the screen contract's «التقارير» rows). A
// draft is read once per opening: each read is audited. Ids only in keys and URLs; what a report
// says goes in bodies.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import type { ShellClient } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalKey, clinicalResult, saysNothing } from '../data.ts';
import type { ReportKind, ReportPageData } from './model.ts';
import type { RefusedWhy, ReportSaverOptions, SaveAnswer } from './report-saver.ts';

type Api = ShellClient['api'];

const ONCE = {
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

const reportKey = (tenantId: string, ...rest: string[]) =>
  [...clinicalKey(tenantId), 'report', ...rest] as const;

/** Why there is no draft to show: not there or another doctor's, no permission, issued already. */
export class NoReport extends Error {
  constructor(
    readonly why: 'missing' | 'denied' | 'issued',
    readonly documentId: string | null = null,
  ) {
    super(why);
  }
}

export function useReport(tenantId: string, id: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: reportKey(tenantId, id),
    queryFn: async (): Promise<ReportPageData> => {
      const result = await clinicalResult(() =>
        shell.api.GET('/clinical/reports/{id}', { params: { path: { id } } }),
      );
      if (result.kind === 'ok') return result.value;
      if (result.kind === 'refused') {
        if (result.code === 'document_issued')
          throw new NoReport('issued', result.error.documentId ?? null);
        if (result.status === 403) throw new NoReport('denied');
        if (result.status === 404 || result.status === 400) throw new NoReport('missing');
      }
      throw new Error('GET /clinical/reports/:id failed');
    },
    enabled: enabled && tenantId !== '',
    ...ONCE,
  });
}

function whyRefused(status: number, code: string): RefusedWhy {
  if (code === 'document_issued') return 'issued';
  if (code === 'patient_archived' || code === 'patient_merged') return 'archived';
  if (status === 404) return 'missing';
  return status === 403 ? 'denied' : 'invalid';
}

export const reportSender =
  (api: Api, id: string): ReportSaverOptions['send'] =>
  async (body): Promise<SaveAnswer> => {
    const result = await clinicalResult(() =>
      api.PUT('/clinical/reports/{id}', { params: { path: { id } }, body }),
    );
    if (result.kind === 'ok') return { kind: 'done', draft: result.value };
    if (result.kind === 'noAnswer' || saysNothing(result.status)) return { kind: 'none' };
    const { status, code, error } = result;
    if (code === 'stale' && error.reportDraft) return { kind: 'stale', draft: error.reportDraft };
    return {
      kind: 'refused',
      why: whyRefused(status, code),
      documentId: error.documentId ?? null,
    };
  };

export const startReport = (
  api: Api,
  patientId: string,
  body: Schemas['AddReportRequest'],
): Promise<ClinicalResult<Schemas['ReportDraft']>> =>
  clinicalResult(() =>
    api.POST('/clinical/patients/{id}/reports', { params: { path: { id: patientId } }, body }),
  );

/** To whom the doctor last wrote papers of this kind; a help, so its failure is silent. */
export function useAddressees(tenantId: string, kind: ReportKind) {
  const { shell } = useShell();
  return useQuery({
    queryKey: reportKey(tenantId, 'addressees', kind),
    queryFn: async (): Promise<string[]> => {
      const { data } = await shell.api.GET('/me/report-addressees', {
        params: { query: { kind } },
      });
      if (!data) throw new Error('GET /me/report-addressees failed');
      return data.items;
    },
    enabled: tenantId !== '',
    ...ONCE,
  });
}

/** Shifa's suggested wording by field, once its list is live. */
export function useWording(tenantId: string, kind: ReportKind) {
  const { shell } = useShell();
  return useQuery({
    queryKey: reportKey(tenantId, 'wording', kind),
    queryFn: async (): Promise<Schemas['ReportWordings']['items']> => {
      const { data } = await shell.api.GET('/clinical/report-wording', {
        params: { query: { kind } },
      });
      if (!data) throw new Error('GET /clinical/report-wording failed');
      return data.items;
    },
    enabled: tenantId !== '',
    ...ONCE,
  });
}
