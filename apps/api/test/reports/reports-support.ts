// Helpers of the A-12-02 report tests over the billing worlds: the four report routes checked
// against their contracts, every page of a figure's rows, and what the clock cannot do, written as
// the superuser with triggers off (test-only): money documents moved to a past day, and a rate
// entered for a past day.
import { randomUUID } from 'node:crypto';
import {
  InstallmentCallResult,
  Report,
  type ReportCell,
  type ReportFigure,
  type ReportRow,
  ReportRows,
  ReportsHome,
} from '@shifa/contracts';
import {
  cashMovement,
  cashSession,
  exchangeRate,
  invoice,
  patientCreditEntry,
  receipt,
  type Tx,
} from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq, sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { at, get, post } from '../queue/support.ts';
import type { TestApp } from '../support.ts';
import { errorCode } from '../team/support.ts';

/** What the reports need of a world: its app and its clinic. */
export interface Asked {
  app: TestApp;
  cookie: string;
}

export type Query = Readonly<Record<string, string>>;
const queryText = (query: Query): string => {
  const text = new URLSearchParams(query).toString();
  return text === '' ? '' : `?${text}`;
};

export const askReport = ({ app, cookie }: Asked, key: string, query: Query = {}) =>
  get(app, `/reports/${key}${queryText(query)}`, cookie);
export const askRows = ({ app, cookie }: Asked, key: string, query: Query) =>
  get(app, `/reports/${key}/rows${queryText(query)}`, cookie);
export const askHome = ({ app, cookie }: Asked, query: Query = {}) =>
  get(app, `/reports${queryText(query)}`, cookie);
export const callAbout = (
  { app, cookie }: Asked,
  installmentId: string,
  body: Record<string, unknown>,
) =>
  post(
    app,
    `/reports/installments/${installmentId}/calls`,
    { commandId: randomUUID(), ...body },
    cookie,
  );

const okOf = (res: LightMyRequestResponse, status = 200): unknown => {
  if (res.statusCode !== status) throw new Error(`report: ${String(res.statusCode)} ${res.body}`);
  return res.json();
};
export const called = (res: LightMyRequestResponse) => InstallmentCallResult.parse(okOf(res, 201));
export const statusCode = (res: LightMyRequestResponse) => [res.statusCode, errorCode(res)];

export const reportOf = async (who: Asked, key: string, query: Query = {}) =>
  Report.parse(okOf(await askReport(who, key, query)));
export const rowsOf = async (who: Asked, key: string, query: Query) =>
  ReportRows.parse(okOf(await askRows(who, key, query)));
export const homeOf = async (who: Asked, query: Query = {}) =>
  ReportsHome.parse(okOf(await askHome(who, query)));

/** Every page of the rows behind `rowsKey`, and what the first page said of all of them. */
export async function allRows(who: Asked, key: string, query: Query) {
  const first = await rowsOf(who, key, query);
  const items: ReportRow[] = [...first.items];
  for (let next = first.nextCursor; next !== null; ) {
    const page = await rowsOf(who, key, { ...query, cursor: next });
    items.push(...page.items);
    next = page.nextCursor;
  }
  return { ...first, items };
}

/** A cell as text: its amount, count or whatever it holds; empty for an empty cell. */
export const cellText = (c: ReportCell | null | undefined): string =>
  String(c?.money?.minor ?? c?.count ?? c?.percent ?? c?.text ?? c?.code ?? c?.date ?? '');

/** Each figure's value by its key. */
export const figures = (r: { figures: ReportFigure[] }): Record<string, string> =>
  Object.fromEntries(r.figures.map((f) => [f.key, cellText(f.value)]));
export const figure = (r: { figures: ReportFigure[] }, key: string): ReportFigure => {
  const found = r.figures.find((f) => f.key === key);
  if (!found) throw new Error(`no figure ${key}`);
  return found;
};

/** Each group's cells by column, under its key. */
export const table = (r: Report): Record<string, Record<string, string>> =>
  Object.fromEntries(
    r.groups.map((g) => [
      g.key,
      Object.fromEntries(r.columns.map((c, i) => [c.key, cellText(g.values[i])])),
    ]),
  );

/** The sum of the rows' cells of `column` (minor units); rows without a value count nothing. */
export const sumOf = (rows: Pick<ReportRows, 'columns' | 'items'>, column: string): bigint => {
  const i = rows.columns.findIndex((c) => c.key === column);
  return rows.items.reduce((n, r) => n + BigInt(r.cells[i]?.money?.minor ?? '0'), 0n);
};

const db = () => superuserDb(workerDatabaseName());

/** Runs `fn` as the superuser with triggers and foreign keys off. */
export const rewritten = (fn: (tx: Tx) => Promise<unknown>): Promise<unknown> =>
  db().transaction(async (tx) => {
    await tx.execute(sql`select set_config('session_replication_role', 'replica', true)`);
    await fn(tx as unknown as Tx);
  });

/** Moves an invoice's issue (and its void) to a past moment. */
export const issuedOn = (id: string, date: string, time = '10:00', voidedOn?: string) =>
  rewritten((tx) =>
    tx
      .update(invoice)
      .set({
        createdAt: new Date(at(date, time)),
        issuedAt: new Date(at(date, time)),
        ...(voidedOn ? { voidedAt: new Date(at(voidedOn, '12:00')) } : {}),
      })
      .where(eq(invoice.id, id)),
  );

/** Moves a receipt, with the credit it moved, to a past moment. */
export const receivedOn = (id: string, date: string, time = '11:00') =>
  rewritten(async (tx) => {
    const createdAt = new Date(at(date, time));
    await tx.update(receipt).set({ createdAt }).where(eq(receipt.id, id));
    await tx
      .update(patientCreditEntry)
      .set({ createdAt })
      .where(eq(patientCreditEntry.receiptId, id));
  });

export const spentOn = (movementId: string, date: string, time = '12:00') =>
  rewritten((tx) =>
    tx
      .update(cashMovement)
      .set({ createdAt: new Date(at(date, time)) })
      .where(eq(cashMovement.id, movementId)),
  );

export const countedOn = (sessionId: string, date: string, time = '18:00') =>
  rewritten((tx) =>
    tx
      .update(cashSession)
      .set({ countedAt: new Date(at(date, time)) })
      .where(eq(cashSession.id, sessionId)),
  );

/** A rate per USD in force from `date` (at its first minute), entered then. */
export async function rateFrom(
  tenantId: string,
  currency: 'SYP' | 'TRY',
  receive: string,
  date: string,
  { branchId = null, time = '00:00' }: { branchId?: string | null; time?: string } = {},
): Promise<void> {
  const when = new Date(at(date, time));
  await db().insert(exchangeRate).values({
    tenantId,
    branchId,
    currency,
    baseCurrency: 'USD',
    receive,
    give: receive,
    effectiveAt: when,
    createdAt: when,
    createdBy: randomUUID(),
  });
}
