// «ما يراه المريض» of a signed visit, all of it (slice A-11b-06; `A11bRelease`): the summary, the visit's
// papers, the files, and what was issued before the clinic's app began. One audited read for all.
import { Button, Callout, SkeletonGroup, SkeletonText } from '@shifa/ui';
import type { Visit } from '../../clinical/data.ts';
import { Panel } from '../../clinical/panel.tsx';
import { useClinicAppText } from '../text.ts';
import type { ReleaseRead } from './data.ts';
import { AttachmentsPanel, DocumentsPanel } from './papers.tsx';
import { SummaryCard } from './summary-card.tsx';
import { TeethCard } from './teeth-card.tsx';

export function ReleaseCards({
  tenantId,
  visit,
  online,
  read,
  onSendTeeth,
}: {
  tenantId: string;
  visit: Visit;
  online: boolean;
  read: ReleaseRead;
  /** Opens what the patient would get of the teeth. */
  onSendTeeth: () => void;
}) {
  const text = useClinicAppText();
  if (read.data === undefined)
    return (
      <Panel title={text('viewerPart')}>
        {read.isError ? (
          <Callout
            tone="danger"
            action={
              <Button variant="secondary" size="sm" onClick={() => void read.refetch()}>
                {text('retry')}
              </Button>
            }
          >
            {text('releaseFailed')}
          </Callout>
        ) : (
          <SkeletonGroup label={text('releaseLoading')}>
            <SkeletonText lines={3} />
          </SkeletonGroup>
        )}
      </Panel>
    );
  const of = { tenantId, visit, online };
  return (
    <>
      <SummaryCard {...of} read={read.data} />
      {(read.data.teeth !== null || visit.teeth === 'record') && (
        <TeethCard {...of} teeth={read.data.teeth} onSend={onSendTeeth} />
      )}
      <DocumentsPanel {...of} documents={read.data.documents} />
      <AttachmentsPanel {...of} attachments={read.data.attachments} />
      <DocumentsPanel {...of} documents={read.data.older} older />
    </>
  );
}
