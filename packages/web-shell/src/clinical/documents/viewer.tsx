// An issued document over the whole screen (slice A-08-06; `A08Documents`, desktop, tablet and phone;
// spec A-08 criteria 12, 21, 25, 34–38, 49, 50, 55): its paper as it was frozen, what happened to it, and
// printing, cancelling and copying by what the server allows. Opened from the chart, the visit,
// the current medications and a draft that was issued; opening it is one audited read.
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  EmptyState,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { type ReactNode, useMemo, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { ViewerRelease } from '../../patient-app/release/issue-part.tsx';
import { CancelDialog } from './cancel-dialog.tsx';
import { DocumentMissing, type DocumentView, useDocument, useDocumentChanges } from './data.ts';
import { PaperPreview } from './paper.tsx';
import { documentTitle, useDocumentText } from './text.ts';
import { useCopyLines } from './use-copy-lines.ts';
import { usePrintDocument } from './use-print.ts';
import { Actions, type CancelledHere, Facts, Happened } from './viewer-side.tsx';

export interface DocumentViewerProps {
  tenantId: string;
  id: string;
  /** Of the chart it is opened from: a paper of a merged chart carries another. */
  fileNumber?: number | undefined;
  /** The visits still open where a new prescription may begin; the server decides whose they are. */
  openVisits: readonly string[];
  /** Cancelled: the lists behind it are out of date. A print changes none of them. */
  onChanged: () => void;
  onClose: () => void;
}

function Opened({
  view,
  tenantId,
  fileNumber,
  openVisits,
  onChanged,
  onOpen,
  onStale,
}: Pick<DocumentViewerProps, 'tenantId' | 'fileNumber' | 'openVisits' | 'onChanged'> & {
  view: DocumentView;
  onOpen: (id: string) => void;
  onStale: () => void;
}) {
  const text = useDocumentText();
  const online = useOnline();
  const support = useSignedIn()?.support !== null;
  const { document, page, images } = view;
  const changes = useDocumentChanges(tenantId, document.id);
  const printing = usePrintDocument();
  const copying = useCopyLines(tenantId, openVisits);
  const [asking, setAsking] = useState(false);
  const [cancelledHere, setCancelledHere] = useState<CancelledHere | null>(null);
  const paper = useMemo(() => ({ page, images }), [page, images]);
  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col items-center p-3 md:overflow-y-auto md:p-5">
        <PaperPreview
          paper={paper}
          label={documentTitle(text, document)}
          caption={text('issuedCaption')}
          wide
        />
      </div>
      <aside
        aria-label={text('about')}
        className="flex shrink-0 flex-col gap-4 border-t border-border-default bg-bg-surface p-5 md:w-(--shifa-width-80) md:overflow-y-auto md:border-s md:border-t-0"
      >
        <Happened
          view={view}
          cancelledHere={cancelledHere}
          fileNumber={fileNumber}
          support={support}
          onOpen={onOpen}
        />
        <Facts view={view} />
        <ViewerRelease tenantId={tenantId} view={view} online={online} />
        <Actions
          view={view}
          online={online}
          support={support}
          draftWaits={cancelledHere !== null && cancelledHere.draftId !== null}
          printing={printing}
          copying={copying}
          onPrint={() => {
            void printing.print(document.id, ({ printedAt }) => {
              changes.printed(printedAt);
            });
          }}
          onCancel={() => {
            setAsking(true);
          }}
        />
      </aside>
      {asking && (
        <CancelDialog
          view={view}
          onClose={() => {
            setAsking(false);
          }}
          onStale={() => {
            setAsking(false);
            onStale();
            onChanged();
          }}
          onCancelled={({ document: now, draftId }) => {
            setAsking(false);
            changes.cancelled(now);
            setCancelledHere({ draftId });
            // Another patient's paper is taken from the phone by the cancelling itself (A-11b).
            if (now.cancelled?.reasonKey === 'wrong_patient') onStale();
            onChanged();
          }}
        />
      )}
    </>
  );
}

export function DocumentViewer(props: DocumentViewerProps) {
  const { tenantId, id: first, onClose } = props;
  // From a cancelled one to its replacement and back, in the same place.
  const [id, setId] = useState(first);
  const read = useDocument(tenantId, id);
  const view = read.data;
  const text = useDocumentText(view?.document.kind);
  let title = text('loading');
  let body: ReactNode;
  if (view !== undefined) {
    title = documentTitle(text, view.document);
    body = (
      <Opened
        key={view.document.id}
        {...props}
        view={view}
        onOpen={setId}
        onStale={() => void read.refetch()}
      />
    );
  } else if (read.isError) {
    const missing = read.error instanceof DocumentMissing;
    title = text(missing ? 'missingTitle' : 'failedTitle');
    body = (
      <div className="flex flex-1 items-center justify-center p-5" role="alert">
        <EmptyState
          icon={missing ? 'eye-slash' : 'warning'}
          title={title}
          description={text(missing ? 'missingText' : 'failedText')}
          actions={
            missing ? undefined : (
              <Button
                variant="primary"
                loading={read.isFetching}
                onClick={() => void read.refetch()}
              >
                {text('retry')}
              </Button>
            )
          }
        />
      </div>
    );
  } else
    body = (
      <SkeletonGroup label={text('loading')} className="block flex-1 p-5">
        <SkeletonText lines={10} />
      </SkeletonGroup>
    );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={
          <span className="flex flex-wrap items-center gap-3">
            {title}
            {view !== undefined &&
              (view.document.state === 'cancelled' ? (
                <Badge tone="danger">{text('stateCancelled')}</Badge>
              ) : (
                <Badge tone="success">{text('stateIssued')}</Badge>
              ))}
          </span>
        }
        description={view?.page.patient.name}
        closeLabel={text('close')}
        className="inset-0 m-0 h-dvh max-h-none w-full max-w-none gap-3 overflow-hidden rounded-none max-md:w-full max-md:max-w-none"
      >
        {/* A phone scrolls it all; wider, the paper and what is done with it each scroll. */}
        <div
          data-testid="document-viewer"
          className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-control border border-border-default bg-bg-app -outline-offset-2 focus-visible:outline-2 focus-visible:outline-border-focus md:flex-row md:overflow-hidden"
          {...{ role: 'region', tabIndex: 0, 'aria-label': title }}
        >
          {body}
        </div>
      </DialogContent>
    </Dialog>
  );
}
