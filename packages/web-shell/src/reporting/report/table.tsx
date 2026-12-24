// A report's groups in a table (slice A-12-05; drawing `A12Report`; spec A-12 criteria 5, 12, 13):
// each figure opens its rows, and the last line is the server's figures again, never a sum made
// here. A list in several currencies has no total: its converted ones stand above it.
import type { ReportingKey } from '@shifa/i18n';
import { ReportTable, type ReportTableCell } from '@shifa/ui';
import { Panel } from '../../clinical/panel.tsx';
import {
  type Cell,
  cellText,
  countText,
  type Group,
  groupText,
  isNothing,
  NONE,
  type Report,
} from '../format.ts';
import { useWords } from '../frame.tsx';
import { codeText, GROUP_WORD, labelOf, REPORT_WORDS } from '../text.ts';
import type { OpenRows } from './tiles.tsx';

export function GroupsTable({ report, onOpen }: { report: Report; onOpen: OpenRows }) {
  const words = useWords();
  const { text } = words;
  const { key, columns, groups, figures, filters, rowCount } = report;
  const { groupBy } = filters;
  const owed = key === 'receivables';
  const head: ReportingKey = groupBy
    ? GROUP_WORD[groupBy]
    : key === 'rounding'
      ? 'groupCurrency'
      : 'patient';
  const title = groupBy
    ? text('titleBy', { title: text(REPORT_WORDS[key].title), by: text(GROUP_WORD[groupBy]) })
    : key === 'rounding'
      ? text('titleBy', { title: text(REPORT_WORDS[key].title), by: text('groupCurrency') })
      : text(REPORT_WORDS[key].title);
  const cellOf = (group: Group, cell: Cell | undefined, at: number): ReportTableCell => {
    const column = columns[at];
    if (!column || !cell || isNothing(cell)) {
      // No debt of that age is no figure to read.
      return { text: owed ? NONE : cellText(words, cell), tone: 'muted' };
    }
    return {
      text: cellText(words, cell),
      ...(owed && column.key === 'total' ? { tone: 'strong' as const } : {}),
      ...(column.rows
        ? {
            onOpen: () => {
              onOpen(
                `${column.key}:${group.key}`,
                [labelOf(text, column.key), groupText(words, report, group)].join(' · '),
              );
            },
          }
        : {}),
    };
  };
  const totals = new Map(figures.map((f) => [f.key, f]));
  // Of a cut table too: the figures are of all there is.
  const total =
    owed || figures.length === 0
      ? undefined
      : {
          label: text('tableTotal'),
          cells: columns.map(
            (c): ReportTableCell => ({
              text: cellText(words, totals.get(c.key)?.value),
              tone: 'strong',
            }),
          ),
        };
  return (
    <Panel title={title} titleHidden>
      <ReportTable
        // Another grouping starts from its first rows again.
        key={groupBy ?? key}
        caption={title}
        columns={[text(head), ...columns.map((c) => labelOf(text, c.key))]}
        rows={groups.map((g) => ({
          key: g.key,
          label: groupText(words, report, g),
          cells: columns.map((_, at) => cellOf(g, g.values[at], at)),
        }))}
        total={total}
        note={
          rowCount > groups.length
            ? text('cutText', { shown: countText(groups.length), all: countText(rowCount) })
            : owed
              ? text(figures.length > 0 ? 'receivablesNote' : 'receivablesNotePlain')
              : undefined
        }
      />
    </Panel>
  );
}

/** Attendance by weekday, or by how far ahead it was booked (criterion 57): counts without rows. */
export function BreakdownTable({ report, by }: { report: Report; by: 'weekday' | 'lead' }) {
  const words = useWords();
  const { text } = words;
  const head = text(by === 'weekday' ? 'byWeekday' : 'byLeadTime');
  const title = text('titleBy', { title: text('noShowRate'), by: head });
  const keys = ['booked', 'seen', 'cancelled', 'noShow'] as const;
  return (
    <Panel title={title}>
      <ReportTable
        caption={title}
        columns={[head, ...[...keys, 'noShowRate'].map((k) => labelOf(text, k))]}
        rows={(by === 'weekday' ? report.byWeekday : report.byLeadTime).map((b) => ({
          key: b.key,
          label: codeText(text, b.key),
          cells: [
            ...keys.map((k) => ({ text: countText(b[k]) })),
            {
              text: b.noShowRate === null ? NONE : text('percent', { n: b.noShowRate }),
              tone: 'strong' as const,
            },
          ],
        }))}
      />
    </Panel>
  );
}
