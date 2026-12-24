// «الأقساط» (spec A-12 criteria 12, 56; slice A-12-02): the installments due in the period, or all
// those past their date and unpaid now, each with the phone to call and the last call about it.
import {
  type InstallmentCall,
  REPORT_LIMITS,
  type Report,
  type ReportInstallment,
  type ReportRows,
} from '@shifa/contracts';
import { installmentCall, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { desc, inArray } from 'drizzle-orm';
import { userNames } from '../billing/index.ts';
import { chartPhones } from '../patients/index.ts';
import { dueParts, overdueParts, type Part } from './debts.ts';
import { patientNames } from './names.ts';
import { unconvertedParts } from './receivables.ts';
import { addTo, cellOf, column, figureOf, frameOf, money, ownOf } from './report-parts.ts';
import type { ReportScope, Who } from './report-scope.ts';
import {
  amountCell,
  pageOfList,
  readableLinks,
  rowsAnswer,
  rowsKeyOf,
  textCell,
} from './row-parts.ts';

const SUMS = ['amount', 'paid', 'left'] as const;
type SumOf = (typeof SUMS)[number];
/** The figures' keys: what is left is what the report is about. */
const KEY: Readonly<Record<SumOf, string>> = { amount: 'due', paid: 'paid', left: 'remaining' };
const KINDS = [...Object.values(KEY), 'count'];

const partsIn = (tx: Tx, s: ReportScope): Promise<Part[]> =>
  s.basis === 'overdue' ? overdueParts(tx, s) : dueParts(tx, s, s.period.now.from, s.period.now.to);

type CallRow = typeof installmentCall.$inferSelect;

const callView = (row: CallRow, names: ReadonlyMap<string, string>): InstallmentCall => ({
  result: row.result,
  promisedOn: row.promisedOn,
  at: row.createdAt.toISOString(),
  byName: names.get(row.createdBy) ?? null,
});

/** The last call about each installment. */
export async function lastCalls(
  tx: Tx,
  ids: readonly string[],
): Promise<Map<string, InstallmentCall>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .selectDistinctOn([installmentCall.installmentId])
    .from(installmentCall)
    .where(inArray(installmentCall.installmentId, [...ids]))
    .orderBy(
      installmentCall.installmentId,
      desc(installmentCall.createdAt),
      desc(installmentCall.id),
    );
  const names = await userNames(
    tx,
    rows.map((r) => r.createdBy),
  );
  return new Map(rows.map((r) => [r.installmentId, callView(r, names)]));
}

/** What a line needs beside its amounts: the patient's name and phone, and the last call. */
async function facesOf(tx: Tx, who: Who, parts: readonly Part[]) {
  const { names, seen } = await patientNames(
    tx,
    who,
    parts.map((p) => p.patientId),
  );
  const phones = await chartPhones(tx, [...seen]);
  const calls = await lastCalls(
    tx,
    parts.flatMap((p) => (p.installmentId ? [p.installmentId] : [])),
  );
  return {
    name: (p: Part) => names.get(p.patientId) ?? '',
    installment: (p: Part): ReportInstallment | null =>
      p.installmentId === null
        ? null
        : {
            id: p.installmentId,
            phone: phones.get(p.patientId) ?? '',
            overdueDays: p.left > 0n ? Math.max(0, p.days) : 0,
            lastCall: calls.get(p.installmentId) ?? null,
          },
  };
}

const byDate = (a: Part, b: Part): number =>
  a.since < b.since
    ? -1
    : a.since > b.since
      ? 1
      : (a.installmentId ?? '') < (b.installmentId ?? '')
        ? -1
        : 1;

export async function installments(tx: Tx, who: Who, s: ReportScope): Promise<Report> {
  const parts = (await partsIn(tx, s)).sort(byDate);
  const before =
    s.basis === 'due' && s.totals
      ? await dueParts(tx, s, s.period.before.from, s.period.before.to)
      : null;
  const shown = parts.slice(0, REPORT_LIMITS.maxGroups);
  const faces = await facesOf(tx, who, shown);
  return {
    ...frameOf(s),
    figures: s.totals ? figuresOf(s, parts, before) : [],
    columns: [
      column('number', 'text'),
      column('dueDate', 'date'),
      ...SUMS.map((k) => column(KEY[k], 'money', true)),
    ],
    rowCount: parts.length,
    groups: shown.map((p) => ({
      key: p.installmentId ?? '',
      label: faces.name(p),
      values: [
        textCell(p.number),
        { date: p.since },
        ...SUMS.map((k) => ({ money: money(p.currency, p[k]) })),
      ],
      rowsKey: `remaining:${p.installmentId ?? ''}`,
      installment: faces.installment(p),
    })),
    unconverted: s.totals ? SUMS.flatMap((k) => unconvertedParts(KEY[k], parts, k)) : [],
    allowed: s.calls ? ['call'] : [],
  };
}

function figuresOf(s: ReportScope, parts: readonly Part[], before: readonly Part[] | null) {
  const sum = (of: readonly Part[], k: SumOf) => of.reduce((n, p) => n + (p.worth[k] ?? 0n), 0n);
  const amounts = (['left', 'amount', 'paid'] as const).map((k) => {
    const own = new Map<Currency, bigint>();
    for (const p of parts) addTo(own, p.currency, p[k]);
    return figureOf(s, {
      key: KEY[k],
      type: 'money',
      value: sum(parts, k),
      previous: before && sum(before, k),
      own: ownOf(own),
    });
  });
  const count = figureOf(s, {
    key: 'count',
    type: 'count',
    value: BigInt(parts.length),
    previous: before && BigInt(before.length),
  });
  return [...amounts, count];
}

export async function installmentRows(
  tx: Tx,
  who: Who,
  s: ReportScope,
  asked: { rowsKey: string; cursor?: string | undefined },
): Promise<ReportRows> {
  const { kind, group } = rowsKeyOf(asked.rowsKey, KINDS);
  const of = SUMS.find((k) => KEY[k] === kind) ?? 'left';
  const list = (await partsIn(tx, s))
    .filter((p) => group === undefined || p.installmentId === group)
    .map((p) => ({
      ...p,
      id: p.installmentId ?? p.invoiceId,
      at: new Date(`${p.since}T00:00:00Z`),
      value: p.worth[of],
    }));
  const page = pageOfList(list, asked.cursor);
  const faces = await facesOf(tx, who, page.items);
  const links = await readableLinks(
    tx,
    who,
    page.items.map((p) => ({ ...p, link: { kind: 'invoice', id: p.invoiceId } })),
  );
  const total = kind === 'count' ? cellOf(s, 'count', BigInt(page.count)) : amountCell(s, page.sum);
  return rowsAnswer(
    page,
    [
      column('patient', 'text'),
      column('number', 'text'),
      column('dueDate', 'date'),
      column('amount', 'money'),
    ],
    page.items.map((p, i) => ({
      id: p.id,
      at: p.at.toISOString(),
      cells: [
        textCell(faces.name(p)),
        textCell(p.number),
        { date: p.since },
        amountCell(s, p.value),
      ],
      own: money(p.currency, p[of]),
      link: links[i] ?? null,
      installment: faces.installment(p),
    })),
    s.totals ? total : null,
  );
}
