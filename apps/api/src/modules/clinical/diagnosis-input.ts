// What a diagnosis may be sent as (spec A-07 criteria 11, 40, gap 9; slice A-07-04), the same for a
// visit's and a plan bundle's (A-08-05): free text, or an item of a list version clinics were ever
// given, with a side only where the item has one.
import type { ValidationIssue } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { versionsGiven } from '../clinical-lists/index.ts';
import { type DiagnosisLists, itemOf, type NamedRow, namedOf } from './diagnosis-list.ts';

interface Sent {
  readonly kind: NamedRow['kind'];
  readonly code?: string | null | undefined;
  readonly listVersion?: string | null | undefined;
  readonly text?: string | null | undefined;
}

/** `path`: where the diagnosis is in the request. */
const invalid = (path: string, reason: NonNullable<ValidationIssue['reason']>) =>
  new RequestValidationError([{ path, code: 'custom', reason }]);

export async function namedInput(
  tx: Tx,
  lists: DiagnosisLists,
  { kind, code, listVersion, text }: Sent,
  path = 'body',
): Promise<NamedRow> {
  if (kind === 'free_text') return { kind, code: null, listVersion: null, text: text ?? '' };
  const list = lists.find((l) => l.version === listVersion);
  const known =
    list !== undefined &&
    itemOf(list, code ?? '') !== undefined &&
    (await versionsGiven(tx, 'diagnoses')).has(list.version);
  if (!known) throw invalid(`${path}.code`, 'unknown_diagnosis');
  return { kind, code: code ?? null, listVersion: list.version, text: null };
}

/** A side belongs to free text and to the list's `lateral` items (criterion 40). */
export function assertSide(lists: DiagnosisLists, row: NamedRow, path = 'body'): void {
  if (namedOf(lists, row).list?.lateral === false) {
    throw invalid(`${path}.laterality`, 'not_lateral');
  }
}
