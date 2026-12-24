// Beside the paper (slice A-08-06; `A08Documents`; spec A-08 criteria 12, 21, 25, 35–38, 49, 50, 55): what
// happened to the document, its facts, and what this member may do with it. The print button says
// what will come out before it is pressed: the original, «نسخة», or «ملغاة».
import { DOCUMENT_PRINT_RULES } from '@shifa/contracts';
import type { DocumentsKey } from '@shifa/i18n';
import { Button, Callout, DescriptionList } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import type { DocumentView } from './data.ts';
import {
  type DocumentHead,
  type DocumentText,
  momentIn,
  numberWords,
  reasonWords,
  useDocumentText,
} from './text.ts';
import type { useCopyLines } from './use-copy-lines.ts';
import type { Printing } from './use-print.ts';

/** The PDF is made soon after the issue: only one that is late is worth a word. */
const LATE_MS = 2 * 60_000;

/** A replacement begun here, before anything is read again. */
export interface CancelledHere {
  draftId: string | null;
}

export function Happened({
  view,
  cancelledHere,
  fileNumber,
  support,
  onOpen,
}: {
  view: DocumentView;
  cancelledHere: CancelledHere | null;
  /** Of the chart it was opened from, when that is known. */
  fileNumber: number | undefined;
  support: boolean;
  /** Another document: the replaced one or the one that took its place. */
  onOpen: (id: string) => void;
}) {
  const { document, page, visitId, patientId } = view;
  const { cancelled, replaces, replacedBy, kind } = document;
  const text = useDocumentText(kind);
  const zone = page.timeZone;
  const draftId = cancelledHere?.draftId ?? null;
  // One that took a place and was replaced in turn leads both ways.
  const others = [
    ...(replacedBy === null ? [] : [{ ...replacedBy, word: 'openReplacement' as const }]),
    ...(replaces === null ? [] : [{ ...replaces, word: 'openReplaced' as const }]),
  ];
  const printedFile = page.patient.fileNumber;
  const late =
    document.storedCopy === 'pending' && Date.now() - Date.parse(document.issuedAt) > LATE_MS;
  return (
    <>
      {support && (
        <Callout tone="info" icon="eye" title={text('supportTitle')}>
          {text('supportText')}
        </Callout>
      )}
      {cancelled !== null && (
        <Callout
          tone="danger"
          icon="warning"
          data-testid="document-cancelled"
          title={
            cancelledHere !== null
              ? text('cancelledNow')
              : text('cancelledBy', {
                  doctor: document.doctor.name,
                  time: momentIn(cancelled.at, zone),
                })
          }
        >
          {text('cancelledReason', { reason: reasonWords(text, cancelled) })}
          {draftId !== null && <> · {text('cancelledDraft')}</>}
        </Callout>
      )}
      {draftId !== null && kind !== 'prescription' && (
        <Link
          to="/patients/$id/reports/$reportId"
          params={{ id: patientId, reportId: draftId }}
          className={buttonLinkClass('primary')}
        >
          {text('openDraft')}
        </Link>
      )}
      {draftId !== null && kind === 'prescription' && visitId !== null && (
        <Link
          to="/visits/$id/prescriptions/$prescriptionId"
          params={{ id: visitId, prescriptionId: draftId }}
          className={buttonLinkClass('primary')}
        >
          {text('openDraft')}
        </Link>
      )}
      {cancelled === null && replaces !== null && (
        <Callout
          tone="info"
          title={text('replacementOf', { number: numberWords(replaces.number) })}
        >
          {text('replacementText')}
        </Callout>
      )}
      {others.map(({ id, word, number }) => (
        <span key={id}>
          <Button
            variant="secondary"
            size="sm"
            startIcon="eye"
            onClick={() => {
              onOpen(id);
            }}
          >
            {text(word, { number: numberWords(number) })}
          </Button>
        </span>
      ))}
      {late && (
        <Callout tone="info" icon="clock" title={text('pendingTitle')}>
          {text('pendingText')}
        </Callout>
      )}
      {fileNumber !== undefined && fileNumber !== printedFile && (
        <Callout tone="info" title={text('mergedTitle')}>
          {text('mergedText', { number: String(printedFile) })}
        </Callout>
      )}
    </>
  );
}

export function Facts({ view }: { view: DocumentView }) {
  const { document, page, prints } = view;
  const text = useDocumentText(document.kind);
  const zone = page.timeZone;
  const last = prints[0]?.at ?? document.printed?.firstAt;
  return (
    <DescriptionList
      aria-label={text('about')}
      sections={[
        {
          id: 'about',
          title: text('about'),
          rows: [
            { id: 'doctor', label: text('doctor'), value: document.doctor.name },
            { id: 'issued', label: text('issuedAt'), value: momentIn(document.issuedAt, zone) },
            {
              id: 'signature',
              label: text('signature'),
              value: text(page.signing === 'image' ? 'signedImage' : 'signedHand'),
            },
            {
              id: 'prints',
              label: text('printing'),
              value:
                document.printed === null || last === undefined
                  ? text('printedNever')
                  : text('printedTimes', {
                      count: document.printed.count,
                      time: momentIn(last, zone),
                    }),
            },
          ],
        },
      ]}
    />
  );
}

/** What a press on print gives now: its label and the line under it. */
function printWords({ cancelled, printed }: DocumentHead): [DocumentsKey, DocumentsKey] {
  if (cancelled !== null) return ['printCancelled', 'printCancelledText'];
  if (printed === null) return ['printOriginal', 'printOriginalText'];
  const since = Date.now() - Date.parse(printed.firstAt);
  return since < DOCUMENT_PRINT_RULES.jamMinutes * 60_000
    ? ['printAgain', 'printAgainText']
    : ['printCopy', 'printCopyText'];
}

function whyNotCancel(text: DocumentText, { doctor }: DocumentHead): string {
  return text(doctor.active ? 'cancelOnlyDoctor' : 'cancelDeparted', { doctor: doctor.name });
}

const Caption = ({ children }: { children: ReactNode }) => (
  <span className="text-caption leading-body text-text-muted">{children}</span>
);
const Wrong = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="m-0 text-data leading-body text-status-danger-fg">
    {children}
  </p>
);

export function Actions({
  view,
  online,
  support,
  draftWaits,
  printing,
  copying,
  onPrint,
  onCancel,
}: {
  view: DocumentView;
  online: boolean;
  support: boolean;
  /** Its replacement is still to be issued: that comes first. */
  draftWaits: boolean;
  printing: Printing;
  copying: ReturnType<typeof useCopyLines>;
  onPrint: () => void;
  onCancel: () => void;
}) {
  const { document } = view;
  const text = useDocumentText(document.kind);
  const may = (action: DocumentHead['allowed'][number]) => document.allowed.includes(action);
  const [label, note] = printWords(document);
  const live = document.cancelled === null;
  return (
    <div className="flex flex-col items-stretch gap-2">
      {!online && <Caption>{text('offlineText')}</Caption>}
      {may('print_document') && (
        <>
          <Button
            variant={draftWaits ? 'secondary' : 'primary'}
            size="lg"
            startIcon="printer"
            loading={printing.busy}
            disabled={!online}
            onClick={onPrint}
          >
            {text(label)}
          </Button>
          <Caption>{text(note, { minutes: String(DOCUMENT_PRINT_RULES.jamMinutes) })}</Caption>
          {printing.problem !== null && <Wrong>{text(printing.problem)}</Wrong>}
        </>
      )}
      {live && may('copy_lines') && (
        <>
          <Button
            variant="secondary"
            startIcon="plus"
            loading={copying.busy}
            disabled={!online}
            onClick={() => void copying.copy(view)}
          >
            {text('copyLines')}
          </Button>
          <Caption>{text('copyLinesText')}</Caption>
          {copying.problem !== null && <Wrong>{text(copying.problem)}</Wrong>}
        </>
      )}
      {live && may('cancel_document') && (
        <Button variant="ghost" startIcon="x" disabled={!online} onClick={onCancel}>
          {text('cancel')}
        </Button>
      )}
      {live && !support && !may('cancel_document') && (
        <Caption>{whyNotCancel(text, document)}</Caption>
      )}
    </div>
  );
}
