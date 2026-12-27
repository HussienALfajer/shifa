// An open visit (slice A-07-11; `A07Visit`, desktop, tablet and phone; spec A-07 criteria 1–7, 19,
// 20, 29–35, 38): the note is written or read by what `allowed` says, never by the role; beside it
// what the doctor needs from the chart. Vitals, diagnoses, services and the follow-up are each
// written by their own card (A-07-12), through `around`: one read of the visit after each write.
import { Callout } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { ReleaseCards } from '../../patient-app/release/cards.tsx';
import { holds } from '../../patients/data.ts';
import { Crumbs } from '../crumbs.tsx';
import { type Visit, writesNotes } from '../data.ts';
import { useDiagnosisStart } from '../diagnosis/data.ts';
import { DiagnosesCard } from '../diagnosis/diagnoses-card.tsx';
import { ProblemsCard } from '../diagnosis/problems-card.tsx';
import { VisitFilesCard } from '../files/visit-files-card.tsx';
import { PrescriptionsCard } from '../prescription/visit-card.tsx';
import { ReportsCard } from '../reports/entry.tsx';
import { useBundles } from '../templates/bundle-button.tsx';
import { dateOn, useClinicalText } from '../text.ts';
import { AddendaCard } from './addenda.tsx';
import { FollowUpCard } from './follow-up-card.tsx';
import { LeaveQuestion } from './leave.tsx';
import { useNext } from './next-button.tsx';
import { NoteCard } from './note-card.tsx';
import { UnsavedText, VisitNotices } from './notices.tsx';
import { FromFileCard, ReadNote } from './read-cards.tsx';
import { ServicesCard } from './services-card.tsx';
import { useKept, useNote, useNoteView, useVisitSignals } from './use-note.ts';
import { PROBLEM_WORD, type SignProblem, useSigning } from './use-signing.ts';
import { VisitBar } from './visit-bar.tsx';
import { AlertsAndSave, VisitHeader } from './visit-head.tsx';
import { VitalsCard } from './vitals-card.tsx';

function VisitCrumbs({ visit, canOpen }: { visit: Visit; canOpen: boolean }) {
  const text = useClinicalText();
  const name = visit.patient.displayName;
  // One's own draft of today came from the queue; every other visit is reached from its chart.
  if (visit.own && visit.state === 'draft' && visit.appointment !== null)
    return (
      <Crumbs
        items={[
          <Link key="queue" to="/queue/mine">
            {text('myQueue')}
          </Link>,
          text('visit'),
          name,
        ]}
      />
    );
  return (
    <Crumbs
      items={[
        canOpen ? (
          <Link key="chart" to="/patients/$id" params={{ id: visit.patient.id }}>
            {name}
          </Link>
        ) : (
          name
        ),
        text('visitOf', { date: dateOn(visit.createdAt, visit.timeZone) }),
      ]}
    />
  );
}

/** Mounted by each refused press: the page goes to it, the button that was pressed is far below. */
function SignNotice({ problem }: { problem: SignProblem }) {
  const text = useClinicalText();
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // An empty visit goes to the chief complaint instead (the note card).
    if (problem !== 'empty') place.current?.scrollIntoView({ block: 'center' });
  }, [problem]);
  const stale = problem === 'stale';
  return (
    <div ref={place}>
      <Callout
        data-testid="sign-problem"
        tone={stale ? 'warning' : 'danger'}
        title={text(stale ? 'staleTitle' : 'refusedSignTitle')}
      >
        {text(PROBLEM_WORD[problem])}
      </Callout>
    </div>
  );
}

const COMPLAINT = 'chief_complaint';

export function VisitView({
  tenantId,
  visit,
  refetch,
  gone,
}: {
  tenantId: string;
  visit: Visit;
  refetch: () => Promise<Visit | null>;
  /** The visit is no longer this member's to see: what says so, over their own unsaved words. */
  gone: ReactNode;
}) {
  const text = useClinicalText();
  const session = useSignedIn();
  const online = useOnline();
  const saver = useNote(visit);
  const kept = useKept(visit, saver);
  const view = useNoteView(saver);
  const { reread, during, filesChanged } = useVisitSignals(tenantId, visit, saver);
  const refused = view.state.kind === 'refused';
  const writing = visit.allowed.includes('edit_note') && !refused;
  const conflict = view.sections.some((s) => s.conflict !== null);
  const signing = useSigning({ tenantId, visit, saver, refetch, during });
  const [copying, setCopying] = useState(false);
  const next = useNext({ tenantId, visit, saver, session, online });
  // Why the note is taken no more is on the server: signed elsewhere, or no longer one's own.
  useEffect(() => {
    if (refused) void reread();
  }, [refused, reread]);
  // A card's own write: the visit is read once after it, and its own signal reads nothing more.
  const around = (write: () => Promise<boolean>) =>
    during(async () => {
      const done = await write();
      const fresh = done ? await refetch() : null;
      if (fresh) saver.made(fresh.version);
      return done;
    });
  const complaint = view.sections.find((s) => s.linkId === COMPLAINT)?.text.trim() ?? '';
  // Written or added meanwhile: the reason for the refusal is gone.
  const filled = complaint !== '' || visit.diagnoses.length > 0;
  const problem = signing.problem === 'empty' && filled ? null : signing.problem;
  const diagnosing = visit.allowed.includes('add_diagnosis');
  const start = useDiagnosisStart(tenantId, visit.patient.id, diagnosing);
  const canOpen = holds(session, 'patients.view');
  const bundles = useBundles({
    tenantId,
    visit,
    // Being signed: nothing joins what is signed.
    online: online && !signing.locked,
    flush: async () => (await saver.flush()) === 'saved',
    around,
  });

  if (gone !== null)
    return (
      <div className="flex flex-col gap-5">
        {gone}
        <UnsavedText view={view} kept={kept} />
        <LeaveQuestion saver={saver} view={view} online={online} kept={kept} writing={writing} />
      </div>
    );
  return (
    <div data-testid="visit" data-state={visit.state} className="flex flex-col gap-5">
      <VisitCrumbs visit={visit} canOpen={canOpen} />
      <VisitHeader visit={visit} />
      <AlertsAndSave
        visit={visit}
        state={view.state}
        writing={writing}
        online={online}
        keeps={kept.keeps}
      />
      <VisitNotices
        visit={visit}
        view={view}
        writing={writing}
        online={online}
        session={session}
        kept={kept}
        savedAt={saver.savedAt}
      />
      {writing && problem !== null && <SignNotice problem={problem} />}
      {bundles.applied}
      {writing && bundles.dialog}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          {writing ? (
            <NoteCard
              tenantId={tenantId}
              visit={visit}
              saver={saver}
              view={view}
              online={online}
              locked={signing.locked}
              copying={copying}
              onCopying={setCopying}
              complaintError={problem === 'empty' ? text('refusedSign') : null}
              planAction={bundles.button}
            />
          ) : (
            <ReadNote visit={visit} />
          )}
          {visit.state === 'signed' && (
            <AddendaCard visit={visit} online={online} onAdded={around} />
          )}
          {visit.state === 'signed' && (
            <ReleaseCards tenantId={tenantId} visit={visit} online={online} />
          )}
          <DiagnosesCard
            tenantId={tenantId}
            visit={visit}
            start={start}
            online={online}
            around={around}
          />
          <PrescriptionsCard
            tenantId={tenantId}
            visit={visit}
            online={online}
            onChanged={filesChanged}
          />
          {writesNotes(session) && <ReportsCard patientId={visit.patient.id} visitId={visit.id} />}
          <ServicesCard tenantId={tenantId} visit={visit} online={online} around={around} />
          <FollowUpCard tenantId={tenantId} visit={visit} online={online} onBooked={refetch} />
        </div>
        {/* One column on a tablet or a phone: the vitals just taken are read before writing. */}
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
          <div className="order-first min-w-0 lg:order-none">
            <VitalsCard tenantId={tenantId} visit={visit} online={online} around={around} />
          </div>
          {diagnosing && (
            <ProblemsCard
              tenantId={tenantId}
              patientId={visit.patient.id}
              timeZone={visit.timeZone}
              start={start}
              online={online}
            />
          )}
          <FromFileCard visit={visit} canOpen={canOpen} />
          <VisitFilesCard visit={visit} onChanged={filesChanged} />
        </div>
      </div>
      <VisitBar
        visit={visit}
        writing={writing}
        conflict={conflict}
        online={online}
        copying={copying}
        signing={signing}
        problem={problem}
        next={next}
      />
      <LeaveQuestion saver={saver} view={view} online={online} kept={kept} writing={writing} />
    </div>
  );
}
