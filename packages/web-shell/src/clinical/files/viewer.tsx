// The viewer (slice A-07-14; drawing `A07Gallery`, approved 2026-12-16; spec A-07 criteria 24, 25, 53,
// 54; improvements 19, 20): one file over the whole screen with what is known of it beside it, and
// the next ones of the same list. Opening a file is one link and one audit row; moving to the next
// opens the next. A member who reads no clinical content sees what they attached by its details alone.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Badge, Button, Callout, Dialog, DialogContent } from '@shifa/ui';
import { type KeyboardEvent, type ReactNode, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { dayIn, fullDate, wallClock } from '../../appointments/time.ts';
import { useShell } from '../../providers.tsx';
import { teethWords, useDentalText } from '../teeth/text.ts';
import { FILE_WORD, useClinicalText } from '../text.ts';
import { type Attachment, openAttachment, useAttachContext } from './data.ts';
import { EditFileDialog } from './edit-dialog.tsx';
import { HIDE_WORD, HideDialog, useRestore } from './hide-dialog.tsx';
import { useOpened, ViewerStage, ViewerSteps } from './viewer-stage.tsx';
import { visitWords } from './visit-choice.ts';

export interface FileViewerProps {
  tenantId: string;
  patientId: string;
  /** The patient's: the viewer covers the page that says it, and a paper may be another's. */
  name: string;
  /** The list it was opened from, as shown there. */
  files: readonly Attachment[];
  file: Attachment;
  /** The member reads the record; without it nothing is opened. */
  reads: boolean;
  /** Opened inside this visit. */
  visitId?: string | undefined;
  zone?: string | undefined;
  onSelect: (id: string) => void;
  /** This file as it is after a write; a hidden one closes the viewer first. */
  onChanged: (file: Attachment) => void;
  /** Someone else changed it: the list is read again. */
  onStale: () => void;
  onClose: () => void;
}

function Detail({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-t border-border-default py-2 first:border-t-0">
      <dt className="text-caption leading-body text-text-muted">{name}</dt>
      <dd className="m-0 flex min-w-0 flex-col gap-1 text-data leading-body font-medium break-words">
        {children}
      </dd>
    </div>
  );
}

const momentIn = (at: string, zone: string) =>
  `${fullDate(dayIn(at, zone))} ${wallClock(at, zone)}`;

function Details({
  file,
  visit,
  reads,
  zone,
}: {
  file: Attachment;
  visit: string;
  reads: boolean;
  zone: string;
}) {
  const text = useClinicalText();
  const dental = useDentalText();
  const { hidden } = file;
  return (
    <>
      {/* Two columns under the picture, one beside it. */}
      <dl className={reads ? 'm-0 grid grid-cols-2 gap-x-4 lg:grid-cols-1' : 'm-0 flex flex-col'}>
        <Detail name={text('attachType')}>{text(FILE_WORD[file.type])}</Detail>
        <Detail name={text('attachDate')}>
          <span className="tabular-nums">{fullDate(file.paperDate)}</span>
        </Detail>
        {reads && file.teeth.length > 0 && (
          <Detail name={dental('photoTeeth')}>{teethWords(dental, file.teeth)}</Detail>
        )}
        {reads && <Detail name={text('viewerVisit')}>{visit}</Detail>}
        <Detail name={text('viewerBy')}>
          {file.uploadedBy.name}
          <span className="text-caption font-normal tabular-nums text-text-muted">
            {momentIn(file.uploadedAt, zone)}
          </span>
        </Detail>
        {file.fileName !== null && (
          <Detail name={text('viewerName')}>
            {/* The line stays the page's: only the name goes its own way. */}
            <span>
              <bdi>{file.fileName}</bdi>
            </span>
          </Detail>
        )}
        {file.fromFileNumber !== null && (
          <Detail name={text('viewerFrom')}>
            <span className="tabular-nums">{file.fromFileNumber}</span>
          </Detail>
        )}
      </dl>
      {file.afterSigning && (
        <span>
          <Badge tone="outline" icon="clock">
            {text('fileLate')}
          </Badge>
        </span>
      )}
      {hidden !== null && (
        <Callout tone="warning" icon="eye-slash" title={text('viewerHiddenTitle')}>
          {text('viewerHiddenText', {
            reason: hidden.note ?? text(HIDE_WORD[hidden.reason]),
            name: hidden.byName,
            time: momentIn(hidden.at, zone),
          })}
        </Callout>
      )}
    </>
  );
}

/** The browser's own reader and the stage of one file; another file is another stage. */
function OpenedFile({ file, steps }: { file: Attachment; steps: ReactNode }) {
  const text = useClinicalText();
  const { shell } = useShell();
  const { loaded, again } = useOpened(file.id, (signal) => openAttachment(shell.api, file, signal));
  return (
    <ViewerStage
      pdf={file.mime === 'application/pdf'}
      pages={file.pages}
      name={text('viewerFile')}
      loaded={loaded}
      onAgain={again}
      steps={steps}
    />
  );
}

function useVisitWords({ tenantId, patientId, file, reads, visitId, zone }: FileViewerProps) {
  const text = useClinicalText();
  const online = useOnline();
  const [editing, setEditing] = useState(false);
  const elsewhere = file.visitId !== null && file.visitId !== visitId;
  // The visits of the chart are an audited read: only when a word or the form needs them.
  const needed = online && reads && (elsewhere || editing);
  const context = useAttachContext(tenantId, patientId, needed).data;
  const visit = context?.visits.find((v) => v.id === file.visitId);
  let words = text('attachVisitNone');
  if (visit) words = visitWords(text, visit, zone ?? DEFAULT_TIME_ZONE);
  else if (elsewhere) words = text('viewerVisitLinked');
  else if (file.visitId !== null) words = text('attachVisitThis');
  return { words, context, editing, setEditing };
}

export function FileViewer(props: FileViewerProps) {
  const { files, file, name, reads, zone = DEFAULT_TIME_ZONE } = props;
  const { onSelect, onChanged, onStale, onClose } = props;
  const text = useClinicalText();
  const online = useOnline();
  const { words, context, editing, setEditing } = useVisitWords(props);
  const [hiding, setHiding] = useState(false);
  const [stale, setStale] = useState(false);
  const restore = useRestore(onChanged);
  const index = files.findIndex((f) => f.id === file.id);
  const step = (by: number) => {
    const next = files[index + by];
    if (index >= 0 && next) onSelect(next.id);
  };
  const steps = <ViewerSteps index={index} count={files.length} onStep={step} />;
  const type = text(FILE_WORD[file.type]);
  const title = `${type} · ${file.hidden === null ? fullDate(file.paperDate) : text('viewerHidden')}`;
  // Arabic reads from the right: the right arrow goes back.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowRight') step(-1);
    else if (event.key === 'ArrowLeft') step(1);
    else return;
    event.preventDefault();
  };

  const details = <Details file={file} visit={words} reads={reads} zone={zone} />;
  const actions = file.allowed.length > 0 && (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      {file.allowed.includes('edit_attachment') && (
        <Button
          variant="secondary"
          size="sm"
          startIcon="pencil"
          disabled={!online}
          onClick={() => {
            setStale(false);
            setEditing(true);
          }}
        >
          {text('fileEdit')}
        </Button>
      )}
      {file.allowed.includes('hide_attachment') && (
        <Button
          variant="ghost"
          size="sm"
          startIcon="eye-slash"
          disabled={!online}
          onClick={() => {
            setHiding(true);
          }}
        >
          {text('fileHide')}
        </Button>
      )}
      {file.allowed.includes('restore_attachment') && (
        <Button
          variant="primary"
          size="sm"
          startIcon="eye"
          disabled={!online}
          onClick={async () => {
            await restore(file.id);
          }}
        >
          {text('fileRestore')}
        </Button>
      )}
    </div>
  );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {reads ? (
        <DialogContent
          title={title}
          description={name}
          closeLabel={text('viewerClose')}
          className="inset-0 m-0 h-dvh max-h-none w-full max-w-none gap-3 rounded-none max-md:w-full max-md:max-w-none"
        >
          <div
            data-testid="file-viewer"
            className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-control border border-border-default lg:flex-row"
            onKeyDown={onKeyDown}
          >
            <OpenedFile key={file.id} file={file} steps={steps} />
            <div className="flex max-h-2/5 shrink-0 flex-col gap-3 border-t border-border-default p-4 lg:max-h-none lg:w-(--shifa-width-80) lg:border-s lg:border-t-0">
              {/* The buttons stay in sight on a phone, where the details scroll above them. */}
              <div
                className="flex min-h-0 flex-col gap-3 overflow-y-auto -outline-offset-2 focus-visible:outline-2 focus-visible:outline-border-focus"
                {...{ role: 'region', tabIndex: 0, 'aria-label': text('viewerDetails') }}
              >
                {details}
              </div>
              {actions}
            </div>
          </div>
        </DialogContent>
      ) : (
        <DialogContent title={title} description={name} closeLabel={text('viewerClose')}>
          <div data-testid="file-details" className="flex flex-col gap-3">
            {details}
            {actions}
          </div>
        </DialogContent>
      )}
      {editing && (
        <EditFileDialog
          // A newer version is another form: what was chosen is chosen again over it.
          key={file.version}
          file={file}
          context={context}
          zone={zone}
          reads={reads}
          stale={stale}
          onChanged={(next) => {
            setEditing(false);
            onChanged(next);
          }}
          onStale={() => {
            setStale(true);
            onStale();
          }}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
      {hiding && (
        <HideDialog
          file={file}
          onHidden={(next) => {
            setHiding(false);
            onClose();
            onChanged(next);
          }}
          onRestored={onChanged}
          onClose={() => {
            setHiding(false);
          }}
        />
      )}
    </Dialog>
  );
}
