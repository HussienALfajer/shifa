// «الزيارات والملفات» (slice A-07-13; `A07Chart`; spec A-07 criterion 16): the chart's visits and
// files newest first by month, filtered by type and doctor, a page at a time.
import {
  Button,
  Callout,
  EmptyState,
  SegmentedControl,
  Select,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { DEFAULT_ZONE } from '../../appointments/book/use-booking.ts';
import { monthWord, useAppointmentText } from '../../appointments/text.ts';
import { dayIn, monthOf } from '../../appointments/time.ts';
import { useDocumentText } from '../documents/text.ts';
import { Panel } from '../panel.tsx';
import { NewReportLink } from '../reports/entry.tsx';
import { dateOn, useClinicalText } from '../text.ts';
import {
  type ChartSummary,
  NO_FILTER,
  type TimelineFilter,
  type TimelineItem,
  type TimelineRead,
} from './data.ts';
import { AttachButton } from './files-slots.tsx';
import { TimelineRow } from './timeline-row.tsx';

const ALL = 'all';
const TYPES = ['all', 'visits', 'prescriptions', 'reports', 'files'] as const;

/** Consecutive rows of one month: `2026-12` and its items. */
function byMonth(items: readonly TimelineItem[]): { month: string; items: TimelineItem[] }[] {
  const months: { month: string; items: TimelineItem[] }[] = [];
  for (const item of items) {
    const month = monthOf(dayIn(item.at, DEFAULT_ZONE));
    const last = months.at(-1);
    if (last?.month === month) last.items.push(item);
    else months.push({ month, items: [item] });
  }
  return months;
}

function useMonthName() {
  const words = useAppointmentText();
  return (month: string) => `${monthWord(words, Number(month.slice(5, 7)))} ${month.slice(0, 4)}`;
}

function Rows({
  tenantId,
  patientId,
  name,
  items,
  online,
  onChanged,
  onDocument,
}: {
  tenantId: string;
  patientId: string;
  name: string;
  items: readonly TimelineItem[];
  online: boolean;
  onChanged: () => void;
  onDocument: (id: string) => void;
}) {
  const monthName = useMonthName();
  return (
    <div className="flex flex-col gap-4">
      {byMonth(items).map(({ month, items: rows }) => (
        <div key={month} className="flex flex-col gap-1">
          <h3 className="m-0 text-caption leading-heading font-semibold text-text-muted">
            {monthName(month)}
          </h3>
          <ul className="m-0 flex list-none flex-col p-0">
            {rows.map((item) => (
              <TimelineRow
                key={item.visit?.visitId ?? item.document?.id ?? item.attachment?.id ?? item.at}
                tenantId={tenantId}
                patientId={patientId}
                name={name}
                item={item}
                online={online}
                onChanged={onChanged}
                onDocument={onDocument}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function TimelineCard({
  tenantId,
  patientId,
  name,
  read,
  filter,
  onFilter,
  lastVisit,
  attaches,
  reports,
  online,
  onDocument,
}: {
  tenantId: string;
  patientId: string;
  name: string;
  read: TimelineRead;
  filter: TimelineFilter;
  onFilter: (filter: TimelineFilter) => void;
  lastVisit: ChartSummary['lastVisits'][number] | undefined;
  attaches: boolean;
  /** This member writes reports here. */
  reports: boolean;
  online: boolean;
  onDocument: (id: string) => void;
}) {
  const text = useClinicalText();
  const documentText = useDocumentText();
  const pages = read.data?.pages ?? [];
  // A refusal that nobody signed (`consent`) has its row with the screens of the consents (B-02-10).
  const items = read.isPlaceholderData
    ? []
    : pages.flatMap((p) => p.items).filter((i) => i.kind !== 'consent');
  const doctors = pages[0]?.doctors ?? [];
  const waiting = read.isPending || read.isPlaceholderData;
  const failed = read.data === undefined && read.isError;
  const filtered = filter.type !== NO_FILTER.type || filter.doctorId !== null;
  // No document at all, by any doctor: nothing to look for differently.
  const noDocuments =
    (filter.type === 'prescriptions' || filter.type === 'reports') && filter.doctorId === null;
  const nothing = !waiting && !failed && items.length === 0;
  const again = () => void read.refetch();
  return (
    <Panel
      data-testid="chart-timeline"
      title={text('chartTimeline')}
      caption={
        nothing && !filtered
          ? text('chartTimelineNone')
          : lastVisit === undefined
            ? text('chartTimelineOrder')
            : text('chartTimelineLast', { date: dateOn(lastVisit.at, DEFAULT_ZONE) })
      }
      action={
        (attaches || reports) && (
          <div className="flex flex-wrap items-center gap-2">
            {reports && <NewReportLink patientId={patientId} visitId={null} />}
            {attaches && <AttachButton patientId={patientId} name={name} />}
          </div>
        )
      }
    >
      {!(nothing && !filtered) && (
        <div className="flex flex-wrap items-end gap-3">
          <SegmentedControl
            aria-label={text('chartType')}
            value={filter.type}
            items={[
              { value: 'all', label: text('chartTypeAll') },
              { value: 'visits', label: text('chartTypeVisits') },
              { value: 'prescriptions', label: documentText('typePrescriptions') },
              { value: 'reports', label: documentText('typeReports') },
              { value: 'files', label: text('chartTypeFiles') },
            ]}
            onValueChange={(value) => {
              onFilter({ ...filter, type: TYPES.find((type) => type === value) ?? 'all' });
            }}
          />
          {(doctors.length > 1 || filter.doctorId !== null) && (
            <Select
              label={text('doctor')}
              value={filter.doctorId ?? ALL}
              items={[
                { value: ALL, label: text('chartAllDoctors') },
                ...doctors.map((d) => ({ value: d.memberId, label: d.name })),
              ]}
              onValueChange={(value) => {
                onFilter({ ...filter, doctorId: value === null || value === ALL ? null : value });
              }}
            />
          )}
        </div>
      )}
      {waiting && (
        <SkeletonGroup label={text('chartTimelineLoading')}>
          <SkeletonText lines={6} />
        </SkeletonGroup>
      )}
      {failed && (
        <Callout
          tone="warning"
          action={
            <Button variant="secondary" size="sm" onClick={again}>
              {text('retry')}
            </Button>
          }
        >
          {text('chartTimelineFailed')}
        </Callout>
      )}
      {nothing &&
        (filtered ? (
          <EmptyState
            icon={noDocuments ? 'file-text' : 'magnifying-glass'}
            title={noDocuments ? documentText('noneTitle') : text('chartNoMatchTitle')}
            description={noDocuments ? documentText('noneText') : text('chartNoMatchText')}
            actions={
              <Button
                variant="secondary"
                onClick={() => {
                  onFilter(NO_FILTER);
                }}
              >
                {text('chartNoMatchClear')}
              </Button>
            }
          />
        ) : (
          <EmptyState
            art="jasmine"
            title={text('chartEmptyTitle')}
            description={text('chartEmptyText')}
          />
        ))}
      {items.length > 0 && (
        <Rows
          tenantId={tenantId}
          patientId={patientId}
          name={name}
          items={items}
          online={online}
          onChanged={again}
          onDocument={onDocument}
        />
      )}
      {!waiting && read.hasNextPage && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            loading={read.isFetchingNextPage}
            onClick={() => void read.fetchNextPage()}
          >
            {text('chartOlder')}
          </Button>
          {read.isFetchNextPageError && (
            <span role="alert" className="text-data text-status-danger-fg">
              {text('chartOlderFailed')}
            </span>
          )}
        </div>
      )}
    </Panel>
  );
}
