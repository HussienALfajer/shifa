// What a report's file holds (spec A-12 criteria 27–29; slice A-12-03): the report as the page asks
// for it, and every row behind its figures, read in one snapshot with the rights of whoever asked.
// Nothing is worked out here: `reportOf` and `rowsOf` are what the page is answered with.
import {
  REPORT_FILE_LIMITS,
  type ReportFileFormat,
  type ReportQuery,
  type ReportRows,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { type ReportPaper, reportPaper, SECTIONS } from '@shifa/print-templates';
import { type PermissionCheck, parsePrincipal } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { memberNames, userNames } from '../billing/index.ts';
import type { StoredFiles } from '../files/index.ts';
import { letterheadOf } from '../print/index.ts';
import { reportOf, rowsOf } from './report-of.ts';
import { clinicFacts, type ReportScope, reportScope, type Who } from './report-scope.ts';

export const MOST_ROWS: Readonly<Record<ReportFileFormat, number>> = {
  xlsx: REPORT_FILE_LIMITS.xlsxRows,
  pdf: REPORT_FILE_LIMITS.pdfRows,
};
/** Rows read at once: names are looked up by their ids, a list no statement may carry whole. */
const ROWS_AT_ONCE = 5_000;

/** Who asked, as the row keeps them until the file is made: ids and keys of roles only. */
export const makerOf = ({ principal }: Who): Record<string, unknown> => ({
  ...principal,
  sessionId: null,
});

/** The same person again: they read what they could read when they asked. */
export function whoOf(maker: Record<string, unknown>, permissions: PermissionCheck): Who {
  const principal = parsePrincipal(maker);
  const { tenantId, branchId, userId } = principal;
  if (tenantId === null || principal.support !== undefined) throw new Error('a file of no member');
  return { principal, permissions, scope: { tenantId, branchId, userId } };
}

/** Whether the reader still has every role they asked for the file with. */
export const keepsRoles = (maker: Record<string, unknown>, { principal }: Who): boolean =>
  parsePrincipal(maker).roles.every((was) =>
    principal.roles.some((r) => r.role === was.role && r.branchId === was.branchId),
  );

const narrow = (s: ReportScope, limits: ReportScope['limits']): ReportScope => ({ ...s, limits });

/** How many rows the file would hold: the lists' lines, or the documents behind the figures. */
export async function countRows(tx: Tx, who: Who, s: ReportScope): Promise<number> {
  const one = narrow(s, { groups: 1, rows: 1 });
  const keys = Object.keys(SECTIONS[s.key]);
  if (keys.length === 0) return (await reportOf(tx, who, one)).rowCount;
  let count = 0;
  for (const rowsKey of keys) count += (await rowsOf(tx, who, one, { rowsKey })).count;
  return count;
}

async function allRows(tx: Tx, who: Who, s: ReportScope, rowsKey: string): Promise<ReportRows> {
  const first = await rowsOf(tx, who, s, { rowsKey });
  const items = [...first.items];
  let cursor = first.nextCursor;
  while (cursor !== null) {
    const next = await rowsOf(tx, who, s, { rowsKey, cursor });
    items.push(...next.items);
    cursor = next.nextCursor;
  }
  return { ...first, items, nextCursor: null };
}

export interface FileAsked {
  readonly key: ReportScope['key'];
  readonly query: ReportQuery;
  /** Rows counted when it was asked for. */
  readonly rows: number;
}

/** All of the report for its file, and the id of the logo it prints. */
export async function paperOf(
  tx: Tx,
  who: Who,
  { key, query, rows }: FileAsked,
  { clock, files }: { clock: Clock; files: StoredFiles },
): Promise<{ paper: ReportPaper; logoId: string | null }> {
  const asked = reportScope(who, await clinicFacts(tx, who, query), key, query, clock);
  const s = narrow(asked, { groups: MOST_ROWS.xlsx, rows: ROWS_AT_ONCE });
  const report = await reportOf(tx, who, s);
  const sections = new Map<string, ReportRows>();
  let listed = 0;
  for (const rowsKey of Object.keys(SECTIONS[key])) {
    const all = await allRows(tx, who, s, rowsKey);
    sections.set(rowsKey, all);
    listed += all.items.length;
  }
  const { tenantId, userId } = who.scope;
  const [first] = s.branches;
  if (!first) throw new Error('a report of no branch');
  const letterhead = await letterheadOf(tx, { tenantId, branchId: first.id }, files);
  // One branch prints its own address; several print none of them.
  const clinic =
    s.branches.length === 1 ? letterhead : { ...letterhead, address: null, phones: [] };
  const members = await memberNames(tx, s.memberIds);
  const paper = reportPaper({
    report,
    sections,
    clinic,
    maker: (await userNames(tx, [userId])).get(userId) ?? '',
    branchNames: s.branches.map((b) => b.name),
    memberNames: s.memberIds.flatMap((id) => members.get(id) ?? []),
    count: sections.size > 0 ? listed : Math.max(rows, report.rowCount),
  });
  return { paper, logoId: clinic.logo?.fileId ?? null };
}
