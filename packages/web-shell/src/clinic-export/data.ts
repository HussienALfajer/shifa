// The full export's reads and writes (slice A-12-06; screen contract A-12, «تصدير بيانات العيادة»;
// spec A-12 criteria 31–42, 59, 60). The page is one read: what there is, the export of now and the
// list. While one is being made that export alone is read again, every five seconds, then every
// thirty, then no more: a page left open must not go on for hours. The key names the person and their clinic; a
// suspended clinic's session names no clinic, so the session stands in its place.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { QUIET } from '../billing/data.ts';
import { refusalOf } from '../billing/errors.ts';
import type { ShellClient } from '../client.ts';
import { isExportOnly, isSupport } from '../guard.ts';
import { useShell } from '../providers.tsx';
import type { SessionView } from '../session.ts';

export type ExportJob = Schemas['ExportJob'];
export type ExportPage = Schemas['ClinicExportPage'];
export type ExportPart = Schemas['ClinicExportPart'];
export type ExportNotice = Schemas['ClinicExportNotice'];
type Api = ShellClient['api'];

const clinicOf = ({ tenantId, sessionId }: SessionView) => tenantId ?? `suspended:${sessionId}`;
export const exportKey = (session: SessionView) =>
  ['clinic', clinicOf(session), 'export', session.userId] as const;
const noticesKey = (session: SessionView) =>
  ['clinic', clinicOf(session), 'export-notices', session.userId] as const;

/** Whoever may open the page: an owner, and never a support session. */
export const mayExport = (session: SessionView | undefined): boolean =>
  isExportOnly(session) ||
  (session?.permissions.includes('clinic.export') === true && !isSupport(session));

/** Read again every five seconds for two minutes, then every thirty for ten. */
const LOOKS = { soon: { every: 5_000, times: 24 }, later: { every: 30_000, times: 20 } } as const;
export const waitBefore = (look: number): number | null => {
  if (look < LOOKS.soon.times) return LOOKS.soon.every;
  return look < LOOKS.soon.times + LOOKS.later.times ? LOOKS.later.every : null;
};

export class Denied extends Error {}

/** The export while it waits or runs; null once it does neither, or when no answer came. */
async function stillMoving(api: Api, id: string, signal: AbortSignal): Promise<ExportJob | null> {
  try {
    const { data } = await api.GET('/clinic/exports/{id}', { params: { path: { id } }, signal });
    return data?.state === 'waiting' || data?.state === 'running' ? data : null;
  } catch {
    return null;
  }
}

export function useExportPage(session: SessionView, enabled: boolean) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const key = exportKey(session);
  const page = useQuery({
    queryKey: key,
    queryFn: async ({ signal }): Promise<ExportPage> => {
      const { data, response } = await shell.api.GET('/clinic/exports', { signal });
      if (data) return data;
      if (response.status === 403) throw new Denied('GET /clinic/exports refused');
      throw new Error(`GET /clinic/exports answered ${String(response.status)}`);
    },
    enabled,
    staleTime: 0,
    // A person may own two suspended clinics, and one session goes from one to the other: nothing
    // of the first may wait for the second.
    gcTime: 0,
    ...QUIET,
  });
  const { data, dataUpdatedAt, errorUpdatedAt, refetch } = page;
  const moving = data?.current?.state === 'waiting' || data?.current?.state === 'running';
  const id = moving ? (data.current?.id ?? '') : '';
  const looked = useRef({ id: '', times: 0 });
  useEffect(() => {
    if (!enabled || id === '') return undefined;
    if (looked.current.id !== id) looked.current = { id, times: 0 };
    const wait = waitBefore(looked.current.times);
    if (wait === null) return undefined;
    const left = new AbortController();
    const again = async () => {
      looked.current.times += 1;
      const job = await stillMoving(shell.api, id, left.signal);
      if (left.signal.aborted) return;
      // The page counts the clinic's whole record: only an export that ended is worth that again.
      if (job === null) await refetch();
      else
        queryClient.setQueryData<ExportPage>(key, (page) =>
          page?.current?.id === id ? { ...page, current: job } : page,
        );
    };
    const timer = setTimeout(() => void again(), wait);
    return () => {
      clearTimeout(timer);
      left.abort();
    };
    // Each answer, and each failure to answer, sets the next look.
  }, [enabled, id, dataUpdatedAt, errorUpdatedAt, refetch, queryClient, shell.api]);
  return {
    ...page,
    /** The person asked: the looks begin again. */
    look: async () => {
      looked.current.times = 0;
      await refetch();
    },
  };
}

/** Puts what a write answered in the page, then reads the whole page again. */
export function useSettleExport(session: SessionView) {
  const queryClient = useQueryClient();
  const key = exportKey(session);
  return async (job?: ExportJob) => {
    if (job)
      queryClient.setQueryData<ExportPage>(key, (page) =>
        page && ['waiting', 'running', 'stopped', 'ready'].includes(job.state)
          ? { ...page, current: job }
          : page,
      );
    await queryClient.invalidateQueries({ queryKey: key });
  };
}

export interface StartAsk {
  commandId: string;
  withFiles: boolean;
  archivePassword: string;
  password: string;
  code: string;
}

export type StartProblem =
  | { kind: 'password' | 'code'; attemptsLeft: number | null }
  | { kind: 'lock'; code: string; until: number; response: Response }
  | {
      kind:
        | 'running'
        | 'today'
        | 'mfa'
        | 'busy'
        | 'storage'
        | 'offline'
        | 'archive'
        | 'easy'
        | 'refused';
    };

/** The server refused the archive's password from its list of common ones. */
const EASY = 'archive_password_easy';

export type Started = { ok: true; job: ExportJob } | { ok: false; problem: StartProblem };

const no = (problem: StartProblem): Started => ({ ok: false, problem });

/** Why nothing started, from the answer's status, code and figures. */
function startProblem(error: unknown, response: Response): StartProblem {
  const { code, reason, figures } = refusalOf(error, response.status);
  const left = figures['attemptsLeft'];
  const attemptsLeft = typeof left === 'number' ? left : null;
  if (code === 'invalid_credentials') return { kind: 'password', attemptsLeft };
  if (code === 'invalid_code') return { kind: 'code', attemptsLeft };
  if (code === 'mfa_required') return { kind: 'mfa' };
  if (code === 'export_running') return { kind: 'running' };
  if (code === 'export_today') return { kind: 'today' };
  if (code === 'storage_unavailable') return { kind: 'storage' };
  if (response.status === 429) {
    const { until } = figures;
    const end = typeof until === 'string' ? Date.parse(until) : Number.NaN;
    return Number.isFinite(end) ? { kind: 'lock', code, until: end, response } : { kind: 'busy' };
  }
  if (response.status === 400) return { kind: reason === EASY ? 'easy' : 'archive' };
  // No answer of ours: it may have begun, and the same command is safe to send again.
  return { kind: response.status >= 500 ? 'offline' : 'refused' };
}

export async function startExport(api: Api, body: StartAsk): Promise<Started> {
  try {
    const { data, error, response } = await api.POST('/clinic/exports', { body });
    return data ? { ok: true, job: data } : no(startProblem(error, response));
  } catch {
    return no({ kind: 'offline' });
  }
}

export type RestartProblem =
  | 'storage'
  | 'offline'
  | 'late'
  | 'running'
  | 'forbidden'
  | 'easy'
  | 'refused';

export async function restartExport(
  api: Api,
  id: string,
  archivePassword: string,
): Promise<{ ok: true; job: ExportJob } | { ok: false; problem: RestartProblem }> {
  try {
    const { data, error, response } = await api.POST('/clinic/exports/{id}/restart', {
      params: { path: { id } },
      body: { archivePassword },
    });
    if (data) return { ok: true, job: data };
    const { code, reason } = refusalOf(error, response.status);
    if (reason === EASY) return { ok: false, problem: 'easy' };
    if (code === 'storage_unavailable') return { ok: false, problem: 'storage' };
    if (code === 'export_running') return { ok: false, problem: 'running' };
    if (response.status === 403) return { ok: false, problem: 'forbidden' };
    if (response.status === 410) return { ok: false, problem: 'late' };
    return { ok: false, problem: response.status >= 500 ? 'offline' : 'refused' };
  } catch {
    return { ok: false, problem: 'offline' };
  }
}

/** Stops it, or deletes its parts; false when the clinic of now has no such export. */
export async function deleteExport(api: Api, id: string): Promise<boolean> {
  const { data, response } = await api.DELETE('/clinic/exports/{id}', { params: { path: { id } } });
  if (data) return true;
  if (response.status === 404) return false;
  throw new Error(`DELETE /clinic/exports/:id answered ${String(response.status)}`);
}

/** The exports another owner started that this one has not put away; read once a page. */
export function useExportNotices(session: SessionView | undefined) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const enabled = session !== undefined && !isExportOnly(session) && mayExport(session);
  const key = session ? noticesKey(session) : (['clinic', '', 'export-notices'] as const);
  const { data } = useQuery({
    queryKey: key,
    queryFn: async (): Promise<ExportNotice[]> => {
      const { data: got, response } = await shell.api.GET('/clinic/exports/notices');
      if (got) return got.items;
      throw new Error(`GET /clinic/exports/notices answered ${String(response.status)}`);
    },
    enabled,
    staleTime: 60_000,
    ...QUIET,
  });
  return {
    notices: enabled ? (data ?? []) : [],
    dismiss: async (id: string) => {
      try {
        const { response } = await shell.api.POST('/clinic/exports/{id}/notice/dismiss', {
          params: { path: { id } },
        });
        if (!response.ok && response.status !== 404) return;
        queryClient.setQueryData<ExportNotice[]>(key, (items) =>
          items?.filter((n) => n.exportId !== id),
        );
      } catch {
        // It stays: put away on this device alone, it would come back on the next one unread.
      }
    },
  };
}
