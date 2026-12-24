// A report being written (slice A-08-07; `A08Report`, desktop, tablet and phone; spec A-08 criteria
// 19–21, 47, 48): the form of its kind beside the paper as it will be printed, drawn again as the
// doctor types. It saves itself; when it is issued the same page says so and prints it.
import type { ReportsKey } from '@shifa/i18n';
import { Button, Callout, cn } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { dayIn, fullDate, wallClock } from '../../appointments/time.ts';
import { useIsPhone } from '../../auth/media.ts';
import { PaperPreview, type Printable } from '../documents/paper.tsx';
import { numberWords, useDocumentText } from '../documents/text.ts';
import { DocumentViewer } from '../documents/viewer.tsx';
import { Panel } from '../panel.tsx';
import { LeaveQuestion } from '../prescription/leave-question.tsx';
import { ReportHead } from './head.tsx';
import { IssuedPart, IssuePart } from './issue-part.tsx';
import { LeaveForm } from './leave-form.tsx';
import { MedicalReportForm, ReferralForm } from './letter-forms.tsx';
import {
  type Answers,
  answersOf,
  listOf,
  pageOf,
  type ReportPageData,
  type Signing,
} from './model.ts';
import type { FormProps } from './parts.tsx';
import type { ReportSaver, ReportView } from './report-saver.ts';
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

const momentOf = (at: string, read: ReportPageData) => {
  const { timeZone, issuedOn } = read.page;
  const day = dayIn(at, timeZone);
  const time = wallClock(at, timeZone);
  return day === issuedOn ? time : `${fullDate(day)} ${time}`;
};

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

const CLOSED = {
  issued: ['goneIssuedTitle', 'goneIssuedText'],
  archived: ['archivedTitle', 'archivedText'],
  missing: ['missingTitle', 'missingText'],
  denied: ['deniedTitle', 'startDenied'],
} as const satisfies Record<string, readonly [ReportsKey, ReportsKey]>;

/** Which version to keep, why it takes no more words, and which paper it is written instead of. */
function Notices({
  read,
  view,
  saver,
  online,
  onOpen,
}: {
  read: ReportPageData;
  view: ReportView;
  saver: ReportSaver;
  online: boolean;
  onOpen: (documentId: string) => void;
}) {
  const text = useReportText();
  const { state, draft } = view;
  // What no longer has a place, to be copied out: the fields themselves are closed.
  const kept = answersOf(draft);
  const words = listOf(view.answers).flatMap((a) => (kept[a.linkId] === a.text ? [] : [a.text]));
  return (
    <>
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      {state.kind === 'stale' && (
        <div data-testid="report-stale" className="flex flex-col gap-2">
          <Callout tone="warning" title={text('staleTitle', { time: momentOf(state.at, read) })}>
            {text('staleText')}
          </Callout>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                saver.keepMine();
              }}
            >
              {text('staleMine')}
            </Button>
            <Button
              onClick={() => {
                saver.keepTheirs();
              }}
            >
              {text('staleTheirs')}
            </Button>
          </div>
        </div>
      )}
      {state.kind === 'refused' && state.why !== 'invalid' && (
        <Callout
          tone="danger"
          data-testid="report-closed"
          title={text(CLOSED[state.why][0])}
          action={
            state.documentId !== null && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  onOpen(state.documentId ?? '');
                }}
              >
                {text('goneIssuedOpen')}
              </Button>
            )
          }
        >
          {text(CLOSED[state.why][1])}
        </Callout>
      )}
      {state.kind === 'refused' && state.why !== 'invalid' && words.length > 0 && (
        <Panel title={text('unsavedTitle')} data-testid="report-unsaved">
          <p dir="auto" className="m-0 text-data leading-body break-words whitespace-pre-line">
            {words.join('\n')}
          </p>
        </Panel>
      )}
      {draft.replaces !== null && (
        <Callout
          tone="info"
          data-testid="report-replacing"
          title={text('replacingTitle', {
            kind: draft.kind,
            number: numberWords(draft.replaces.number),
          })}
        >
          {text('replacingText')}
        </Callout>
      )}
    </>
  );
}

export function ReportEditor({ tenantId, read }: { tenantId: string; read: ReportPageData }) {
  const text = useReportText();
  const documentText = useDocumentText();
  const online = useOnline();
  const phone = useIsPhone();
  const navigate = useNavigate();
  const { saver, view } = useReportSaver(read.report);
  const issuing = useIssueReport(read, saver, view);
  const [sheet, setSheet] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  const paper = usePaper(read, view.answers, issuing.signing);
  const { draft, state } = view;
  const { kind, visit, patientId } = draft;
  const visitId = visit?.id ?? null;
  const alerts = useAlertsNow(tenantId, read, view);
  const issued = issuing.phase === 'issued';
  const closed = state.kind === 'refused' && state.why !== 'invalid';
  const saved = savedWords(text, view, read, online);
  const form: FormProps = {
    tenantId,
    read,
    view,
    locked: closed || state.kind === 'stale' || issuing.busy !== null,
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
  return (
    <div data-testid="report" data-state={state.kind} className="flex flex-col gap-5">
      <ReportHead
        patient={read.patient}
        alerts={alerts}
        visitId={visitId}
        title={text(KIND_WORD[kind])}
      />
      <h1 className="sr-only">{text(KIND_WORD[kind])}</h1>
      <div className="flex flex-col gap-5 md:flex-row md:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          {!issued && (
            <Notices read={read} view={view} saver={saver} online={online} onOpen={setOpened} />
          )}
          <Panel
            title={text(KIND_WORD[kind])}
            caption={
              issued ? undefined : (
                <span data-testid="save-state" data-state={state.kind}>
                  <span className={cn(saved.wrong && 'text-status-danger-fg')}>{saved.words}</span>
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
              <IssuedPart view={view} issuing={issuing} online={online} onFinish={leave} />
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
                  onDiscarded={() => {
                    setLeft(true);
                  }}
                />
              </div>
            )}
          </Panel>
        </div>
        <div className="flex w-full flex-col items-center gap-3 md:sticky md:top-4 md:w-(--shifa-width-80) md:shrink-0 lg:w-(--shifa-width-90) xl:w-(--shifa-width-120)">
          {phone && (
            <Button
              startIcon={sheet ? 'eye-slash' : 'eye'}
              onClick={() => {
                setSheet(!sheet);
              }}
            >
              {documentText(sheet ? 'sheetHide' : 'sheetShow')}
            </Button>
          )}
          {(!phone || sheet) && (
            <>
              <PaperPreview
                paper={issuing.paper ?? paper}
                label={text('previewLabel', { kind })}
                caption={documentText(issued ? 'issuedCaption' : 'previewCaption')}
                wide
              />
              {!issued && (
                <span className="text-caption leading-body text-text-muted">
                  {text('numberLater')}
                </span>
              )}
            </>
          )}
        </div>
      </div>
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
