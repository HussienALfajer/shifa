// «متابعات لم تُحجز» (slice A-12-05; drawing `A12Report`, state `follow`; spec A-12 criterion 26): the
// patients nobody booked for after their visit, each a link to where they are booked. Nothing of
// what was written in the visit is here.
import { Button, Callout, ReportTable, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { Panel } from '../../clinical/panel.tsx';
import { useReportRows } from '../data.ts';
import type { ReportQuery } from '../filters.ts';
import { countText, dayIn, dayText, isNothing, NONE, type Report } from '../format.ts';
import { useReportingText } from '../text.ts';

const DAY_MS = 86_400_000;

export function Unbooked({
  tenantId,
  report,
  query,
  today,
}: {
  tenantId: string;
  report: Report;
  query: ReportQuery;
  today: string;
}) {
  const text = useReportingText();
  const figure = report.figures.find((f) => f.key === 'unbooked');
  const rowsKey = figure?.rowsKey ?? null;
  const some = rowsKey !== null && !isNothing(figure?.value);
  const rows = useReportRows(tenantId, report.key, query, rowsKey ?? '', some);
  if (!some) return null;
  const pages = rows.data?.pages;
  const title = text('unbookedTitle');
  return (
    <Panel title={title} caption={text('unbookedText')} data-testid="unbooked">
      {pages === undefined ? (
        rows.isError ? (
          <Callout
            tone="warning"
            title={text('rowsErrorTitle')}
            action={
              <Button size="sm" variant="secondary" onClick={() => void rows.refetch()}>
                {text('retry')}
              </Button>
            }
          >
            {text('rowsErrorText')}
          </Callout>
        ) : (
          <SkeletonGroup label={text('loading')}>
            <SkeletonText lines={4} />
          </SkeletonGroup>
        )
      ) : (
        <>
          <ReportTable
            caption={title}
            columns={[
              text('unbookedHead'),
              text('doctor'),
              text('branch'),
              text('unbookedDay'),
              text('unbookedState'),
            ]}
            rows={pages.flatMap((page) =>
              page.items.map((row) => {
                const cell = (key: string) =>
                  row.cells[page.columns.findIndex((c) => c.key === key)]?.text ?? NONE;
                const due = dayIn(row.at, report.timeZone);
                const count = Math.round((Date.parse(today) - Date.parse(due)) / DAY_MS);
                const name = cell('patient');
                return {
                  key: row.id,
                  label: name === NONE ? text('noName') : name,
                  ...(row.link?.kind === 'patient'
                    ? {
                        sub: (
                          <Link
                            to="/patients/$id"
                            params={{ id: row.link.id }}
                            className="inline-flex items-center text-data text-brand-primary underline underline-offset-4 outline-none focus-visible:outline-2 focus-visible:outline-border-focus max-lg:min-h-(--shifa-size-control-lg)"
                          >
                            {text('unbookedOpen')}
                          </Link>
                        ),
                      }
                    : {}),
                  cells: [
                    { text: cell('doctor') },
                    { text: cell('branch') },
                    { text: dayText(due) },
                    count < 0
                      ? { text: text('unbookedAhead'), tone: 'muted' as const }
                      : {
                          text: text('unbookedPast', { count, n: countText(count) }),
                          tone: 'warning' as const,
                        },
                  ],
                };
              }),
            )}
          />
          {rows.hasNextPage && (
            <Button
              variant="secondary"
              loading={rows.isFetchingNextPage}
              onClick={() => void rows.fetchNextPage()}
            >
              {text('unbookedMore')}
            </Button>
          )}
        </>
      )}
    </Panel>
  );
}
