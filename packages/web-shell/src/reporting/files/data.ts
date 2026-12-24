// «ملفاتي»: a report made into Excel or PDF in the background, and its download (slice A-12-05; spec
// A-12 criteria 27–30; screen contract «تصدير»). While one is being made the list is read again a few
// times, further and further apart, then no more: a page left open must not keep the session alive.
// The link lives five minutes and only here; the saved name says the report, never the clinic.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { QUIET } from '../../billing/data.ts';
import { refusalOf } from '../../billing/errors.ts';
import type { ShellClient } from '../../client.ts';
import { readLink } from '../../clinical/files/data.ts';
import { useShell } from '../../providers.tsx';
import { reportsKey } from '../data.ts';
import type { ReportQuery } from '../filters.ts';
import type { ReportKey } from '../text.ts';

export type ReportFile = Schemas['ReportFile'];
export type FileFormat = Schemas['ReportFileFormat'];
type Api = ShellClient['api'];

export const filesKey = (tenantId: string) => [...reportsKey(tenantId), 'files'] as const;

/** How long after the last look the next one is, and how many there are. */
const FIRST_LOOK_MS = 2_000;
const LONGEST_WAIT_MS = 30_000;
const LOOKS = 9;

export class StorageDown extends Error {}

export function useReportFiles(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  const files = useQuery({
    queryKey: filesKey(tenantId),
    queryFn: async ({ signal }): Promise<ReportFile[]> => {
      const { data, error, response } = await shell.api.GET('/reports/files', { signal });
      if (data) return data.items;
      if (refusalOf(error, response.status).code === 'storage_unavailable')
        throw new StorageDown('storage unavailable');
      throw new Error('GET /reports/files failed');
    },
    enabled,
    ...QUIET,
  });
  const { data, dataUpdatedAt, refetch } = files;
  const waiting = (data ?? [])
    .filter((f) => f.state === 'preparing')
    .map((f) => f.id)
    .join();
  const looked = useRef({ waiting: '', times: 0 });
  useEffect(() => {
    if (!enabled || waiting === '') return undefined;
    if (looked.current.waiting !== waiting) looked.current = { waiting, times: 0 };
    const { times } = looked.current;
    if (times >= LOOKS) return undefined;
    const timer = setTimeout(
      () => {
        looked.current.times += 1;
        void refetch();
      },
      Math.min(LONGEST_WAIT_MS, FIRST_LOOK_MS * 2 ** times),
    );
    return () => {
      clearTimeout(timer);
    };
    // Each answer, and each failure to answer, sets the next look.
  }, [enabled, waiting, dataUpdatedAt, files.errorUpdatedAt, refetch]);
  return files;
}

export type AskProblem =
  | { kind: 'too_many'; rows: number }
  | { kind: 'no_pdf' | 'busy' | 'storage' | 'offline' | 'refused' };

export interface FileAsk {
  commandId: string;
  reportKey: ReportKey;
  filters: ReportQuery;
  format: FileFormat;
}

export async function askForFile(
  api: Api,
  body: FileAsk,
): Promise<{ ok: true; file: ReportFile } | { ok: false; problem: AskProblem }> {
  const no = (problem: AskProblem) => ({ ok: false as const, problem });
  try {
    const { data, error, response } = await api.POST('/reports/files', { body });
    if (data) return { ok: true, file: data };
    const { code, figures } = refusalOf(error, response.status);
    if (code === 'too_many_rows') {
      const rows = figures['rows'];
      return no({ kind: 'too_many', rows: typeof rows === 'number' ? rows : 0 });
    }
    if (code === 'pdf_unavailable') return no({ kind: 'no_pdf' });
    if (code === 'storage_unavailable') return no({ kind: 'storage' });
    if (response.status === 429) return no({ kind: 'busy' });
    return no({ kind: response.status >= 500 ? 'offline' : 'refused' });
  } catch {
    return no({ kind: 'offline' });
  }
}

const MIME: Readonly<Record<FileFormat, string>> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

/** The file's bytes, or why there are none: `gone` once it was deleted. */
export async function readFile(
  api: Api,
  { id, format }: Pick<ReportFile, 'id' | 'format'>,
): Promise<{ kind: 'file'; blob: Blob } | { kind: 'gone' | 'storage' | 'failed' }> {
  try {
    const { data, error, response } = await api.POST('/reports/files/{id}/link', {
      params: { path: { id } },
    });
    if (!data) {
      if ([404, 410].includes(response.status)) return { kind: 'gone' };
      const { code } = refusalOf(error, response.status);
      return { kind: code === 'storage_unavailable' ? 'storage' : 'failed' };
    }
    const read = await readLink(api, data.url, MIME[format], new AbortController().signal);
    return read.kind === 'file' ? { kind: 'file', blob: read.blob } : { kind: 'failed' };
  } catch {
    return { kind: 'failed' };
  }
}

/** Saves `blob` as the browser saves any download. */
export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // The browser reads it after the press: never at once.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

/** `revenue-2026-11-01-2026-11-30.xlsx`: codes and days only. */
export const fileName = ({ reportKey, format, filters, createdAt }: ReportFile): string =>
  `${reportKey.replaceAll('_', '-')}-${
    filters.from !== null && filters.to !== null
      ? `${filters.from}-${filters.to}`
      : createdAt.slice(0, 10)
  }.${format}`;
