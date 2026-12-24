// A report's picture (slice A-12-05; drawing `A12Report`; spec A-12 criterion 14): the groups as
// bars, or the days (the months, of a long period) across. Every written figure is the server's; the
// amounts here only set lengths. A bar opens the rows its figure opens.
import { ReportChart, type ReportChartItem } from '@shifa/ui';
import { useIsTouch } from '../../auth/media.ts';
import { Panel } from '../../clinical/panel.tsx';
import {
  cellText,
  countText,
  type Group,
  groupText,
  isByMonth,
  isNothing,
  pointText,
  type Report,
  sizeOf,
} from '../format.ts';
import { useWords } from '../frame.tsx';
import { GROUP_WORD, labelOf, REPORT_WORDS, type ReportKey } from '../text.ts';
import type { OpenRows } from './tiles.tsx';

/** The one or two columns drawn, the filled one last. */
const DRAWN: Partial<Record<ReportKey, readonly string[]>> = {
  revenue: ['issued', 'collected'],
  expenses: ['expenses'],
  appointments: ['noShowRate'],
  new_patients: ['registered', 'returning'],
  follow_ups: ['attended', 'missed'],
};
const AGES = ['d0_30', 'd31_60', 'd61_90', 'd91_more'] as const;
/** More bars than this are the table's. */
const MOST_BARS = 12;

function titleOf({ text }: ReturnType<typeof useWords>, report: Report): string {
  const { groupBy } = report.filters;
  const title = text(report.key === 'appointments' ? 'noShowRate' : REPORT_WORDS[report.key].title);
  return groupBy === null ? title : text('titleBy', { title, by: text(GROUP_WORD[groupBy]) });
}

function Ages({ report, onOpen }: { report: Report; onOpen: OpenRows }) {
  const words = useWords();
  const { text } = words;
  const ages = AGES.flatMap((age) => report.figures.filter((f) => f.key === age));
  if (ages.length === 0 || ages.every((f) => isNothing(f.value))) return null;
  return (
    <Panel title={text('agesChart')}>
      <ReportChart
        aria-label={text('agesChart')}
        kind="bars"
        series={[text('amount')]}
        items={ages.map((f) => ({
          key: f.key,
          label: labelOf(text, f.key),
          values: [
            {
              amount: sizeOf(f.value),
              text: cellText(words, f.value),
              rows: f.rowsKey !== null && !isNothing(f.value),
            },
          ],
        }))}
        onOpen={(key) => {
          const age = ages.find((f) => f.key === key);
          if (age?.rowsKey) onOpen(age.rowsKey, labelOf(text, key));
        }}
      />
    </Panel>
  );
}

function OverTime({ report, onOpen }: { report: Report; onOpen: OpenRows }) {
  const words = useWords();
  const { text } = words;
  const touch = useIsTouch();
  const { series, seriesKeys } = report;
  const title = titleOf(words, report);
  // A point opens its rows only when it is one of the report's own groups.
  const opens = report.filters.groupBy === (isByMonth(report) ? 'month' : 'day');
  const keyOf = (day: string) => (isByMonth(report) ? day.slice(0, 7) : day);
  const cells = series.flatMap((p) => p.values);
  const top = cells.reduce<(typeof cells)[number] | undefined>(
    (most, cell) => (sizeOf(cell) > sizeOf(most) ? cell : most),
    undefined,
  );
  return (
    <Panel title={title}>
      <ReportChart
        aria-label={title}
        kind="time"
        series={seriesKeys.map((k) => labelOf(text, k))}
        topLabel={top && cellText(words, top)}
        hint={opens ? text(touch ? 'chartHintTouch' : 'chartHint') : undefined}
        items={series.map((point) => ({
          key: point.day,
          label: pointText(report, point.day),
          values: point.values.map((v) => ({
            amount: sizeOf(v),
            text: cellText(words, v),
            rows: opens && !isNothing(v),
          })),
        }))}
        onOpen={(day, at) => {
          const name = seriesKeys[at];
          if (name === undefined) return;
          onOpen(
            `${name}:${keyOf(day)}`,
            [labelOf(text, name), pointText(report, day)].join(' · '),
          );
        }}
      />
    </Panel>
  );
}

export function Chart({ report, onOpen }: { report: Report; onOpen: OpenRows }) {
  const words = useWords();
  const { text } = words;
  const { key, columns, groups, filters, series } = report;
  if (key === 'receivables') return <Ages report={report} onOpen={onOpen} />;
  const drawn = DRAWN[key];
  if (drawn === undefined || groups.length === 0) return null;
  const dated = filters.groupBy === 'day' || (filters.groupBy === 'month' && isByMonth(report));
  if (dated && series.length > 1) return <OverTime report={report} onOpen={onOpen} />;
  const cellOf = (group: Group, column: string) =>
    group.values[columns.findIndex((c) => c.key === column)];
  const rated = key === 'appointments';
  const itemOf = (group: Group): ReportChartItem => ({
    key: group.key,
    label: groupText(words, report, group),
    values: drawn.map((column) => {
      const cell = cellOf(group, column);
      const missed = rated ? cellOf(group, 'noShow') : cell;
      return {
        amount: sizeOf(cell),
        text:
          rated && cell?.percent !== undefined
            ? text('rateOf', { rate: cellText(words, cell), n: cellText(words, missed) })
            : cellText(words, cell),
        rows: !isNothing(missed),
      };
    }),
  });
  const title = titleOf(words, report);
  return (
    <Panel
      title={title}
      {...(groups.length > MOST_BARS
        ? {
            caption: text('chartTop', {
              n: countText(MOST_BARS),
              all: countText(report.rowCount),
            }),
          }
        : {})}
    >
      <ReportChart
        aria-label={title}
        kind="bars"
        series={drawn.map((k) => labelOf(text, k))}
        items={groups.slice(0, MOST_BARS).map(itemOf)}
        onOpen={(group, at) => {
          const column = rated ? 'noShow' : drawn[at];
          const found = groups.find((g) => g.key === group);
          if (column === undefined || !found) return;
          onOpen(
            `${column}:${group}`,
            [labelOf(text, column), groupText(words, report, found)].join(' · '),
          );
        }}
      />
    </Panel>
  );
}
