// The rows behind a figure or a group of the event reports (spec A-12 criteria 5, 25, 26, 52; slice
// A-12-02): the documents of its events, oldest first, whose sum is the figure. Names only of the
// page asked for; no clinical field.
import {
  REPORT_LIMITS,
  type ReportCell,
  type ReportColumn,
  type ReportKey,
  type ReportLink,
  type ReportRows,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { bookedCharts } from '../patients/index.ts';
import { EVENT_REPORTS, groupingOf, isEventReport } from './event-reports.ts';
import { type EventRow, pageOf } from './events.ts';
import {
  branchNames,
  categoryNames,
  doctorNames,
  invoiceNumbers,
  receiptNumbers,
  withPhotos,
} from './names.ts';
import { cellOf, column, money } from './report-parts.ts';
import type { ReportScope, Who } from './report-scope.ts';
import {
  afterOf,
  amountCell,
  cursorOf,
  readableLinks,
  rowsAnswer,
  rowsKeyOf,
  textCell,
} from './row-parts.ts';

interface Names {
  patients: ReadonlyMap<string, { displayName: string }>;
  doctors: ReadonlyMap<string, string>;
  branches: ReadonlyMap<string, string>;
  categories: ReadonlyMap<string, string>;
  numbers: ReadonlyMap<string, string>;
  photos: ReadonlySet<string>;
}

const idsOf = (rows: readonly EventRow[], doc: string): string[] =>
  rows.flatMap((r) => (r.doc === doc ? [r.id] : []));

async function namesOf(tx: Tx, s: ReportScope, rows: readonly EventRow[]): Promise<Names> {
  const ids = (of: (r: EventRow) => string | null) => rows.map(of).filter((id) => id !== null);
  return {
    patients: await bookedCharts(
      tx,
      ids((r) => r.patientId),
    ),
    doctors: await doctorNames(
      tx,
      ids((r) => r.doctorId),
    ),
    branches: branchNames(s),
    categories: await categoryNames(
      tx,
      ids((r) => r.categoryId),
    ),
    numbers: new Map([
      ...(await invoiceNumbers(tx, idsOf(rows, 'invoice'))),
      ...(await receiptNumbers(tx, idsOf(rows, 'receipt'))),
    ]),
    photos: await withPhotos(tx, idsOf(rows, 'expense')),
  };
}

type Shown = [ReportColumn, (r: EventRow, n: Names, s: ReportScope) => ReportCell];

const PATIENT: Shown = [
  column('patient', 'text'),
  (r, n) => textCell(n.patients.get(r.patientId ?? '')?.displayName),
];
const DOCTOR: Shown = [
  column('doctor', 'text'),
  (r, n) => textCell(n.doctors.get(r.doctorId ?? '')),
];
const BRANCH: Shown = [column('branch', 'text'), (r, n) => textCell(n.branches.get(r.branchId))];
const NUMBER: Shown = [column('number', 'text'), (r, n) => textCell(n.numbers.get(r.id))];
const AMOUNT: Shown = [column('amount', 'money'), (r, _n, s) => amountCell(s, r.value)];

const SHOWN: Readonly<Partial<Record<ReportKey, Shown[]>>> = {
  revenue: [PATIENT, NUMBER, BRANCH, AMOUNT],
  rounding: [PATIENT, NUMBER, BRANCH, AMOUNT],
  expenses: [
    [column('category', 'text'), (r, n) => textCell(n.categories.get(r.categoryId ?? ''))],
    [column('note', 'text'), (r) => textCell(r.note)],
    BRANCH,
    [column('photo', 'code'), (r, n) => (n.photos.has(r.id) ? { code: 'photo' } : {})],
    AMOUNT,
  ],
  appointments: [
    PATIENT,
    DOCTOR,
    BRANCH,
    // The status, or why it was cancelled.
    [column('status', 'code'), (r) => (r.note ? { code: r.note } : {})],
  ],
  new_patients: [PATIENT, BRANCH],
  follow_ups: [PATIENT, DOCTOR, BRANCH],
};

function linkOf(r: EventRow, n: Names): ReportLink | null {
  if (r.doc === 'invoice' || r.doc === 'receipt' || r.doc === 'appointment') {
    return { kind: r.doc, id: r.id };
  }
  if (r.doc === 'expense') return n.photos.has(r.id) ? { kind: 'expense', id: r.id } : null;
  // A new chart, or the patient whose follow-up nobody booked.
  return r.patientId ? { kind: 'patient', id: r.patientId } : null;
}

export async function eventRows(
  tx: Tx,
  who: Who,
  s: ReportScope,
  asked: { rowsKey: string; cursor?: string | undefined },
): Promise<ReportRows> {
  if (!isEventReport(s.key)) throw new Error('not a report made of events');
  const def = EVENT_REPORTS[s.key];
  const { kind, group } = rowsKeyOf(asked.rowsKey, def.figures(s));
  const page = await pageOf(tx, s, def.events(s), {
    kind,
    by: groupingOf(s),
    group,
    after: afterOf(asked.cursor),
    limit: REPORT_LIMITS.rowsPage,
  });
  const names = await namesOf(tx, s, page.rows);
  const shown = SHOWN[s.key] ?? [];
  const links = await readableLinks(
    tx,
    who,
    page.rows.map((r) => ({ ...r, link: linkOf(r, names) })),
  );
  const last = page.rows.at(-1);
  return rowsAnswer(
    {
      count: page.count,
      nextCursor:
        page.more && last
          ? cursorOf({ us: last.us, id: last.id, currency: last.currency ?? '' })
          : null,
    },
    shown.map(([c]) => c),
    page.rows.map((r, i) => ({
      id: [r.id, r.us, r.currency].filter((x) => x !== null).join(':'),
      at: r.at.toISOString(),
      cells: shown.map(([, cell]) => cell(r, names, s)),
      own: r.currency !== null && r.own !== null ? money(r.currency, r.own) : null,
      link: links[i] ?? null,
      installment: null,
    })),
    cellOf(s, def.type, def.type === 'money' ? page.total : BigInt(page.count)),
  );
}
