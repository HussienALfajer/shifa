// An open draft (slice A-08-06; `A08Prescription`, desktop, tablet and phone; spec A-08 criteria 5–8,
// 13–16, 38–42): written by the visit's doctor alone, by what `allowed` says, read by the others.
// Issuing and printing come with their own part of the slice: the bar says so, and what still stands
// in the way of issuing is said already.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  Icon,
} from '@shifa/ui';
import { Link, useBlocker } from '@tanstack/react-router';
import { type ReactNode, useEffect } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { Crumbs } from '../crumbs.tsx';
import type { Visit } from '../data.ts';
import { useClinicalText } from '../text.ts';
import { checkOf, knownAgents, safetyOf } from './checks.ts';
import {
  type PrescriptionPage,
  useDrugStart,
  useLastPrescription,
  useRxTemplates,
} from './data.ts';
import type { DraftSaver, DraftView } from './draft-saver.ts';
import { DrugsCard } from './drugs-card.tsx';
import { AlertsAndSave, RxHeader } from './head.tsx';
import { missingOf } from './model.ts';
import { AdviceCard, ChecksCard, FromFileCard } from './side-cards.tsx';
import { StaleChoice } from './stale-choice.tsx';
import { type RxText, useRxText } from './text.ts';
import { useDraft, useDraftSignals, useDraftView } from './use-draft.ts';
import { useUndo } from './use-undo.ts';

export function RxCrumbs({ visit }: { visit: Visit }) {
  const text = useRxText();
  const clinical = useClinicalText();
  const queue = visit.own && visit.state === 'draft' && visit.appointment !== null;
  return (
    <Crumbs
      items={[
        ...(queue
          ? [
              <Link key="queue" to="/queue/mine">
                {clinical('myQueue')}
              </Link>,
            ]
          : []),
        <Link key="visit" to="/visits/$id" params={{ id: visit.id }}>
          {clinical('visit')}
        </Link>,
        text('rx'),
      ]}
    />
  );
}

function Notices({
  view,
  writing,
  online,
  closed,
  hidden,
}: {
  view: DraftView;
  writing: boolean;
  online: boolean;
  /** It takes no more changes, and words typed here did not reach it. */
  closed: boolean;
  /** The platform's list is not live. */
  hidden: boolean;
}) {
  const text = useRxText();
  const copied = view.lines.flatMap((l) => (l.mark?.kind === 'copied' ? [l.mark.date] : []));
  return (
    <>
      {(closed || view.state.kind === 'refused') && (
        <Callout tone="danger" title={text('refusedTitle')}>
          {text(closed ? 'refusedClosed' : 'refusedInvalid')}
        </Callout>
      )}
      {writing && !online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      {writing && hidden && (
        <Callout tone="info" title={text('listHiddenTitle')}>
          {text('listHiddenText')}
        </Callout>
      )}
      {writing && copied[0] !== undefined && (
        <Callout
          tone="info"
          icon="copy"
          title={text('copiedTitle', { count: copied.length, date: copied[0] })}
        >
          {text('copiedText')}
        </Callout>
      )}
    </>
  );
}

/** What stands in the way of issuing, the first of it. */
function whyNot(
  text: RxText,
  { view, page, online }: { view: DraftView; page: PrescriptionPage; online: boolean },
): string {
  const known = knownAgents(view, page.alerts).length;
  const decide = view.lines.filter((l) => checkOf(safetyOf(l, view), known) === 'decide').length;
  if (view.theirs !== null) return text('saveStale');
  if (!online) return text('whyOffline');
  if (decide > 0) return text('whyDecision', { count: decide });
  if (view.lines.some((l) => missingOf(l).length > 0)) return text('whyMissing');
  return text('whyNotYet');
}

function Bar({ visit, writing, why }: { visit: Visit; writing: boolean; why: string }) {
  const text = useRxText();
  const reading = visit.own || visit.supportSession;
  return (
    <section
      aria-label={text('rx')}
      data-testid="rx-bar"
      className="sticky bottom-0 z-1 -mx-4 flex flex-wrap items-center gap-3 border-t border-border-default bg-bg-surface px-4 py-3 md:mx-0 md:rounded-surface md:border"
    >
      {writing && (
        <Button variant="primary" size="lg" startIcon="printer" disabled onClick={() => undefined}>
          {text('issue')}
        </Button>
      )}
      <span className="min-w-0 flex-1 basis-(--shifa-width-60) text-caption leading-body text-text-muted">
        {writing
          ? why
          : reading
            ? text('whyReading')
            : text('whyOther', { name: visit.doctor.name })}
      </span>
      <Link to="/visits/$id" params={{ id: visit.id }} className={buttonLinkClass('ghost')}>
        <Icon name="arrow-back" />
        {text('backToVisit')}
      </Link>
    </section>
  );
}

/** How long leaving waits for the last save before it asks. */
const LEAVE_MS = 3000;

/** What was typed is saved on the way out; the doctor is asked only when it could not be. */
function LeaveQuestion({
  saver,
  view,
  online,
}: {
  saver: DraftSaver;
  view: DraftView;
  online: boolean;
}) {
  const text = useRxText();
  const saved = async () => {
    const late = new Promise<void>((resolve) => {
      setTimeout(resolve, LEAVE_MS);
    });
    await Promise.race([saver.flush(), late]);
    return !saver.unsaved;
  };
  const blocker = useBlocker({
    shouldBlockFn: async ({ next }) =>
      next.pathname !== '/sign-in' && saver.unsaved && !(online && (await saved())),
    enableBeforeUnload: () => saver.unsaved,
    withResolver: true,
  });
  const done = view.state.kind === 'saved';
  const { status, proceed } = blocker;
  useEffect(() => {
    if (status === 'blocked' && done) proceed();
  }, [status, done, proceed]);
  if (blocker.status !== 'blocked') return null;
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) blocker.reset();
      }}
    >
      <AlertDialogContent tone="danger" title={text('leaveTitle')} description={text('leaveText')}>
        <AlertDialogCancel>{text('leaveStay')}</AlertDialogCancel>
        <AlertDialogAction variant="danger" onAction={blocker.proceed}>
          {text('leaveGo')}
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function PrescriptionView({
  tenantId,
  page,
  visit,
  reread,
  onAllergy,
  gone,
}: {
  tenantId: string;
  page: PrescriptionPage;
  visit: Visit;
  /** Reads the draft again. */
  reread: () => void;
  /** An allergy was recorded here. */
  onAllergy: () => void;
  /** The draft was issued or deleted elsewhere: what says so, unless words of it are still here. */
  gone: ReactNode;
}) {
  const text = useRxText();
  const { prescription, patient, alerts } = page;
  const online = useOnline();
  const saver = useDraft(prescription);
  const view = useDraftView(saver);
  useDraftSignals(saver, visit.id, reread);
  const { change, undo, close } = useUndo(saver);
  const closed = gone !== null || (view.state.kind === 'refused' && view.state.closed);
  const writing = prescription.allowed.includes('edit_prescription') && !closed;
  const start = useDrugStart(tenantId, writing);
  const last = useLastPrescription(tenantId, patient.id, writing);
  const templates = useRxTemplates(tenantId, writing);
  const facts = { view, visit, writing, online };
  if (gone !== null && !saver.unsaved) return gone;
  return (
    <div data-testid="prescription" className="flex flex-col gap-5">
      <RxCrumbs visit={visit} />
      <RxHeader page={page} />
      <AlertsAndSave {...facts} tenantId={tenantId} page={page} onChanged={onAllergy} />
      <Notices
        view={view}
        writing={writing}
        online={online}
        closed={closed}
        hidden={start.data?.listState.state === 'hidden'}
      />
      {view.theirs !== null ? (
        <StaleChoice visit={visit} saver={saver} view={view} theirs={view.theirs} />
      ) : (
        // One column on a tablet or a phone: the check comes right after the lines.
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-3 lg:items-start">
          <div className="contents lg:col-span-2 lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
            <DrugsCard
              {...facts}
              tenantId={tenantId}
              prescriptionId={prescription.id}
              saver={saver}
              alerts={alerts}
              sex={patient.sex}
              start={start.data}
              last={last.data ?? null}
              templates={templates}
              change={change}
              undo={undo}
              onUndoClose={close}
              reread={reread}
            />
            <div className="order-1 min-w-0 lg:order-none">
              <AdviceCard {...facts} change={change} />
            </div>
          </div>
          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
            <ChecksCard view={view} alerts={alerts} page={page} writing={writing} />
            <div className="order-2 min-w-0 lg:order-none">
              <FromFileCard page={page} visit={visit} />
            </div>
          </div>
        </div>
      )}
      <Bar visit={visit} writing={writing} why={whyNot(text, { view, page, online })} />
      <LeaveQuestion saver={saver} view={view} online={online} />
    </div>
  );
}
