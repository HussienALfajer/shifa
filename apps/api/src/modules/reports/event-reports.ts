// The seven reports made of events (slice A-12-02): which events, figures, series and columns each
// has, and the answer built from their sums. A figure, a group and a point of the series are sums of
// the same events, so no total here can differ from its rows.
import type {
  Report,
  ReportCell,
  ReportFigure,
  ReportGroup,
  ReportKey,
  ReportPoint,
  ReportReconciliation,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { CURRENCIES, type Currency } from '@shifa/money';
import type { SQL } from 'drizzle-orm';
import {
  appointmentEvents,
  attendance,
  followUpEvents,
  noShowRate,
  patientEvents,
} from './activity-events.ts';
import { type Grouping, type Sum, sumsOf } from './events.ts';
import { expenseEvents, roundingEvents } from './money-events.ts';
import { groupLabels } from './names.ts';
import { bucketsOf } from './periods.ts';
import { addTo, cellOf, column, figureOf, frameOf, money, ownOf } from './report-parts.ts';
import type { ReportScope } from './report-scope.ts';
import { revenueEvents } from './revenue-events.ts';

type EventKey = Exclude<ReportKey, 'receivables' | 'installments' | 'sessions'>;

interface EventReport {
  events: (s: ReportScope) => SQL;
  type: 'money' | 'count';
  /** The figures' keys, each a kind of event, the first the report's columns too. */
  figures: (s: ReportScope) => string[];
  /** What the home's card shows, unless `card` names another; what a group opens. */
  main: string;
  card?: string;
  series: string[];
  /** What the groups are ordered by, largest first. */
  order: string;
}

const always =
  (...keys: string[]) =>
  () =>
    keys;

export const EVENT_REPORTS: Readonly<Record<EventKey, EventReport>> = {
  revenue: {
    events: revenueEvents,
    type: 'money',
    // What was received belongs to receipts, not to a doctor's lines.
    figures: (s) => [
      'issued',
      'collected',
      'discounts',
      'voided',
      ...(s.memberIds.length === 0 ? ['received'] : []),
    ],
    main: 'collected',
    series: ['issued', 'collected'],
    order: 'collected',
  },
  expenses: {
    events: expenseEvents,
    type: 'money',
    figures: always('expenses'),
    main: 'expenses',
    series: ['expenses'],
    order: 'expenses',
  },
  rounding: {
    events: roundingEvents,
    type: 'money',
    figures: always('rounding', 'rateGain'),
    main: 'rounding',
    series: ['rounding', 'rateGain'],
    order: 'rounding',
  },
  appointments: {
    events: appointmentEvents,
    type: 'count',
    figures: always('booked', 'seen', 'cancelled', 'noShow', 'walkIns'),
    main: 'seen',
    series: ['booked', 'seen'],
    order: 'booked',
  },
  new_patients: {
    events: patientEvents,
    type: 'count',
    figures: always('registered', 'firstVisits', 'returning'),
    main: 'registered',
    series: ['registered', 'returning'],
    order: 'registered',
  },
  follow_ups: {
    events: followUpEvents,
    type: 'count',
    figures: always('attended', 'coming', 'missed', 'cancelled', 'unbooked'),
    main: 'attended',
    // Who still waits for a date (drawing `A12Home`), not who came.
    card: 'unbooked',
    series: ['attended', 'missed'],
    order: 'attended',
  },
};

export const isEventReport = (key: ReportKey): key is EventKey => key in EVENT_REPORTS;

export const groupingOf = (s: ReportScope): Grouping =>
  s.key === 'rounding' ? 'currency' : s.groupBy;

const amountOf = (type: EventReport['type'], sum: Sum): bigint =>
  type === 'money' ? sum.value : BigInt(sum.count);

const total = (type: EventReport['type'], sums: readonly Sum[]): bigint =>
  sums.reduce((n, sum) => n + amountOf(type, sum), 0n);

function eventFigures(s: ReportScope, def: EventReport, sums: readonly Sum[]): ReportFigure[] {
  return def.figures(s).map((key) => {
    const mine = sums.filter((x) => x.kind === key);
    const own = new Map<Currency, bigint>();
    for (const x of mine) if (x.now && x.currency) addTo(own, x.currency, x.own);
    return figureOf(s, {
      key,
      type: def.type,
      value: total(
        def.type,
        mine.filter((x) => x.now),
      ),
      previous: total(
        def.type,
        mine.filter((x) => !x.now),
      ),
      own: ownOf(own),
    });
  });
}

/** The rate of those who did not come, beside its counts (criterion 23). */
function rateFigure(sums: readonly Sum[]): ReportFigure {
  const rate = (now: boolean): string | null => {
    const n = (kind: string) =>
      sums.reduce((c, x) => c + (x.now === now && x.kind === kind ? x.count : 0), 0);
    return noShowRate(n('seen'), n('noShow'));
  };
  const cell = (percent: string | null): ReportCell => (percent === null ? {} : { percent });
  const before = rate(false);
  return {
    key: 'noShowRate',
    value: cell(rate(true)),
    own: [],
    previous: before === null ? null : cell(before),
    changePct: null,
    rowsKey: null,
  };
}

function seriesOf(s: ReportScope, def: EventReport, sums: readonly Sum[]): ReportPoint[] {
  const points = new Map<string, bigint>();
  for (const x of sums) {
    if (x.now && x.bucket) addTo(points, `${x.kind}:${x.bucket}`, amountOf(def.type, x));
  }
  return bucketsOf(s.period).map((day) => ({
    day,
    values: def.series.map((kind) => cellOf(s, def.type, points.get(`${kind}:${day}`) ?? 0n)),
  }));
}

/** Money received beside what it became (criterion 9). */
function reconciliationOf(s: ReportScope, sums: readonly Sum[]): ReportReconciliation {
  const n = (kind: string) =>
    total(
      'money',
      sums.filter((x) => x.now && x.kind === kind),
    );
  const received = n('received');
  const parts = {
    collected: n('collected'),
    creditAdded: n('creditAdded'),
    creditUsed: n('creditUsed'),
    creditRefunded: n('creditRefunded'),
    rounding: n('rounding'),
  };
  const difference =
    received -
    (parts.collected +
      parts.creditAdded -
      parts.creditUsed -
      parts.creditRefunded +
      parts.rounding);
  const m = (minor: bigint) => money(s.currency, minor);
  return {
    received: m(received),
    collected: m(parts.collected),
    creditAdded: m(parts.creditAdded),
    creditUsed: m(parts.creditUsed),
    creditRefunded: m(parts.creditRefunded),
    rounding: m(parts.rounding),
    difference: m(difference),
    // Two receipts whose gaps cancel out are still wrong.
    ok: difference === 0n && !sums.some((x) => x.now && x.kind === 'gap'),
  };
}

function groupsOf(
  s: ReportScope,
  def: EventReport,
  sums: readonly Sum[],
  labels: ReadonlyMap<string, string>,
): Pick<Report, 'columns' | 'groups' | 'rowCount'> {
  const by = groupingOf(s);
  const keys = def
    .figures(s)
    .filter((k) => k !== 'received' || by === 'branch' || by === 'day' || by === 'month');
  const cells = new Map<string, bigint>();
  const found = new Set<string>();
  for (const x of sums) {
    if (!x.now || x.group === null || !keys.includes(x.kind)) continue;
    found.add(x.group);
    addTo(cells, `${x.kind}:${x.group}`, amountOf(def.type, x));
  }
  const at = (kind: string, group: string) => cells.get(`${kind}:${group}`) ?? 0n;
  const inOrder = by === 'day' || by === 'month';
  const sorted = [...found].sort((a, b) => {
    if (by === 'currency') {
      return CURRENCIES.indexOf(a as Currency) - CURRENCIES.indexOf(b as Currency);
    }
    const [x, y] = [at(def.order, a), at(def.order, b)];
    if (!inOrder && x !== y) return x > y ? -1 : 1;
    return a < b ? -1 : 1;
  });
  const rated = s.key === 'appointments';
  const main = keys.includes(def.main) ? def.main : (keys[0] ?? def.main);
  return {
    columns: [
      ...keys.map((k) => column(k, def.type, true)),
      ...(rated ? [column('noShowRate', 'percent')] : []),
    ],
    rowCount: sorted.length,
    groups: sorted.slice(0, s.limits.groups).map((key): ReportGroup => {
      const rate = rated ? noShowRate(Number(at('seen', key)), Number(at('noShow', key))) : null;
      return {
        key,
        label: labels.get(key) ?? null,
        values: [
          ...keys.map((k) => cellOf(s, def.type, at(k, key))),
          ...(rated ? [rate === null ? {} : { percent: rate }] : []),
        ],
        rowsKey: `${main}:${key}`,
        installment: null,
      };
    }),
  };
}

function unconvertedOf(s: ReportScope, def: EventReport, sums: readonly Sum[]) {
  if (def.type !== 'money') return [];
  return def.figures(s).flatMap((figure) =>
    CURRENCIES.flatMap((currency) => {
      const missed = sums.filter(
        (x) => x.now && x.kind === figure && x.currency === currency && x.missedCount > 0,
      );
      if (missed.length === 0) return [];
      return [
        {
          figure,
          amount: money(
            currency,
            missed.reduce((n, x) => n + x.missed, 0n),
          ),
          count: missed.reduce((n, x) => n + x.missedCount, 0),
        },
      ];
    }),
  );
}

export async function eventReport(tx: Tx, s: ReportScope, key: EventKey): Promise<Report> {
  const def = EVENT_REPORTS[key];
  const by = groupingOf(s);
  const sums = await sumsOf(tx, s, def.events(s), by);
  const groups = [...new Set(sums.flatMap((x) => (x.now && x.group ? [x.group] : [])))];
  const labels = await groupLabels(tx, s, by, groups);
  const activity = key === 'appointments';
  return {
    ...frameOf(s),
    figures: [...eventFigures(s, def, sums), ...(activity ? [rateFigure(sums)] : [])],
    seriesKeys: def.series,
    series: seriesOf(s, def, sums),
    ...groupsOf(s, def, sums, labels),
    unconverted: unconvertedOf(s, def, sums),
    reconciliation:
      key === 'revenue' && s.memberIds.length === 0 ? reconciliationOf(s, sums) : null,
    ...(activity ? await attendance(tx, s) : {}),
  };
}

/** The home's card of the report: its main figure and that figure's days. */
export async function eventCard(tx: Tx, s: ReportScope, key: EventKey) {
  const def = EVENT_REPORTS[key];
  const sums = await sumsOf(tx, s, def.events(s), null);
  const card = def.card ?? def.main;
  const one = { ...def, series: [card] };
  return {
    figure: eventFigures(s, def, sums).find((f) => f.key === card) ?? null,
    series: seriesOf(s, one, sums),
  };
}
