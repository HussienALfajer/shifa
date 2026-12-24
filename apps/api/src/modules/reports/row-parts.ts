// What the rows behind a figure share (spec A-12 criteria 5, 52; slice A-12-02): the key that names
// them, the page's cursor, and which of them the reader may open. Keys and cursors travel in URLs:
// ids, dates and codes only.
import {
  REPORT_LIMITS,
  type ReportCell,
  type ReportColumn,
  type ReportLink,
  type ReportRow,
  type ReportRows,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { clinicRoles } from '../appointments/index.ts';
import { visibleInvoiceCharts } from '../billing/index.ts';
import { chartVisibility } from '../patients/index.ts';
import type { ReportScope, Who } from './report-scope.ts';

export interface RowsKey {
  /** The figure or column. */
  kind: string;
  group: string | undefined;
}

const GROUP = /^[0-9A-Za-z_:-]{1,120}$/;

/** `<figure>` or `<column>:<group>`; 400 `unknown_rows` when the report has no such figure. */
export function rowsKeyOf(key: string, kinds: readonly string[]): RowsKey {
  const cut = key.indexOf(':');
  const kind = cut < 0 ? key : key.slice(0, cut);
  const group = cut < 0 ? undefined : key.slice(cut + 1);
  if (!kinds.includes(kind) || (group !== undefined && !GROUP.test(group))) {
    throw new RequestValidationError([
      { path: 'query.rowsKey', code: 'custom', reason: 'unknown_rows' },
    ]);
  }
  return { kind, group };
}

/** The last row of a page: its moment in microseconds, its id and its currency. */
export interface After {
  us: string;
  id: string;
  currency: string;
}

// 18 digits: past them PostgreSQL's bigint would refuse the number with an error.
const CURSOR = /^(\d{1,18})\|([0-9a-z:-]{1,90})\|([A-Z]{0,3})$/;

export const cursorOf = (a: After): string =>
  Buffer.from(`${a.us}|${a.id}|${a.currency}`).toString('base64url');

export function afterOf(cursor: string | undefined): After | null {
  if (cursor === undefined) return null;
  const found = CURSOR.exec(Buffer.from(cursor, 'base64url').toString());
  if (!found) throw new RequestValidationError([{ path: 'query.cursor', code: 'custom' }]);
  return { us: found[1] ?? '', id: found[2] ?? '', currency: found[3] ?? '' };
}

/** A row of a report that is a list, before its names are read. */
export interface Listed {
  id: string;
  at: Date;
  /** Its part of the figure in the reporting currency (null: no rate then), or 1 for a count. */
  value: bigint | null;
}

export interface ListPage<T> {
  items: T[];
  count: number;
  sum: bigint;
  nextCursor: string | null;
}

/** One page of a whole list, oldest first, with what all of it adds up to. */
export function pageOfList<T extends Listed>(list: readonly T[], cursor: string | undefined) {
  const after = afterOf(cursor);
  const us = (r: Listed) => `${String(r.at.getTime())}000`;
  const sorted = [...list].sort(
    (a, b) => a.at.getTime() - b.at.getTime() || (a.id < b.id ? -1 : 1),
  );
  const rest = after
    ? sorted.filter((r) => {
        const [mine, last] = [BigInt(us(r)), BigInt(after.us)];
        return mine > last || (mine === last && r.id > after.id);
      })
    : sorted;
  const items = rest.slice(0, REPORT_LIMITS.rowsPage);
  const last = items.at(-1);
  const page: ListPage<T> = {
    items,
    count: list.length,
    sum: list.reduce((n, r) => n + (r.value ?? 0n), 0n),
    nextCursor:
      last && rest.length > items.length
        ? cursorOf({ us: us(last), id: last.id, currency: '' })
        : null,
  };
  return page;
}

export function rowsAnswer(
  page: { count: number; nextCursor: string | null },
  columns: ReportColumn[],
  items: ReportRow[],
  total: ReportCell | null,
): ReportRows {
  return { columns, items, total, count: page.count, nextCursor: page.nextCursor };
}

type Opens = Pick<ReportRow, 'link'> & { branchId: string; patientId: string | null };

/** The links of `rows` the reader may open; the others lose theirs (criterion 52). */
export async function readableLinks(
  tx: Tx,
  who: Who,
  rows: readonly Opens[],
): Promise<(ReportLink | null)[]> {
  const billing = await visibleInvoiceCharts(tx, who, rows);
  const charts = await chartVisibility(tx, who.scope, clinicRoles(who.principal));
  const seen = await charts.visible(rows.flatMap((r) => (r.patientId ? [r.patientId] : [])));
  const chart = (id: string | null) => id !== null && seen.has(id);
  const holds = (key: 'patients.view' | 'appointments.view' | 'billing.cash.approve', at: string) =>
    who.permissions.holdsIn(who.principal, key, at);
  return rows.map((r) => {
    if (!r.link) return null;
    const may = {
      invoice: () => billing(r.branchId, r.patientId),
      receipt: () => billing(r.branchId, r.patientId),
      // The Z report and an expense's photo: `billing.view`, whole for an approver.
      session: () => billing(r.branchId, null) && holds('billing.cash.approve', r.branchId),
      expense: () => billing(r.branchId, null) && holds('billing.cash.approve', r.branchId),
      appointment: () => holds('appointments.view', r.branchId) && chart(r.patientId),
      patient: () => holds('patients.view', r.branchId) && chart(r.patientId),
    }[r.link.kind];
    return may() ? r.link : null;
  });
}

export const amountCell = (s: ReportScope, minor: bigint | null): ReportCell =>
  minor === null ? {} : { money: { currency: s.currency, minor: minor.toString() } };

export const textCell = (text: string | null | undefined): ReportCell => (text ? { text } : {});
