// Report table (A-12-05), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A12SheetComponents): a report's groups with their figures; an underlined
// figure opens the rows behind it. On a phone every row is a card that names each figure. A long
// table shows its first rows and a button for the rest; the total stands under them all. The total
// comes from the screen: the table adds nothing.
import { type ReactNode, useState } from 'react';
import { Button } from '../button/button.tsx';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';

export type ReportCellTone = 'muted' | 'strong' | 'warning';

export interface ReportTableCell {
  /** The figure as it is read; «—» when there is none (left out of a phone's card). */
  text: string;
  /** A small line under it: the amount in its own currency. */
  sub?: string | undefined;
  tone?: ReportCellTone | undefined;
  /** Opens the rows behind the figure. */
  onOpen?: (() => void) | undefined;
  /** In place of the text: a badge, a button. The text still names it in a phone's card rule. */
  content?: ReactNode;
}

export interface ReportTableRow {
  key: string;
  label: string;
  /** Under the name: a branch, a phone, the last call. */
  sub?: ReactNode;
  badge?: ReactNode;
  /** One per column after the first. */
  cells: readonly ReportTableCell[];
}

export interface ReportTableProps {
  /** What the table lists, for screen readers. */
  caption: string;
  /** The first names the rows, the others the figures. */
  columns: readonly string[];
  rows: readonly ReportTableRow[];
  /** The server's total, under the rows. */
  total?: { label: string; cells: readonly ReportTableCell[] } | undefined;
  /** A line under the table. */
  note?: string | undefined;
  /** Rows shown before «أظهر الباقي»; a few more than this show at once. */
  cap?: number | undefined;
  className?: string | undefined;
}

const NONE = '—';
/** A button that shows three rows is not worth a press. */
const SLACK = 3;
const REST = {
  rtl: (n: string) => `أظهر الباقي (${n})`,
  ltr: (n: string) => `Show the rest (${n})`,
};

const TONE: Record<ReportCellTone, string> = {
  muted: 'text-text-muted',
  strong: 'font-semibold',
  warning: 'font-semibold text-status-warning-fg',
};
const FIGURE =
  'cursor-pointer rounded-mark text-brand-primary underline decoration-1 underline-offset-4 outline-none hover:text-brand-primary-hover hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus max-lg:min-h-6 max-md:min-h-(--shifa-size-control-lg)';
const CELL = 'p-3 text-start align-top max-md:block max-md:min-w-0 max-md:p-0';
const CARD =
  'max-md:grid max-md:grid-cols-2 max-md:gap-x-3 max-md:gap-y-2 max-md:rounded-control max-md:border max-md:border-border-default max-md:p-3';
const GROUP = 'max-md:flex max-md:flex-col max-md:gap-3';

export function ReportTable({
  caption,
  columns,
  rows,
  total,
  note,
  cap = 12,
  className,
}: ReportTableProps) {
  const dir = useDirection();
  const [all, setAll] = useState(false);
  const cut = !all && rows.length > cap + SLACK;
  const shown = cut ? rows.slice(0, cap) : rows;
  // Roles are written out: on a phone the rows are cards, and a table laid out as anything but a
  // table loses its own.
  return (
    <div
      data-slot="report-table"
      className={cn('flex min-w-0 flex-col gap-3 font-ui text-text-default', className)}
    >
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a table wider than its place is scrolled by keyboard too */}
      <div
        role="group"
        aria-label={caption}
        tabIndex={0}
        className="overflow-x-auto rounded-mark outline-none focus-visible:outline-2 focus-visible:outline-border-focus max-md:overflow-visible"
      >
        {/* biome-ignore lint/a11y/noRedundantRoles: see above */}
        <table
          role="table"
          aria-label={caption}
          className="w-full border-collapse text-data leading-body tabular-nums max-md:block"
        >
          {/* biome-ignore lint/a11y/noRedundantRoles: see above */}
          <thead role="rowgroup" className="max-md:sr-only">
            {/* biome-ignore lint/a11y/noRedundantRoles: see above */}
            <tr role="row" className="border-b border-border-default">
              {columns.map((name) => (
                // biome-ignore lint/a11y/noRedundantRoles: see above
                <th
                  key={name}
                  role="columnheader"
                  scope="col"
                  className="p-3 text-start text-caption leading-body font-medium whitespace-nowrap text-text-muted"
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          {/* biome-ignore lint/a11y/noRedundantRoles: see above */}
          <tbody role="rowgroup" className={GROUP}>
            {shown.map((row) => (
              // biome-ignore lint/a11y/noRedundantRoles: see above
              <tr
                key={row.key}
                role="row"
                className={cn('border-b border-border-default hover:bg-selection-subtle', CARD)}
              >
                <RowHead label={row.label} sub={row.sub} badge={row.badge} />
                <Cells columns={columns} cells={row.cells} row={row.label} />
              </tr>
            ))}
          </tbody>
          {total !== undefined && (
            // biome-ignore lint/a11y/noRedundantRoles: see above
            <tfoot role="rowgroup" className={cn(GROUP, 'max-md:mt-3')}>
              {/* biome-ignore lint/a11y/noRedundantRoles: see above */}
              <tr
                role="row"
                className={cn(
                  'border-t-2 border-border-strong font-semibold max-md:bg-bg-surface-raised',
                  CARD,
                )}
              >
                <RowHead label={total.label} strong />
                <Cells columns={columns} cells={total.cells} row={total.label} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {cut && (
        <div>
          <Button
            size="sm"
            onClick={() => {
              setAll(true);
            }}
          >
            {REST[dir](String(rows.length - cap))}
          </Button>
        </div>
      )}
      {note !== undefined && (
        <p className="m-0 text-caption leading-body text-text-muted">{note}</p>
      )}
    </div>
  );
}

function RowHead({
  label,
  sub,
  badge,
  strong = false,
}: {
  label: string;
  sub?: ReactNode;
  badge?: ReactNode;
  strong?: boolean;
}) {
  return (
    // biome-ignore lint/a11y/noRedundantRoles: a phone's card is no table cell
    <th
      role="rowheader"
      scope="row"
      className={cn(
        CELL,
        'min-w-(--shifa-width-37-5) max-md:col-span-full',
        strong ? 'font-semibold' : 'font-medium',
      )}
    >
      <span className="inline-flex flex-wrap items-center gap-2">
        {label}
        {badge}
      </span>
      {sub !== undefined && sub !== null && (
        <span className="block text-caption leading-body font-regular text-text-muted">{sub}</span>
      )}
    </th>
  );
}

function Cells({
  columns,
  cells,
  row,
}: {
  columns: readonly string[];
  cells: readonly ReportTableCell[];
  row: string;
}) {
  return cells.map((cell, at) => {
    const column = columns[at + 1] ?? '';
    return (
      // biome-ignore lint/a11y/noRedundantRoles: a phone's card is no table cell
      <td
        key={column}
        role="cell"
        className={cn(
          CELL,
          'whitespace-nowrap max-md:whitespace-normal',
          cell.text === NONE && cell.content === undefined && 'max-md:hidden',
          cell.tone !== undefined && TONE[cell.tone],
        )}
      >
        <span
          aria-hidden="true"
          className="hidden text-caption leading-body font-regular text-text-muted max-md:block"
        >
          {column}
        </span>
        {cell.content ??
          (cell.onOpen === undefined ? (
            cell.text
          ) : (
            <button
              type="button"
              aria-label={`${column}، ${row}: ${cell.text}`}
              onClick={cell.onOpen}
              className={cn(
                FIGURE,
                cell.tone === 'warning' && 'text-status-warning-fg hover:text-status-warning-fg',
              )}
            >
              {cell.text}
            </button>
          ))}
        {cell.sub !== undefined && (
          <span className="block text-caption leading-body font-regular whitespace-normal text-text-muted">
            {cell.sub}
          </span>
        )}
      </td>
    );
  });
}
