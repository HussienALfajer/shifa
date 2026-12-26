// An open draft (slice A-08-06; `A08Prescription`, desktop, tablet and phone; spec A-08 criteria 5–8,
// 13–16, 38–42): written by the visit's doctor alone, by what `allowed` says, read by the others.
// Issued from its bar (issue-bar.tsx, issue-dialog.tsx).
import { Callout } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { type ReactNode, useEffect, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { Crumbs } from '../crumbs.tsx';
import type { Visit } from '../data.ts';
import { useBundles } from '../templates/bundle-button.tsx';
import { momentOn, useClinicalText } from '../text.ts';
import { takeCopied } from './copied-lines.ts';
import {
  type PrescriptionPage,
  useDrugStart,
  useLastPrescription,
  useRxTemplates,
} from './data.ts';
import type { DraftSaver, DraftView } from './draft-saver.ts';
import { addedWords, DrugsCard } from './drugs-card.tsx';
import { AlertsAndSave, RxHeader } from './head.tsx';
import { IssueBar } from './issue-bar.tsx';
import { IssueDialog } from './issue-dialog.tsx';
import { LeaveQuestion } from './leave-question.tsx';
import { isolated, withCopied } from './model.ts';
import { AdviceCard, ChecksCard, FromFileCard } from './side-cards.tsx';
import { StaleChoice } from './stale-choice.tsx';
import { useRxText } from './text.ts';
import { useDeviceCheck } from './use-device-check.ts';
import {
  useDraft,
  useDraftSignals,
  useDraftView,
  useFreshAlerts,
  useKeptDraft,
} from './use-draft.ts';
import type { Asked } from './use-issue.ts';
import { type Change, useUndo } from './use-undo.ts';

/** «انسخ أدويتها إلى وصفة جديدة» led here: its lines join the draft, marked to be looked at. */
function useCopiedHere(tenantId: string, id: string, saver: DraftSaver, change: Change): void {
  const text = useRxText();
  const client = useQueryClient();
  useEffect(() => {
    const copied = takeCopied(client, tenantId, id);
    if (copied === null) return;
    const mark = { kind: 'copied', date: copied.date } as const;
    const added = withCopied(saver.view().lines, copied.lines, mark);
    change(
      added.count === 0 ? null : (c) => ({ ...c, lines: added.lines }),
      { now: true },
      addedWords(text, added, copied.from),
    );
    // `change` is a new function at each draw; what was held is taken once, so nothing repeats.
  }, [client, tenantId, id, saver, change, text]);
}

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
  keeps,
  closed,
  replaces,
  hidden,
}: {
  view: DraftView;
  /** The number of the cancelled one it takes the place of. */
  replaces: string | null;
  writing: boolean;
  online: boolean;
  /** What is typed goes to the device by itself. */
  keeps: boolean;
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
      {replaces !== null && (
        <Callout tone="info" title={text('replacing', { number: isolated(replaces) })}>
          {text('replacingText')}
        </Callout>
      )}
      {writing && !online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text(keeps ? 'offlineKeptText' : 'offlineText')}
        </Callout>
      )}
      {writing && hidden && (
        <Callout tone="info" title={text('listHiddenTitle')}>
          {text(online ? 'listHiddenText' : 'listHiddenOffline')}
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

/** Where a refused issue left off: the line is looked for once the dialog has given focus back. */
function goToLine(index: number): void {
  setTimeout(() => {
    const line = document.querySelector<HTMLElement>(`[data-line="${String(index)}"]`);
    line?.scrollIntoView({ block: 'center' });
    line?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }, 100);
}

export function PrescriptionView({
  tenantId,
  page,
  readAt,
  visit,
  reread,
  rereadVisit,
  onAllergy,
  gone,
}: {
  tenantId: string;
  page: PrescriptionPage;
  /** When the server gave `page`, its alerts with it (ms). */
  readAt: number;
  visit: Visit;
  /** Reads the draft again. */
  reread: () => void;
  rereadVisit: () => Promise<unknown>;
  /** An allergy was recorded here. */
  onAllergy: () => void;
  /** The draft was issued or deleted elsewhere: what says so, unless words of it are still here. */
  gone: ReactNode;
}) {
  const { prescription, patient, alerts } = page;
  const online = useOnline();
  const saver = useDraft(prescription);
  const view = useDraftView(saver);
  const kept = useKeptDraft(saver, prescription, patient.displayName);
  useDraftSignals(saver, prescription.id, reread);
  const { change, undo, close } = useUndo(saver, view);
  useFreshAlerts(view, alerts, reread);
  useCopiedHere(tenantId, prescription.id, saver, change);
  const navigate = useNavigate();
  // The issue dialog, over the draft as it was when it was opened.
  const [asked, setAsked] = useState<Asked | null>(null);
  // Issued or deleted here: nothing more is asked on the way to the visit.
  const [over, setOver] = useState(false);
  const { discard } = kept;
  useEffect(() => {
    if (!over) return;
    // Words left here, a free line never finished, went with it.
    void discard();
    void navigate({ to: '/visits/$id', params: { id: visit.id } });
  }, [over, discard, navigate, visit.id]);
  const closed = gone !== null || (view.state.kind === 'refused' && view.state.closed);
  const writing = prescription.allowed.includes('edit_prescription') && !closed;
  const start = useDrugStart(tenantId, writing);
  const last = useLastPrescription(tenantId, patient.id, writing);
  const templates = useRxTemplates(tenantId, writing);
  const { view: shown, check } = useDeviceCheck(view, alerts, { writing, online });
  const facts = { view: shown, visit, writing, online };
  // A bundle adds to the visit, and its drugs to the visit's last draft.
  const bundling = writing && visit.allowed.includes('edit_note');
  const bundles = useBundles({
    tenantId,
    // An allergy recorded here is on the draft's page first.
    visit: { ...visit, alerts },
    online,
    here: prescription.id,
    flush: () => saver.flush(),
    around: async (write) => {
      const done = await write();
      if (done) {
        reread();
        await rereadVisit();
      }
      return done;
    },
  });
  // Issued from here, the dialog still says so and prints it.
  if (gone !== null && !saver.unsaved && asked === null && !over) return gone;
  return (
    <div data-testid="prescription" className="flex flex-col gap-5">
      <RxCrumbs visit={visit} />
      <RxHeader page={page} />
      <AlertsAndSave {...facts} kept={kept} tenantId={tenantId} page={page} onChanged={onAllergy} />
      <Notices
        view={view}
        writing={writing}
        online={online}
        keeps={kept.keeps}
        closed={closed && asked === null && !over}
        replaces={prescription.replaces?.number ?? null}
        hidden={start.data?.listState.state === 'hidden'}
      />
      {bundles.applied}
      {bundling && bundles.dialog}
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
              bundle={bundling ? bundles.button : null}
              change={change}
              undo={undo}
              check={check}
              onUndoClose={close}
              reread={reread}
            />
            <div className="order-1 min-w-0 lg:order-none">
              <AdviceCard {...facts} change={change} />
            </div>
          </div>
          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
            <ChecksCard
              view={shown}
              page={page}
              writing={writing}
              onDevice={check === null ? null : momentOn(new Date(readAt).toISOString(), visit)}
            />
            <div className="order-2 min-w-0 lg:order-none">
              <FromFileCard page={page} visit={visit} />
            </div>
          </div>
        </div>
      )}
      <IssueBar
        visit={visit}
        page={page}
        view={view}
        saver={saver}
        writing={writing}
        online={online}
        onAsk={setAsked}
        onDiscarded={() => {
          setOver(true);
        }}
      />
      {asked !== null && (
        <IssueDialog
          tenantId={tenantId}
          page={page}
          asked={asked}
          onStale={(now) => {
            saver.adopt(now);
          }}
          onLine={(index) => {
            setAsked(null);
            reread();
            goToLine(index);
          }}
          onClose={(unsure) => {
            setAsked(null);
            if (unsure) reread();
          }}
          onFinish={() => {
            setOver(true);
          }}
        />
      )}
      {!over && <LeaveQuestion saver={saver} view={view} online={online} kept={kept} draft />}
    </div>
  );
}
