// «معاينة وإصدار» (slice A-08-06; `A08Issue`, `A08IssueDialog`, desktop, tablet and phone; spec A-08
// criteria 9, 14, 21, 24, 30): the paper beside what is still to be chosen, then the issue, the
// print, and «هل خرجت الورقة؟», for no program knows that a paper came out. It closes itself for
// nothing: a lost answer or a refusal says what happened and what to do.
import { DOCUMENT_PRINT_RULES } from '@shifa/contracts';
import { Button, Callout, Dialog, DialogContent, Icon } from '@shifa/ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useIsPhone } from '../../auth/media.ts';
import { IssuedInApp } from '../../patient-app/release/issue-part.tsx';
import { PaperPreview } from '../documents/paper.tsx';
import { type DocumentText, numberWords, useDocumentText } from '../documents/text.ts';
import type { PrescriptionPage } from './data.ts';
import { BeforeIssue, IssueOptions, IssueSummary, lineWords } from './issue-options.tsx';
import type { DraftLine, Prescription } from './model.ts';
import { drugsCount, useRxText } from './text.ts';
import { type Asked, type Issuing, type UnacknowledgedLine, useIssue } from './use-issue.ts';

const placeOf = (lines: readonly DraftLine[], id: string | undefined) =>
  lines.findIndex((l) => l.id === id) + 1;

function AllergyRefused({
  refused,
  lines,
  onBack,
}: {
  refused: readonly UnacknowledgedLine[];
  lines: readonly DraftLine[];
  onBack: () => void;
}) {
  const text = useDocumentText();
  return (
    <div
      role="alert"
      data-testid="issue-allergy"
      className="flex flex-col gap-3 rounded-input border border-alert-critical-border bg-alert-critical-bg p-4 text-data leading-body text-alert-critical-fg"
    >
      <strong className="flex items-start gap-2">
        <Icon name="warning" className="mt-0.5 shrink-0" />
        {text('refusedAllergyTitle')}
      </strong>
      {refused.map(({ lineId, state, allergies }) => {
        const line = lines.find((l) => l.id === lineId);
        return (
          <p key={lineId} className="m-0 break-words">
            {text('refusedAllergyLine', {
              index: String(placeOf(lines, lineId)),
              name: line === undefined ? '' : lineWords(line),
              state,
              agents: allergies.map((a) => `«${a.agent}»`).join('، '),
            })}
          </p>
        );
      })}
      <p className="m-0">{text('refusedAllergyText')}</p>
      <span>
        <Button variant="primary" onClick={onBack}>
          {text('refusedAllergyBack')}
        </Button>
      </span>
    </div>
  );
}

/** Read and focused at once: what the doctor waited for. */
export function Outcome({ children }: { children: ReactNode }) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    place.current?.focus();
  }, []);
  return (
    <div ref={place} tabIndex={-1} className="outline-none">
      {children}
    </div>
  );
}

function IssuedNotice({ issuing }: { issuing: Issuing }) {
  const text = useDocumentText();
  if (issuing.phase.kind !== 'issued') return null;
  const { document } = issuing.phase;
  const number = numberWords(document.number);
  const { problem } = issuing.printing;
  const printed = document.printed !== null;
  return (
    <>
      <Outcome key={String(printed)}>
        <Callout
          tone="success"
          data-testid="issued"
          title={text(printed ? 'issuedPrintedTitle' : 'issuedOnlyTitle', { number })}
        >
          {printed
            ? text('issuedPrintedText', { minutes: String(DOCUMENT_PRINT_RULES.jamMinutes) })
            : text('issuedOnlyText')}
        </Callout>
      </Outcome>
      {problem !== null && (
        <Callout tone="danger" title={text('printFailedTitle')}>
          {text(problem)}
        </Callout>
      )}
    </>
  );
}

function Problems({ issuing }: { issuing: Issuing }) {
  const text = useDocumentText();
  if (issuing.phase.kind === 'lost')
    return (
      <Callout tone="danger" icon="warning" title={text('lostTitle')}>
        {text('lostText')}
      </Callout>
    );
  if (issuing.problem === null) return null;
  return (
    <Callout tone="danger" title={text('refusedTitle')} data-testid="issue-problem">
      {text(issuing.problem)}
    </Callout>
  );
}

function Footer({
  issuing,
  onBack,
  onFinish,
}: {
  issuing: Issuing;
  onBack: () => void;
  onFinish: () => void;
}) {
  const text = useDocumentText();
  const online = useOnline();
  const { phase, busy, preview, printing } = issuing;
  if (phase.kind === 'allergy' || phase.kind === 'stale')
    return (
      <span className="text-caption leading-body text-text-muted">
        {text('refusedAllergyNote')}
      </span>
    );
  if (phase.kind === 'issued') {
    const printed = phase.document.printed !== null;
    return (
      <>
        <Button
          variant={printed ? 'secondary' : 'primary'}
          size="lg"
          startIcon="printer"
          loading={printing.busy}
          disabled={!online}
          onClick={() => void issuing.print()}
        >
          {text(printed ? 'issuedReprint' : 'issuedPrint')}
        </Button>
        <Button
          variant={printed ? 'primary' : 'ghost'}
          size="lg"
          disabled={printing.busy}
          onClick={onFinish}
        >
          {text(printed ? 'issuedDone' : 'finish')}
        </Button>
      </>
    );
  }
  const off = !online || busy !== null || (preview.waiting && !preview.failed);
  return (
    <>
      <Button
        variant="primary"
        size="lg"
        startIcon="printer"
        loading={busy === 'print'}
        disabled={off}
        onClick={() => void issuing.issue(true)}
      >
        {text('issuePrint')}
      </Button>
      <Button
        variant="secondary"
        size="lg"
        startIcon="check"
        loading={busy === 'only'}
        disabled={off}
        onClick={() => void issuing.issue(false)}
      >
        {text('issueOnly')}
      </Button>
      <Button
        variant="ghost"
        size="lg"
        disabled={busy !== null}
        className="md:ms-auto"
        onClick={onBack}
      >
        {text('backToEdit')}
      </Button>
    </>
  );
}

function subtitleOf(text: DocumentText, page: PrescriptionPage, drugs: string) {
  const { displayName, fileNumber } = page.patient;
  return text('issueSubtitle', { name: displayName, file: String(fileNumber), drugs });
}

export function IssueDialog({
  tenantId,
  page,
  asked,
  onStale,
  onLine,
  onClose,
  onFinish,
}: {
  tenantId: string;
  page: PrescriptionPage;
  asked: Asked;
  /** The draft as it is now, changed elsewhere since it was read here. */
  onStale: (prescription: Prescription) => void;
  /** Back to the line (from 1) whose allergy is still to be answered for. */
  onLine: (index: number) => void;
  /** `unsure`: an answer was lost, so the draft may be issued. */
  onClose: (unsure: boolean) => void;
  /** Issued, and done with. */
  onFinish: () => void;
}) {
  const text = useDocumentText();
  const rx = useRxText();
  const phone = useIsPhone();
  const [sheet, setSheet] = useState(false);
  const issuing = useIssue(tenantId, asked, onStale, () => {
    onClose(true);
  });
  const { phase, busy, printing, preview, paper } = issuing;
  const { lines } = asked.view;
  const issued = phase.kind === 'issued';
  const choosing = phase.kind === 'choose' || phase.kind === 'lost';
  const back = () => {
    if (busy !== null || printing.busy) return;
    if (issued) onFinish();
    else if (phase.kind === 'allergy') onLine(placeOf(lines, phase.lines[0]?.lineId));
    else onClose(phase.kind === 'lost');
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) back();
      }}
    >
      <DialogContent
        title={text(issued ? 'issuedTitle' : 'issueTitle')}
        description={subtitleOf(text, page, drugsCount(rx, lines.length))}
        closeLabel={text('close')}
        // As wide as what is in it, inside the margins on every side.
        className="w-auto max-w-fit overflow-hidden max-md:inset-0 max-md:h-dvh max-md:max-h-none max-md:w-full max-md:max-w-none max-md:rounded-none"
      >
        <div
          data-testid="issue-dialog"
          data-phase={phase.kind}
          className="flex min-h-0 max-w-full flex-1 flex-col gap-4"
          style={{ width: 'calc(var(--shifa-width-140) + var(--shifa-width-120))' }}
        >
          <div
            className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto border-y border-border-default py-4 -outline-offset-2 focus-visible:outline-2 focus-visible:outline-border-focus md:flex-row md:items-start"
            {...{ role: 'region', tabIndex: 0, 'aria-label': text('paper') }}
          >
            <div className="flex min-w-0 flex-col gap-5 md:flex-1">
              {choosing && (
                <>
                  <Problems issuing={issuing} />
                  <BeforeIssue page={page} view={asked.view} />
                  {phone && (
                    <IssueSummary
                      lines={lines}
                      open={sheet}
                      onToggle={() => {
                        setSheet(!sheet);
                      }}
                    />
                  )}
                  <IssueOptions issuing={issuing} page={page} lines={lines} />
                </>
              )}
              {phase.kind === 'allergy' && (
                <Outcome>
                  <AllergyRefused refused={phase.lines} lines={lines} onBack={back} />
                </Outcome>
              )}
              {phase.kind === 'stale' && (
                <Outcome>
                  <Callout tone="warning" title={text('refusedStaleTitle')}>
                    {text('refusedStaleText')}
                  </Callout>
                  <Button variant="primary" className="mt-3" onClick={back}>
                    {text('refusedStaleBack')}
                  </Button>
                </Outcome>
              )}
              <IssuedNotice issuing={issuing} />
              {phase.kind === 'issued' && (
                <IssuedInApp release={phase.document.release} sex={page.patient.sex} />
              )}
            </div>
            {(!phone || sheet || issued) && (
              <div className="flex w-full flex-col items-center gap-2 md:w-(--shifa-width-90) md:shrink-0 lg:w-(--shifa-width-120)">
                <PaperPreview
                  paper={paper}
                  label={text('previewLabel')}
                  caption={text(issued ? 'issuedCaption' : 'previewCaption')}
                  loading={preview.data === undefined && !preview.failed}
                  failed={preview.failed && paper === undefined}
                  wide
                />
                {preview.failed && !issued && (
                  <Button variant="secondary" size="sm" onClick={preview.again}>
                    {text('retry')}
                  </Button>
                )}
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Footer issuing={issuing} onBack={back} onFinish={onFinish} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
