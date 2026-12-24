// The lines of an issued prescription on their way to a new draft (slice A-08-06; improvement 13): held
// in memory from «انسخ أدويتها إلى وصفة جديدة» until that draft opens, and taken once. Never in an
// address or in the browser's storage: they are what a patient takes.
import type { LineContent } from './model.ts';

export interface CopiedLines {
  prescriptionId: string;
  lines: readonly LineContent[];
  /** Of the prescription they come from, on the clinic's clock. */
  date: string;
  /** «الوصفة 2026-000123». */
  from: string;
}

let held: CopiedLines | null = null;

export function holdCopied(copied: CopiedLines): void {
  held = copied;
}

export function takeCopied(prescriptionId: string): CopiedLines | null {
  const copied = held;
  // What was held for another draft is never wanted again.
  held = null;
  return copied?.prescriptionId === prescriptionId ? copied : null;
}
