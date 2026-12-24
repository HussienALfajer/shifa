// «السجل السريري» of «ملف المريض» (slice A-07-13; `A07Chart`; spec A-07 criteria 16, 46–48): the
// timeline beside the active problems, the current medications and the vitals over time.
import { Button, Callout, Card, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { writesNotes } from '../data.ts';
import { DocumentViewer } from '../documents/viewer.tsx';
import { Panel } from '../panel.tsx';
import { useClinicalText } from '../text.ts';
import type { TimelineItem } from './data.ts';
import { ChartProblemsCard, MedicationsCard } from './summary-cards.tsx';
import { TimelineCard } from './timeline-card.tsx';
import { TrendCard } from './trend-card.tsx';
import type { ChartRecord } from './use-chart-record.ts';

/** The merged charts whose visits or files are among the rows read so far. */
const sourcesOf = (items: readonly TimelineItem[]): number[] =>
  [
    ...new Set(items.flatMap((i) => i.visit?.fromFileNumber ?? i.attachment?.fromFileNumber ?? [])),
  ].sort((a, b) => a - b);

function Loading() {
  const text = useClinicalText();
  return (
    <SkeletonGroup label={text('chartLoading')}>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        <Card className="p-(--shifa-card-padding) xl:col-span-2">
          <SkeletonText lines={8} />
        </Card>
        <Card className="p-(--shifa-card-padding)">
          <SkeletonText lines={4} />
        </Card>
      </div>
    </SkeletonGroup>
  );
}

export function ClinicalTab({
  tenantId,
  patientId,
  name,
  fileNumber,
  record,
  onHistory,
}: {
  tenantId: string;
  patientId: string;
  name: string;
  fileNumber: number;
  record: ChartRecord;
  onHistory: () => void;
}) {
  const text = useClinicalText();
  const online = useOnline();
  const session = useSignedIn();
  const { summary, timeline, filter, setFilter } = record;
  const [document, setDocument] = useState<string | null>(null);
  if (summary.isPending) return <Loading />;
  const data = summary.data;
  if (data === undefined)
    return (
      <Panel title={text('chartTabClinical')} titleHidden data-testid="record-failed">
        <EmptyState
          icon="warning"
          title={text('chartFailedTitle')}
          description={text('chartFailedText')}
          actions={
            <Button
              variant="primary"
              loading={summary.isFetching}
              onClick={() => {
                void summary.refetch();
                if (timeline.isError) void timeline.refetch();
              }}
            >
              {text('retry')}
            </Button>
          }
        />
      </Panel>
    );
  const sources = sourcesOf(timeline.data?.pages.flatMap((p) => p.items) ?? []);
  return (
    <div className="flex flex-col gap-5">
      {document !== null && (
        <DocumentViewer
          tenantId={tenantId}
          id={document}
          fileNumber={fileNumber}
          openVisits={data.lastVisits.flatMap((v) => (v.state === 'draft' ? [v.visitId] : []))}
          onChanged={() => {
            void summary.refetch();
            void timeline.refetch();
          }}
          onClose={() => {
            setDocument(null);
          }}
        />
      )}
      {summary.isError && (
        <Callout
          tone="warning"
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={summary.isFetching}
              onClick={() => void summary.refetch()}
            >
              {text('retry')}
            </Button>
          }
        >
          {text('chartOldText')}
        </Callout>
      )}
      {sources.length > 0 && (
        <Callout tone="info" title={text('chartMergedTitle', { numbers: sources.join('، ') })}>
          {text('chartMergedText', { number: String(sources[0]) })}
        </Callout>
      )}
      {/* In one column the problems and the medications come before the visits, which can be long;
          two only where the narrow one holds the trend at a size to read (not at 1024). */}
      <div className="flex flex-col gap-5 xl:grid xl:grid-cols-3 xl:items-start">
        <div className="order-2 min-w-0 xl:order-1 xl:col-span-2">
          <TimelineCard
            tenantId={tenantId}
            patientId={patientId}
            name={name}
            read={timeline}
            filter={filter}
            onFilter={setFilter}
            lastVisit={data.lastVisits[0]}
            attaches={data.allowed.includes('attach')}
            // Nothing is written in a chart whose history is closed: an archived one.
            reports={writesNotes(session) && data.allowed.includes('edit_history')}
            online={online}
            onDocument={setDocument}
          />
        </div>
        <div className="contents min-w-0 flex-col gap-5 xl:order-2 xl:flex">
          <div className="order-1 flex min-w-0 flex-col gap-5">
            <ChartProblemsCard
              tenantId={tenantId}
              patientId={patientId}
              problems={data.problems}
              resolves={data.allowed.includes('resolve_problem')}
              online={online}
              onChanged={() => void summary.refetch()}
            />
            <MedicationsCard
              medications={data.medications}
              edits={data.allowed.includes('edit_history')}
              online={online}
              onDocument={setDocument}
              onEdit={onHistory}
            />
          </div>
          <div className="order-3 min-w-0">
            <TrendCard trends={data.vitalsTrend} />
          </div>
        </div>
      </div>
    </div>
  );
}
