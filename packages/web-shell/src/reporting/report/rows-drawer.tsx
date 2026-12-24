// The rows behind a figure (slice A-12-05; drawing `A12Report`, state `rows`; spec A-12 criteria 5,
// 12, 52): their count and total as the server gives them, then each document with its day and its
// original amount. A row the reader may open is a control; the others are text. What a row opens
// stands in the drawer's place and leads back to it.
import {
  Button,
  Callout,
  Drawer,
  DrawerContent,
  EmptyState,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { AppointmentDrawer } from '../../appointments/detail/detail-drawer.tsx';
import { useIsPhone } from '../../auth/media.ts';
import { PhotoViewer } from '../../billing/drawer/photo-dialogs.tsx';
import { InvoiceDrawer } from '../../billing/invoice/drawer.tsx';
import { useBillingPrint } from '../../billing/print/use-print.tsx';
import { type ReportRow, useReportRows } from '../data.ts';
import type { ReportQuery } from '../filters.ts';
import {
  type Cell,
  cellText,
  countText,
  dayIn,
  dayText,
  moneyText,
  type Report,
  type Words,
} from '../format.ts';
import { type ReportsPlace, useWords } from '../frame.tsx';
import { codeText } from '../text.ts';
import { ReceiptDialog } from './receipt-dialog.tsx';

export interface OpenedRows {
  rowsKey: string;
  title: string;
}

type Link = NonNullable<ReportRow['link']>;

const PAGE = 50;

/** A row's cells by their column. */
type Cells = Readonly<Record<string, Cell | undefined>>;

const nameOf = (cells: Cells): string | undefined =>
  [cells['patient'], cells['category'], cells['cashier']].find((c) => c?.text)?.text;

/** Figures whose rows are receipts: one the reader may not open has no link to say it. */
const OF_RECEIPTS: ReadonlySet<string> = new Set(['collected', 'received', 'rounding', 'rateGain']);

/** «إيصال 2026-000012 · 05/11/2026 · د. سامر · الشهباء». */
function detailsOf(
  { text }: Words,
  report: Report,
  row: ReportRow,
  cells: Cells,
  figure: string,
): string {
  const { number, note, doctor, branch, since, days, dueDate, status } = cells;
  const kind = row.link?.kind ?? (OF_RECEIPTS.has(figure) ? 'receipt' : 'invoice');
  const named = kind === 'receipt' ? 'rowReceipt' : 'rowInvoice';
  const count = days?.count;
  return [
    number?.text === undefined ? undefined : text(named, { n: number.text }),
    note?.text,
    since?.date === undefined ? undefined : text('rowSince', { day: dayText(since.date) }),
    count === undefined ? undefined : text('rowDays', { count, n: countText(count) }),
    dueDate?.date === undefined ? undefined : text('rowDue', { day: dayText(dueDate.date) }),
    // The day of the document itself, unless one above says it; what is owed now has none.
    since === undefined && dueDate === undefined && report.filters.from !== null
      ? dayText(dayIn(row.at, report.timeZone))
      : undefined,
    doctor?.text,
    branch?.text,
    status?.code === undefined ? undefined : codeText(text, status.code),
  ]
    .filter((part) => part !== undefined && part !== '')
    .join(' · ');
}

function Row({
  report,
  row,
  cells,
  figure,
  onOpen,
}: {
  report: Report;
  row: ReportRow;
  cells: Cells;
  /** The figure the rows are of. */
  figure: string;
  onOpen: ((link: Link) => void) | null;
}) {
  const words = useWords();
  const { text } = words;
  const { link, own } = row;
  const name = nameOf(cells) ?? text('noName');
  const amount = cells['amount'] ?? cells['difference'];
  const money = amount?.money;
  const original =
    own !== null && (money?.currency !== own.currency || money.minor !== own.minor) ? own : null;
  return (
    <li className="flex items-start justify-between gap-4 border-b border-border-default py-3 last:border-b-0">
      <span className="flex min-w-0 flex-col items-start gap-1">
        {link !== null && onOpen !== null ? (
          <Button
            size="sm"
            variant="ghost"
            className="-ms-3 max-w-full justify-start text-start whitespace-normal"
            onClick={() => {
              onOpen(link);
            }}
          >
            {name}
          </Button>
        ) : (
          <span className="text-body leading-body font-medium">{name}</span>
        )}
        <span className="text-caption leading-body text-text-muted tabular-nums">
          {detailsOf(words, report, row, cells, figure)}
        </span>
      </span>
      {(money !== undefined || original !== null) && (
        <span className="flex shrink-0 flex-col items-end gap-1 pt-1 tabular-nums">
          {money !== undefined && <span className="text-data">{moneyText(words, money)}</span>}
          {original !== null && (
            <span className="text-caption text-text-muted">{moneyText(words, original)}</span>
          )}
        </span>
      )}
    </li>
  );
}

export function RowsDrawer({
  place,
  report,
  query,
  opened: { rowsKey, title },
  onClose,
}: {
  place: ReportsPlace;
  report: Report;
  /** What the report was asked with. */
  query: ReportQuery;
  opened: OpenedRows;
  onClose: () => void;
}) {
  const words = useWords();
  const { text } = words;
  const phone = useIsPhone();
  const navigate = useNavigate();
  const prints = useBillingPrint();
  const [link, setLink] = useState<(Link & { branch?: string | undefined }) | null>(null);
  const [zFailed, setZFailed] = useState(false);
  const { tenantId, session, branches, access } = place;
  const rows = useReportRows(tenantId, report.key, query, rowsKey);
  const pages = rows.data?.pages ?? [];
  const [first] = pages;
  const back = () => {
    setLink(null);
  };

  if (link?.kind === 'invoice')
    return (
      <InvoiceDrawer
        tenantId={tenantId}
        session={session}
        target={{ kind: 'read', invoiceId: link.id }}
        onClose={back}
      />
    );
  if (link?.kind === 'receipt')
    return (
      <ReceiptDialog
        place={place}
        id={link.id}
        zone={report.timeZone}
        onInvoice={(id) => {
          setLink({ kind: 'invoice', id });
        }}
        onClose={back}
      />
    );
  if (link?.kind === 'expense') return <PhotoViewer move={{ id: link.id }} onClose={back} />;
  if (link?.kind === 'appointment')
    return (
      <AppointmentDrawer
        // Where another appointment would be booked from it.
        branchId={
          branches.find((b) => b.name === link.branch)?.id ??
          session.branchId ??
          branches[0]?.id ??
          ''
        }
        id={link.id}
        zone={report.timeZone}
        onClose={back}
      />
    );

  const open = (to: Link, cells: Cells) => {
    if (to.kind === 'patient') void navigate({ to: '/patients/$id', params: { id: to.id } });
    else if (to.kind === 'session') {
      setZFailed(false);
      void prints.z(to.id, '80').then((printed) => {
        setZFailed(!printed);
      });
    } else setLink({ ...to, branch: cells['branch']?.text });
  };
  const { from, to } = report.filters;
  const items = pages.flatMap((page) =>
    page.items.map((row) => ({
      row,
      cells: Object.fromEntries(page.columns.map((c, at) => [c.key, row.cells[at]])),
    })),
  );
  const left = (first?.count ?? 0) - items.length;
  return (
    <Drawer
      open
      side={phone ? 'bottom' : 'end'}
      size="wide"
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DrawerContent
        title={title}
        description={
          from === null || to === null
            ? text('rowsNow')
            : text('rowsRange', { from: dayText(from), to: dayText(to) })
        }
        closeLabel={text('close')}
        data-testid="report-rows"
      >
        <div className="flex flex-col gap-3">
          {first === undefined ? (
            rows.isError ? (
              <EmptyState
                icon="warning"
                headingLevel={3}
                title={text('rowsErrorTitle')}
                description={text('rowsErrorText')}
                actions={
                  <Button variant="primary" onClick={() => void rows.refetch()}>
                    {text('retry')}
                  </Button>
                }
              />
            ) : (
              <SkeletonGroup label={text('loading')}>
                <SkeletonText lines={8} />
              </SkeletonGroup>
            )
          ) : (
            <>
              <p className="m-0 flex flex-wrap items-baseline justify-between gap-3 rounded-control bg-bg-surface-raised px-4 py-3 text-data leading-body tabular-nums">
                <span>
                  {text(first.total?.money ? 'rowsTotal' : 'rowsCount', {
                    count: first.count,
                    n: countText(first.count),
                  })}
                </span>
                {first.total?.money && (
                  <b className="text-body leading-heading font-bold">
                    {cellText(words, first.total)}
                  </b>
                )}
              </p>
              {items.some(({ cells }) => cells['amount']?.money?.minor.startsWith('-')) && (
                <p className="m-0 text-caption leading-body text-text-muted">
                  {text('rowsRefunds')}
                </p>
              )}
              {zFailed && <Callout tone="danger">{text('sessionsZFailed')}</Callout>}
              {items.length === 0 ? (
                <p className="m-0 text-data leading-body text-text-muted">{text('rowsEmpty')}</p>
              ) : (
                <ul className="m-0 flex list-none flex-col p-0">
                  {items.map(({ row, cells }) => (
                    <Row
                      key={`${row.id}:${row.own?.currency ?? ''}`}
                      report={report}
                      row={row}
                      cells={cells}
                      figure={rowsKey.split(':')[0] ?? ''}
                      onOpen={
                        // A support session prints nothing and is given no photo's link.
                        access.support && ['session', 'expense'].includes(row.link?.kind ?? '')
                          ? null
                          : (to) => {
                              open(to, cells);
                            }
                      }
                    />
                  ))}
                </ul>
              )}
              {rows.isFetchNextPageError && (
                <Callout tone="warning">{text('rowsMoreFailed')}</Callout>
              )}
              {rows.hasNextPage && (
                <Button
                  variant="secondary"
                  loading={rows.isFetchingNextPage}
                  onClick={() => void rows.fetchNextPage()}
                >
                  {text('rowsMore', {
                    n: countText(Math.min(PAGE, left)),
                    all: countText(left),
                  })}
                </Button>
              )}
            </>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
