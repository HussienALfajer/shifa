// The end of the form (slice A-08-07; `A08Report` states `missing`, `noImage`, `netErr`, `issued`,
// `issuedOnly`; spec A-08 criteria 12, 21, 24, 25): how it is signed, what it still needs, and the
// issue; then what came out, and «هل خرجت الورقة؟», for no program knows that a paper came out.
import { DOCUMENT_PRINT_RULES } from '@shifa/contracts';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  SegmentedControl,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { IssuedInApp, ShowInAppPart } from '../../patient-app/release/issue-part.tsx';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { numberWords, useDocumentText } from '../documents/text.ts';
import { Part } from '../part.tsx';
import { Outcome } from '../prescription/issue-dialog.tsx';
import { missingOf, type ReportPageData } from './model.ts';
import type { ReportSaver, ReportView } from './report-saver.ts';
import { missingWords, useReportText } from './text.ts';
import type { Issuing } from './use-report-draft.ts';

function Problems({ issuing }: { issuing: Issuing }) {
  const text = useReportText();
  const documentText = useDocumentText();
  if (issuing.phase === 'lost')
    return (
      <Callout
        tone="danger"
        icon="warning"
        data-testid="issue-lost"
        title={documentText('lostTitle')}
      >
        {documentText('lostText')}
      </Callout>
    );
  const { problem } = issuing;
  if (problem === null) return null;
  return (
    <Callout tone="danger" title={text('refusedTitle')} data-testid="issue-problem">
      {problem.from === 'reports' ? text(problem.key) : documentText(problem.key)}
    </Callout>
  );
}

function Discard({
  id,
  saver,
  disabled,
  onDiscarded,
}: {
  id: string;
  saver: ReportSaver;
  disabled: boolean;
  onDiscarded: () => void;
}) {
  const text = useReportText();
  const documentText = useDocumentText();
  const { shell } = useShell();
  const [asking, setAsking] = useState(false);
  const [changed, setChanged] = useState(false);
  const discard = async () => {
    setChanged(false);
    // The last save on its way would make another version than the one asked about.
    await saver.flush();
    const result = await clinicalResult(() =>
      shell.api.DELETE('/clinical/reports/{id}', {
        params: { path: { id }, query: { expectVersion: saver.version } },
      }),
    );
    if (result.kind === 'ok' || (result.kind === 'refused' && result.status === 404)) {
      onDiscarded();
      return;
    }
    if (result.kind === 'refused' && result.error.reportDraft) {
      saver.adopt(result.error.reportDraft);
      setChanged(true);
    }
    throw new Error('not discarded');
  };
  return (
    <>
      <Button
        variant="ghost"
        startIcon="trash"
        disabled={disabled}
        onClick={() => {
          setChanged(false);
          setAsking(true);
        }}
      >
        {documentText('discard')}
      </Button>
      {asking && (
        <AlertDialog open onOpenChange={setAsking}>
          <AlertDialogContent
            tone="danger"
            title={text('discardTitle')}
            description={text('discardText')}
          >
            <AlertDialogCancel>{text('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              errorText={documentText(changed ? 'discardChanged' : 'discardFailed')}
              onAction={discard}
            >
              {documentText('discard')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}

export function IssuePart({
  read,
  view,
  saver,
  issuing,
  online,
  preview,
  onDiscarded,
}: {
  read: ReportPageData;
  view: ReportView;
  saver: ReportSaver;
  issuing: Issuing;
  online: boolean;
  /** The paper, where it has no column of its own: looked at before it goes out. */
  preview: ReactNode;
  onDiscarded: () => void;
}) {
  const text = useReportText();
  const documentText = useDocumentText();
  const { draft, answers, state } = view;
  const { signing, busy } = issuing;
  const missing = missingWords(text, draft.kind, missingOf(draft, answers));
  const noImage = !read.signing.imageAvailable;
  const closed = state.kind === 'stale' || state.kind === 'refused';
  const off =
    missing !== '' ||
    !online ||
    closed ||
    issuing.allergiesChanged ||
    busy !== null ||
    !draft.allowed.includes('issue_report');
  // A draft of an archived chart takes no words and is still one's own to delete.
  const kept = closed && !(state.kind === 'refused' && state.why === 'archived');
  return (
    <>
      <Part title={documentText('signing')}>
        <SegmentedControl
          aria-label={documentText('signing')}
          value={signing}
          // Without an answer it may be issued as it was signed then: only the same goes again.
          disabled={busy !== null || issuing.phase === 'lost'}
          items={[
            { value: 'hand', label: documentText('signHand') },
            { value: 'image', label: documentText('signImage'), disabled: noImage },
          ]}
          onValueChange={(value) => {
            issuing.setSigning(value === 'image' ? 'image' : 'hand');
          }}
        />
        <span className="text-caption leading-body text-text-muted">
          {noImage
            ? documentText('signImageNone')
            : signing === 'image'
              ? text('signImageText')
              : documentText('signHandText')}
        </span>
      </Part>
      <ShowInAppPart
        app={issuing.app}
        sex={read.patient.sex}
        disabled={busy !== null || issuing.phase === 'lost'}
      />
      {preview}
      <Problems issuing={issuing} />
      <div className="flex flex-col gap-2">
        {missing !== '' && (
          <p
            data-testid="report-missing"
            className="m-0 text-data leading-body font-semibold text-status-warning-fg"
          >
            {text('missing', { fields: missing })}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="lg"
            startIcon="printer"
            loading={busy === 'print'}
            disabled={off}
            onClick={() => void issuing.issue(true)}
          >
            {documentText('issuePrint')}
          </Button>
          <Button
            variant="secondary"
            size="lg"
            startIcon="check"
            loading={busy === 'only'}
            disabled={off}
            onClick={() => void issuing.issue(false)}
          >
            {documentText('issueOnly')}
          </Button>
          {draft.allowed.includes('discard_report') && (
            <Discard
              id={draft.id}
              saver={saver}
              disabled={!online || kept || busy !== null}
              onDiscarded={onDiscarded}
            />
          )}
        </div>
        <span className="text-caption leading-body text-text-muted">{text('issueNote')}</span>
      </div>
    </>
  );
}

/** What came out, and printing it again while the paper may have been stuck. */
export function IssuedPart({
  view,
  issuing,
  online,
  sex,
  onFinish,
}: {
  sex: ReportPageData['patient']['sex'];
  view: ReportView;
  issuing: Issuing;
  online: boolean;
  onFinish: () => void;
}) {
  const text = useReportText();
  const documentText = useDocumentText();
  const { document, printing } = issuing;
  if (document === null) return null;
  const printed = document.printed !== null;
  const values = { kind: view.draft.kind, number: numberWords(document.number) };
  const finish = (
    <Button
      key="finish"
      variant={printed ? 'primary' : 'ghost'}
      size="lg"
      disabled={printing.busy}
      onClick={onFinish}
    >
      {documentText(printed ? 'issuedDone' : 'finish')}
    </Button>
  );
  const print = (
    <Button
      key="print"
      variant={printed ? 'secondary' : 'primary'}
      size="lg"
      startIcon="printer"
      loading={printing.busy}
      disabled={!online}
      onClick={() => void issuing.print()}
    >
      {documentText(printed ? 'issuedReprint' : 'issuedPrint')}
    </Button>
  );
  return (
    <>
      <Outcome key={String(printed)}>
        <Callout
          tone="success"
          data-testid="issued"
          title={text(printed ? 'issuedPrintedTitle' : 'issuedOnlyTitle', values)}
        >
          {printed
            ? text('issuedPrintedText', { minutes: String(DOCUMENT_PRINT_RULES.jamMinutes) })
            : text('issuedOnlyText')}
        </Callout>
      </Outcome>
      {printing.problem !== null && (
        <Callout tone="danger" title={documentText('printFailedTitle')}>
          {documentText(printing.problem)}
        </Callout>
      )}
      <IssuedInApp release={document.release} sex={sex} />
      {/* What is asked for now comes first: the paper, then going back to the visit. */}
      <div className="flex flex-wrap items-center gap-3">
        {printed ? [finish, print] : [print, finish]}
      </div>
    </>
  );
}
