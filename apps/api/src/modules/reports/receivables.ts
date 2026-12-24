// «الذمم» (spec A-12 criteria 11, 12, 51; slice A-12-02): what is owed now, per patient and invoice
// currency, in four ages; no period and nothing to compare with. A patient's credit stands apart, in
// the base currency it is kept in, and is never taken off what they owe.
import { REPORT_LIMITS, type Report, type ReportGroup, type ReportRows } from '@shifa/contracts';
import { patientCreditEntry, type Tx } from '@shifa/db';
import { CURRENCIES, type Currency } from '@shifa/money';
import { inArray, sql } from 'drizzle-orm';
import { chartsTreatedBy } from '../patients/index.ts';
import { openParts, type Part } from './debts.ts';
import { patientNames } from './names.ts';
import { addTo, column, figureOf, frameOf, money, ownOf } from './report-parts.ts';
import type { ReportScope, Who } from './report-scope.ts';
import {
  amountCell,
  type Listed,
  pageOfList,
  readableLinks,
  rowsAnswer,
  rowsKeyOf,
  textCell,
} from './row-parts.ts';

export const AGES = ['d0_30', 'd31_60', 'd61_90', 'd91_more'] as const;
type Age = (typeof AGES)[number];

/** Not due yet counts with the newest. */
export const ageOf = (days: number): Age =>
  days <= 30 ? 'd0_30' : days <= 60 ? 'd31_60' : days <= 90 ? 'd61_90' : 'd91_more';

/**
 * Charts' credit now. Credit belongs to the clinic, not to a branch: everyone's is listed only when
 * the report covers every branch and doctor, otherwise that of the patients who owe.
 */
async function creditOf(tx: Tx, s: ReportScope, owing: readonly string[]) {
  const own = s.branches.find((b) => b.own !== null)?.own ?? null;
  const all = s.branches.length === s.ofBranches && (s.memberIds.length === 0 || own !== null);
  if (!all && owing.length === 0) return { all, credit: new Map<string, bigint>() };
  const rows = await tx
    .select({
      id: patientCreditEntry.patientId,
      total: sql<string>`sum(${patientCreditEntry.amountMinor})`,
    })
    .from(patientCreditEntry)
    .where(all ? undefined : inArray(patientCreditEntry.patientId, [...owing]))
    .groupBy(patientCreditEntry.patientId)
    .having(sql`sum(${patientCreditEntry.amountMinor}) > 0`);
  const mine =
    own === null
      ? null
      : await chartsTreatedBy(
          tx,
          own,
          rows.map((r) => r.id),
        );
  return {
    all,
    credit: new Map(
      rows.filter((r) => !mine || mine.has(r.id)).map((r) => [r.id, BigInt(r.total)]),
    ),
  };
}

const TYPE = 'money';
const COLUMNS = [
  ...AGES.map((a) => column(a, TYPE, true)),
  column('total', TYPE, true),
  column('credit', TYPE, true),
];
const KINDS = ['total', ...AGES, 'credit'];

export const groupKey = (p: Pick<Part, 'patientId' | 'currency'>): string =>
  `${p.patientId}:${p.currency}`;

export async function receivables(tx: Tx, who: Who, s: ReportScope): Promise<Report> {
  const parts = await openParts(tx, s);
  const { all, credit } = await creditOf(tx, s, [...new Set(parts.map((p) => p.patientId))]);
  const owed = new Map<string, bigint>();
  const groups = new Map<string, { patientId: string; currency: Currency }>();
  for (const p of parts) {
    const key = groupKey(p);
    groups.set(key, { patientId: p.patientId, currency: p.currency });
    addTo(owed, `${key}:${ageOf(p.days)}`, p.left);
    addTo(owed, `${key}:total`, p.left);
  }
  // Credit stands on the patient's line in the base currency, a line of its own when needed.
  for (const patientId of credit.keys()) {
    groups.set(`${patientId}:${s.base}`, { patientId, currency: s.base });
  }
  const { names } = await patientNames(
    tx,
    who,
    [...groups.values()].map((g) => g.patientId),
  );
  const nameOf = (id: string) => names.get(id) ?? '';
  const sorted = [...groups].sort(
    ([, a], [, b]) =>
      nameOf(a.patientId).localeCompare(nameOf(b.patientId), 'ar') ||
      (a.patientId < b.patientId ? -1 : a.patientId > b.patientId ? 1 : 0) ||
      CURRENCIES.indexOf(a.currency) - CURRENCIES.indexOf(b.currency),
  );
  return {
    ...frameOf(s),
    figures: s.totals ? figuresOf(s, parts, all ? credit : null) : [],
    columns: COLUMNS,
    rowCount: sorted.length,
    groups: sorted.slice(0, REPORT_LIMITS.maxGroups).map(([key, g]): ReportGroup => {
      const mine = g.currency === s.base ? credit.get(g.patientId) : undefined;
      return {
        key,
        label: nameOf(g.patientId),
        values: [
          ...[...AGES, 'total'].map((k) => ({
            money: money(g.currency, owed.get(`${key}:${k}`) ?? 0n),
          })),
          mine === undefined ? {} : { money: money(s.base, mine) },
        ],
        rowsKey: `total:${key}`,
        installment: null,
      };
    }),
    unconverted: s.totals ? unconvertedParts('total', parts) : [],
  };
}

function figuresOf(s: ReportScope, parts: readonly Part[], credit: Map<string, bigint> | null) {
  const figure = (key: string, of: readonly Part[]) => {
    const own = new Map<Currency, bigint>();
    for (const p of of) addTo(own, p.currency, p.left);
    return figureOf(s, {
      key,
      type: TYPE,
      value: of.reduce((n, p) => n + (p.worth.left ?? 0n), 0n),
      previous: null,
      own: ownOf(own),
    });
  };
  const held = [...(credit?.values() ?? [])].reduce((n, c) => n + c, 0n);
  return [
    figure('total', parts),
    ...AGES.map((a) =>
      figure(
        a,
        parts.filter((p) => ageOf(p.days) === a),
      ),
    ),
    ...(credit
      ? [
          {
            ...figureOf(s, { key: 'credit', type: TYPE, value: held, previous: null }),
            // What it is now, in the currency it is kept in: there is no moment to convert it at.
            value: { money: money(s.base, held) },
          },
        ]
      : []),
  ];
}

/** What had no rate at its invoice's issue under a figure made of the parts' `of`, per currency. */
export function unconvertedParts(
  figure: string,
  parts: readonly Part[],
  of: keyof Part['worth'] = 'left',
): Report['unconverted'] {
  return CURRENCIES.flatMap((currency) => {
    const missed = parts.filter(
      (p) => p.currency === currency && p.worth[of] === null && p[of] !== 0n,
    );
    if (missed.length === 0) return [];
    const minor = missed.reduce((n, p) => n + p[of], 0n);
    return [{ figure, amount: money(currency, minor), count: missed.length }];
  });
}

export async function receivableRows(
  tx: Tx,
  who: Who,
  s: ReportScope,
  asked: { rowsKey: string; cursor?: string | undefined },
): Promise<ReportRows> {
  const { kind, group } = rowsKeyOf(asked.rowsKey, KINDS);
  const parts = await openParts(tx, s);
  if (kind === 'credit') return creditRows(tx, who, s, parts, group, asked.cursor);
  const list = parts
    .filter(
      (p) =>
        (group === undefined || groupKey(p) === group) &&
        (kind === 'total' || ageOf(p.days) === kind),
    )
    .map((p) => ({
      ...p,
      id: `${p.invoiceId}:${p.installmentId ?? 'invoice'}`,
      at: p.issuedAt,
      value: p.worth.left,
    }));
  const page = pageOfList(list, asked.cursor);
  const { names } = await patientNames(
    tx,
    who,
    page.items.map((p) => p.patientId),
  );
  const links = await readableLinks(
    tx,
    who,
    page.items.map((p) => ({ ...p, link: { kind: 'invoice', id: p.invoiceId } })),
  );
  return rowsAnswer(
    page,
    [
      column('patient', 'text'),
      column('number', 'text'),
      column('since', 'date'),
      column('days', 'count'),
      column('amount', 'money'),
    ],
    page.items.map((p, i) => ({
      id: p.id,
      at: p.at.toISOString(),
      cells: [
        textCell(names.get(p.patientId)),
        textCell(p.number),
        { date: p.since },
        { count: Math.max(0, p.days) },
        amountCell(s, p.value),
      ],
      own: money(p.currency, p.left),
      link: links[i] ?? null,
      installment: null,
    })),
    s.totals ? amountCell(s, page.sum) : null,
  );
}

async function creditRows(
  tx: Tx,
  who: Who,
  s: ReportScope,
  parts: readonly Part[],
  group: string | undefined,
  cursor: string | undefined,
): Promise<ReportRows> {
  const { credit } = await creditOf(tx, s, [...new Set(parts.map((p) => p.patientId))]);
  const list = [...credit].flatMap(([id, held]): (Listed & { held: bigint })[] =>
    group === undefined || group === `${id}:${s.base}`
      ? [{ id, at: s.now, value: held, held }]
      : [],
  );
  // They are all of now, so the page goes by the patient's id alone.
  const page = pageOfList(
    list.map((r) => ({ ...r, at: new Date(0) })),
    cursor,
  );
  const { names } = await patientNames(
    tx,
    who,
    page.items.map((r) => r.id),
  );
  const branchId = s.branches[0]?.id ?? '';
  const links = await readableLinks(
    tx,
    who,
    page.items.map((r) => ({ branchId, patientId: r.id, link: { kind: 'patient', id: r.id } })),
  );
  return rowsAnswer(
    page,
    [column('patient', 'text'), column('amount', 'money')],
    page.items.map((r, i) => ({
      id: r.id,
      at: s.now.toISOString(),
      cells: [textCell(names.get(r.id)), { money: money(s.base, r.held) }],
      own: money(s.base, r.held),
      link: links[i] ?? null,
      installment: null,
    })),
    s.totals ? { money: money(s.base, page.sum) } : null,
  );
}
