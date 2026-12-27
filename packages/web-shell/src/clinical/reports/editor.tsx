// A report being written (slice A-08-07; `A08Report`, desktop, tablet and phone; spec A-08 criteria
// 19–21, 47, 48): the form of its kind beside the paper as it will be printed, drawn again as the
// doctor types; below a desktop's width the paper is asked for, just over the issue. It saves
// itself; when it is issued the same page says so and prints it.
import { Button, cn } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useEffect, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useBelowDesktop } from '../../auth/media.ts';
import { PaperPreview, type Printable } from '../documents/paper.tsx';
import { useDocumentText } from '../documents/text.ts';
import { DocumentViewer } from '../documents/viewer.tsx';
import { Panel } from '../panel.tsx';
import { LeaveQuestion } from '../prescription/leave-question.tsx';
import { ReportHead } from './head.tsx';
import { IssuedPart, IssuePart } from './issue-part.tsx';
import { LeaveForm } from './leave-form.tsx';
import { MedicalReportForm, ReferralForm } from './letter-forms.tsx';
import { type Answers, pageOf, type ReportPageData, type Signing } from './model.ts';
import { closedWhy, momentOf, NoLongerHere, Notices } from './notices.tsx';
import type { FormProps } from './parts.tsx';
import type { ReportView } from './report-saver.ts';
import { KIND_WORD, type ReportText, useReportText } from './text.ts';
import { useAlertsNow, useIssueReport, useReportSaver } from './use-report-draft.ts';

/** How long the words rest before the paper is drawn again. */
const DRAW_MS = 500;

function usePaper(read: ReportPageData, answers: Answers, signing: Signing): Printable {
  const draw = () => ({ page: pageOf(read, answers, signing), images: read.images });
  const [paper, setPaper] = useState<Printable>(draw);
  useEffect(() => {
    const timer = setTimeout(() => {
      setPaper({ page: pageOf(read, answers, signing), images: read.images });
    }, DRAW_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [read, answers, signing]);
  return paper;
}

function savedWords(
  text: ReportText,
  { state }: ReportView,
  read: ReportPageData,
  online: boolean,
) {
  switch (state.kind) {
    case 'saved':
      return { words: text('draftSaved', { time: momentOf(state.at, read) }), wrong: false };
    case 'saving':
      return { words: text('draftSaving'), wrong: false };
    case 'refused':
      return { words: text('draftRefused'), wrong: true };
    case 'stale':
      return { words: text('draftUnsaved'), wrong: true };
    case 'waiting':
      return { words: text(online ? 'draftWaiting' : 'draftUnsaved'), wrong: true };
    case 'unsaved':
      return online
        ? { words: text('draftSaving'), wrong: false }
        : { words: text('draftUnsaved'), wrong: true };
  }
}

/** Beside the form; on a tablet or a phone, once it is asked for. */
function Preview({
  paper,
  issued,
  kind,
}: {
  paper: Printable;
  issued: boolean;
  kind: ReportView['draft']['kind'];
}) {
  const text = useReportText();
  const documentText = useDocumentText();
  const folded = useBelowDesktop();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-3">
      {folded && (
        <Button
          startIcon={open ? 'eye-slash' : 'eye'}
          onClick={() => {
            setOpen(!open);
          }}
        >
          {documentText(open ? 'sheetHide' : 'sheetShow')}
        </Button>
      )}
      {(!folded || open) && (
        <>
          <PaperPreview
            paper={paper}
            label={text('previewLabel', { kind })}
            caption={documentText(issued ? 'issuedCaption' : 'previewCaption')}
            wide
            live
          />
          {!issued && (
            <span className="text-caption leading-body text-text-muted">{text('numberLater')}</span>
          )}
        </>
      )}
    </div>
  );
}

export function ReportEditor({ tenantId, read }: { tenantId: string; read: ReportPageData }) {
  const text = useReportText();
  const online = useOnline();
  const folded = useBelowDesktop();
  const navigate = useNavigate();
  const { saver, view } = useReportSaver(read.report);
  const issuing = useIssueReport(read, saver, view);
  const [opened, setOpened] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  const paper = usePaper(read, view.answers, issuing.signing);
  const { draft, state } = view;
  const { kind, visit, patientId } = draft;
  const visitId = visit?.id ?? null;
  const alerts = useAlertsNow(tenantId, read, view);
  const issued = issuing.phase === 'issued';
  const why = closedWhy(view);
  const saved = savedWords(text, view, read, online);
  const form: FormProps = {
    tenantId,
    read,
    view,
    locked:
      why !== null ||
      state.kind === 'stale' ||
      issuing.busy !== null ||
      !draft.allowed.includes('edit_report'),
    set: (fields) => {
      saver.change(fields);
    },
  };
  const leave = () => {
    if (visitId !== null) void navigate({ to: '/visits/$id', params: { id: visitId } });
    else
      void navigate({
        to: '/patients/$id',
        params: { id: patientId },
        search: { tab: 'clinical' },
      });
  };
  const another = () =>
    void navigate({
      to: '/patients/$id/reports/new',
      params: { id: patientId },
      search: visitId === null ? {} : { visit: visitId },
    });
  const preview = <Preview paper={issuing.paper ?? paper} issued={issued} kind={kind} />;
  let body: ReactNode;
  if (!issued && (why === 'missing' || why === 'denied'))
    body = <NoLongerHere view={view} why={why} />;
  else
    body = (
      <>
        <ReportHead
          patient={read.patient}
          alerts={alerts}
          visitId={visitId}
          title={text(KIND_WORD[kind])}
        />
        <h1 className="sr-only">{text(KIND_WORD[kind])}</h1>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            {!issued && (
              <Notices read={read} view={view} saver={saver} online={online} onOpen={setOpened} />
            )}
            <Panel
              title={text(KIND_WORD[kind])}
              caption={
                issued ? undefined : (
                  <span data-testid="save-state" data-state={state.kind}>
                    <span className={cn(saved.wrong && 'text-status-danger-fg')}>
                      {saved.words}
                    </span>
                    <span role="status" className="sr-only">
                      {saved.wrong ? saved.words : ''}
                    </span>
                  </span>
                )
              }
              action={
                !issued &&
                draft.replaces === null && (
                  <Button variant="ghost" size="sm" onClick={another}>
                    {text('otherKind')}
                  </Button>
                )
              }
            >
              {issued ? (
                <>
                  <IssuedPart
                    view={view}
                    issuing={issuing}
                    online={online}
                    sex={read.patient.sex}
                    onFinish={leave}
                  />
                  {folded && preview}
                </>
              ) : (
                <div className="flex flex-col gap-4">
                  {kind === 'sick_leave' && <LeaveForm {...form} />}
                  {kind === 'medical_report' && <MedicalReportForm {...form} />}
                  {kind === 'referral' && <ReferralForm {...form} issuing={issuing} />}
                  <IssuePart
                    read={read}
                    view={view}
                    saver={saver}
                    issuing={issuing}
                    online={online}
                    preview={folded ? preview : null}
                    onDiscarded={() => {
                      setLeft(true);
                    }}
                  />
                </div>
              )}
            </Panel>
          </div>
          {!folded && (
            <div className="lg:sticky lg:top-4 lg:w-(--shifa-width-80) lg:shrink-0 xl:w-(--shifa-width-120)">
              {preview}
            </div>
          )}
        </div>
      </>
    );
  return (
    <div data-testid="report" data-state={state.kind} className="flex flex-col gap-5">
      {body}
      {opened !== null && (
        <DocumentViewer
          tenantId={tenantId}
          id={opened}
          openVisits={[]}
          onChanged={() => undefined}
          onClose={() => {
            setOpened(null);
          }}
        />
      )}
      {left ? (
        <Gone onGone={leave} />
      ) : (
        !issued && (
          <LeaveQuestion
            saver={saver}
            view={view}
            online={online}
            draft
            words={{
              title: text('leaveTitle'),
              text: text('leaveText'),
              stay: text('leaveStay'),
              go: text('leaveGo'),
            }}
          />
        )
      )}
    </div>
  );
}

/** Deleted: it leaves the page once nothing asks about its words any more. */
function Gone({ onGone }: { onGone: () => void }) {
  useEffect(() => {
    onGone();
  }, [onGone]);
  return null;
}
