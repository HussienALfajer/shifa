// One report at `/reports/$key` (slice A-12-05; drawing `A12Report`, approved 2026-12-24; spec A-12
// criteria 1–15, 23–26, 51, 52, 55–57): one page for the nine, with the figures, the comparison, the
// chart and the groups as the server answers them. Any figure opens its rows; the filters stay.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Badge, Button, Callout, EmptyState, Icon } from '@shifa/ui';
import { Link, Navigate, useParams } from '@tanstack/react-router';
import { type ReactNode, useRef, useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { dayIn, timeIn } from '../../billing/format.ts';
import { CURRENCY_NAME } from '../../billing/text.ts';
import { holds } from '../../patients/data.ts';
import { todayIn } from '../../scheduling/format.ts';
import { ReadOnlyNote } from '../../support/support-banner.tsx';
import { kindOf, useReport } from '../data.ts';
import {
  type Filters,
  hasPeriod,
  OF_MONEY,
  periodProblem,
  queryOf,
  type ReportQuery,
  useFilters,
} from '../filters.ts';
import { countText, dayText, isNothing, moneyText, type Report } from '../format.ts';
import {
  Head,
  Late,
  Loading,
  Offline,
  ReportFailed,
  type ReportsPlace,
  ReportsPlaceGate,
  Room,
  useWords,
} from '../frame.tsx';
import { isReportKey, labelOf, REPORT_WORDS, type ReportKey, useReportingText } from '../text.ts';
import { Calls } from './calls.tsx';
import { Chart } from './chart.tsx';
import { ExportDialog } from './export-dialog.tsx';
import { FilterBar, summaryOf } from './filter-bar.tsx';
import { useReportPrint } from './print.ts';
import { MoneyReceived } from './reconciliation.tsx';
import { type OpenedRows, RowsDrawer } from './rows-drawer.tsx';
import { SessionsTable } from './sessions-table.tsx';
import { BreakdownTable, GroupsTable } from './table.tsx';
import { type OpenRows, Tiles } from './tiles.tsx';
import { Unbooked } from './unbooked.tsx';
import { type By, Ways } from './ways.tsx';

export function ReportsOnePage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const key = params['key'] ?? '';
  if (!isReportKey(key)) return <Navigate to="/reports" replace />;
  return (
    <ReportsPlaceGate>
      {(place) =>
        // The home sends a member of the statements alone to their page.
        place.access.reports ? (
          <OneReport key={key} place={place} reportKey={key} />
        ) : (
          <Navigate to="/reports" replace />
        )
      }
    </ReportsPlaceGate>
  );
}

const isEmpty = ({ rowCount, figures, doctorPayouts, unconverted }: Report): boolean =>
  rowCount === 0 &&
  figures.every((f) => isNothing(f.value) && f.own.length === 0) &&
  // Doctors paid in a period with no other money are still to be read.
  (doctorPayouts === null || isNothing({ money: doctorPayouts })) &&
  unconverted.length === 0;

/** What is wrong with the figures, before they are read (criteria 3, 9, 13). */
function Warnings({ report }: { report: Report }) {
  const words = useWords();
  const { text } = words;
  const { unconverted, reconciliation, rowCount, groups } = report;
  const count = unconverted.reduce((n, u) => n + u.count, 0);
  return (
    <>
      {reconciliation !== null && !reconciliation.ok && (
        <Callout tone="danger" title={text('mismatchTitle')}>
          {text('mismatchText')}
        </Callout>
      )}
      {unconverted.length > 0 && (
        <Callout
          tone="warning"
          title={text('unconvertedTitle', {
            amounts: unconverted
              .map((u) => `${labelOf(text, u.figure)} ${moneyText(words, u.amount)}`)
              .join(' · '),
          })}
        >
          {text('unconvertedText', { count, n: countText(count) })}
        </Callout>
      )}
      {rowCount > groups.length && (
        <Callout tone="info" title={text('cutTitle')}>
          {text('cutText', { shown: countText(groups.length), all: countText(rowCount) })}
        </Callout>
      )}
    </>
  );
}

function Body({
  place,
  report,
  query,
  extra,
  today,
  online,
  stale,
  ways,
}: {
  place: ReportsPlace;
  report: Report;
  query: ReportQuery;
  extra: By | null;
  today: string;
  online: boolean;
  /** The figures are those of the last filters: they open no rows. */
  stale: boolean;
  ways: ReactNode;
}) {
  const text = useReportingText();
  const [opened, setOpened] = useState<(OpenedRows & { of: string }) | null>(null);
  // Other filters close what was open.
  const of = JSON.stringify(query);
  const open: OpenRows = (rowsKey, title) => {
    if (!stale) setOpened({ rowsKey, title, of });
  };
  const { key } = report;
  if (isEmpty(report))
    return (
      <>
        {ways}
        <Room>
          <EmptyState
            icon="calendar"
            headingLevel={2}
            title={text(report.filters.from === null ? 'emptyNowTitle' : 'emptyTitle')}
            description={text(REPORT_WORDS[key].empty)}
          />
        </Room>
      </>
    );
  return (
    <>
      <Warnings report={report} />
      <Tiles report={report} onOpen={open} />
      {ways}
      {key === 'installments' ? (
        <Calls
          tenantId={place.tenantId}
          report={report}
          today={today}
          mayCall={online && !place.access.support && report.allowed.includes('call')}
          onOpen={open}
        />
      ) : key === 'sessions' ? (
        <SessionsTable
          report={report}
          mayPrint={!place.access.support && holds(place.session, 'billing.cash.approve')}
          onOpen={open}
        />
      ) : extra !== null ? (
        <BreakdownTable report={report} by={extra} />
      ) : (
        <>
          <Chart report={report} onOpen={open} />
          <GroupsTable report={report} onOpen={open} />
        </>
      )}
      {key === 'revenue' && <MoneyReceived report={report} onOpen={open} />}
      {key === 'follow_ups' && (
        <Unbooked tenantId={place.tenantId} report={report} query={query} today={today} />
      )}
      {opened?.of === of && !stale && (
        <RowsDrawer
          place={place}
          report={report}
          query={query}
          opened={opened}
          onClose={() => {
            setOpened(null);
          }}
        />
      )}
    </>
  );
}

function OneReport({ place, reportKey }: { place: ReportsPlace; reportKey: ReportKey }) {
  const words = useWords();
  const { text, money } = words;
  const online = useOnline();
  const { filters, change } = useFilters(place.owner);
  const [extra, setExtra] = useState<By | null>(null);
  const [exporting, setExporting] = useState(false);
  const [asked, setAsked] = useState(false);
  const print = useReportPrint(place);
  const now = todayIn(DEFAULT_TIME_ZONE);
  // While a chosen period is unfinished, the report of the last whole one stays.
  const good = useRef<ReportQuery | null>(null);
  const problem = hasPeriod(reportKey, filters) ? periodProblem(filters) : null;
  if (problem === null || good.current === null) good.current = queryOf(reportKey, filters, now);
  const query = good.current;
  const read = useReport(place.tenantId, reportKey, query, true);
  const { data: report } = read;
  const today = report ? dayIn(new Date().toISOString(), report.timeZone) : now;
  // The server names the doctor it held the reader to, who asked for none.
  const [held, setHeld] = useState(false);
  const isHeld =
    held ||
    (report !== undefined &&
      !read.isPlaceholderData &&
      query.memberIds === undefined &&
      report.filters.memberIds.length > 0);
  if (isHeld !== held) setHeld(isHeld);
  const denied = read.isError && kindOf(read.error) === 'denied';
  const { title, text: definition } = REPORT_WORDS[reportKey];
  const again = () => void read.refetch();
  const settled = report !== undefined && !read.isPlaceholderData && problem === null;
  const mayExport = place.access.export && report?.allowed.includes('export') === true;
  const { from, to } = report?.filters ?? { from: null, to: null };
  const branch = place.branches.find((b) => b.id === filters.branchId)?.name;
  const changeFilters = (part: Partial<Filters>) => {
    setAsked(false);
    change(part);
  };
  const time = report ? timeIn(report.generatedAt, report.timeZone) : '';
  return (
    <AppFrame current="reports" title="" description="">
      <Link
        to="/reports"
        className="inline-flex items-center gap-1 self-start text-data leading-body text-brand-primary no-underline outline-none hover:underline focus-visible:outline-2 focus-visible:outline-border-focus max-lg:min-h-(--shifa-size-control-lg)"
      >
        <Icon name="caret-back" />
        {text('back')}
      </Link>
      <Head
        title={text(title)}
        text={text(definition)}
        actions={
          place.access.support ? (
            <ReadOnlyNote />
          ) : (
            mayExport && (
              <Button
                variant="primary"
                startIcon="download"
                disabled={!online || !settled || isEmpty(report)}
                onClick={() => {
                  setExporting(true);
                }}
              >
                {text('export')}
              </Button>
            )
          )
        }
      />
      {(!denied || query.branchIds !== undefined) && (
        <div className="flex flex-col gap-2">
          <FilterBar
            place={place}
            reportKey={reportKey}
            filters={filters}
            change={changeFilters}
            report={denied ? undefined : report}
            held={isHeld}
            today={now}
            disabled={!online}
          />
          <p
            role="status"
            className="m-0 text-caption leading-body text-text-muted tabular-nums"
            data-testid="report-summary"
          >
            {problem === 'missing'
              ? text('periodMissing')
              : report && !denied && !read.isPlaceholderData
                ? summaryOf(text, report, filters.branchId !== null)
                : read.isFetching
                  ? text('loading')
                  : ''}
          </p>
        </div>
      )}
      {asked && (
        <div className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
          <Badge tone="info" icon="clock">
            {text('exportPreparing')}
          </Badge>
          <span role="status">{text('exportPreparingText')}</span>
          <Link to="/reports/files" className="text-brand-primary underline underline-offset-4">
            {text('exportOpenFiles')}
          </Link>
        </div>
      )}
      {!online && (
        <Offline>{report ? text('offlineReport', { time }) : text('offlineEmpty')}</Offline>
      )}
      {online && report && read.isError && !denied && <Late time={time} retry={again} />}
      {report === undefined || denied ? (
        read.isError ? (
          <ReportFailed
            error={read.error}
            retry={again}
            everyBranch={
              query.branchIds === undefined
                ? null
                : () => {
                    changeFilters({ branchId: null });
                  }
            }
          />
        ) : (
          online && <Loading />
        )
      ) : (
        <div
          aria-busy={read.isPlaceholderData}
          className={`flex flex-col gap-5 ${read.isPlaceholderData ? 'opacity-60' : ''}`}
        >
          <Body
            stale={read.isPlaceholderData}
            place={place}
            report={report}
            query={query}
            extra={extra}
            today={today}
            online={online}
            ways={
              <Ways
                reportKey={reportKey}
                filters={filters}
                change={changeFilters}
                extra={extra}
                onExtra={setExtra}
                disabled={!online}
              />
            }
          />
        </div>
      )}
      {exporting && report && (
        <ExportDialog
          tenantId={place.tenantId}
          reportKey={reportKey}
          query={query}
          shows={[
            text(title),
            from === null || to === null ? text('fileNow') : `${dayText(from)} – ${dayText(to)}`,
            branch ?? text('allBranches', { n: countText(report.coverage.branches) }),
            ...(OF_MONEY.has(reportKey) ? [money(CURRENCY_NAME[report.filters.currency])] : []),
          ].join(' · ')}
          print={() => print(() => Promise.resolve(report))}
          onAsked={() => {
            setExporting(false);
            setAsked(true);
          }}
          onClose={() => {
            setExporting(false);
          }}
        />
      )}
    </AppFrame>
  );
}
