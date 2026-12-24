// The lines of an issued prescription on their way to a new draft (slice A-08-06; improvement 13): held
// in memory from «انسخ أدويتها إلى وصفة جديدة» until that draft opens, and taken once. Never in an
// address or in the browser's storage: they are what a patient takes. They wait in the query cache,
// which the router empties when the person, the session or the clinic changes.
import type { QueryClient } from '@tanstack/react-query';
import type { LineContent } from './model.ts';

export interface CopiedLines {
  lines: readonly LineContent[];
  /** Of the prescription they come from, on the clinic's clock. */
  date: string;
  /** «الوصفة 2026-000123». */
  from: string;
}

const copiedKey = (tenantId: string, prescriptionId: string) =>
  ['clinic', tenantId, 'copied-lines', prescriptionId] as const;

export function holdCopied(
  client: QueryClient,
  tenantId: string,
  prescriptionId: string,
  copied: CopiedLines,
): void {
  client.setQueryData<CopiedLines>(copiedKey(tenantId, prescriptionId), copied);
}

export function takeCopied(
  client: QueryClient,
  tenantId: string,
  prescriptionId: string,
): CopiedLines | null {
  const queryKey = copiedKey(tenantId, prescriptionId);
  const copied = client.getQueryData<CopiedLines>(queryKey) ?? null;
  client.removeQueries({ queryKey, exact: true });
  return copied;
}
