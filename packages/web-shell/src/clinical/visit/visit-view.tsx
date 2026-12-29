// An open visit (slice A-07-11; `A07Visit`, desktop, tablet and phone; spec A-07 criteria 1–7, 19,
// 20, 29–35, 38): the note is written or read by what `allowed` says, never by the role; beside it
// what the doctor needs from the chart. Vitals, diagnoses, services and the follow-up are each
// written by their own card (A-07-12), through `around`: one read of the visit after each write.
import { Callout, Tab, TabList, Tabs } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useIsPhone } from '../../auth/media.ts';
import { ReleaseCards } from '../../patient-app/release/cards.tsx';
import { holds } from '../../patients/data.ts';
import { Crumbs } from '../crumbs.tsx';
import { type Visit, writesNotes } from '../data.ts';
import { useDevice } from '../device/provider.tsx';
import { useDiagnosisStart } from '../diagnosis/data.ts';
import { DiagnosesCard } from '../diagnosis/diagnoses-card.tsx';
import { ProblemsCard } from '../diagnosis/problems-card.tsx';
import { VisitFilesCard } from '../files/visit-files-card.tsx';
import { PrescriptionsCard } from '../prescription/visit-card.tsx';
import { ReportsCard } from '../reports/entry.tsx';
import { useFavourites } from '../teeth/data.ts';
import { TeethMark } from '../teeth/mark.tsx';
import { AccessNotice, ClashNotices, LostNotices, MergedNotices } from '../teeth/notices.tsx';
import { barOf, isElsewhere, isWritten } from '../teeth/signing.ts';
import { TeethTab } from '../teeth/teeth-tab.tsx';
import { useDentalText } from '../teeth/text.ts';
import { useRecording } from '../teeth/use-recording.ts';
import { useVisitTeeth, type VisitTeeth } from '../teeth/use-teeth.ts';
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
import { AlertsAndSave, SlimHead, VisitHeader } from './visit-head.tsx';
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
type VisitTab = 'note' | 'teeth';

/** Everything recorded on the teeth of this visit, whichever tab is open. */
function useTeethOf({
  tenantId,
  visit,
  tab,
  during,
  made,
}: {
  tenantId: string;
  visit: Visit;
  tab: VisitTab;
  during: <T>(write: () => Promise<T>) => Promise<T>;
  made: (version: number) => void;
}) {
  const text = useDentalText();
  const phone = useIsPhone();
  const active = tab === 'teeth';
  const records = visit.teeth === 'record';
  // Each reading of the mouth is audited: it is read once somebody looks at it.
  const [opened, setOpened] = useState(active);
  if (active && !opened) setOpened(true);
  const teeth: VisitTeeth = useVisitTeeth({ tenantId, visit, opened, during, made });
  const rec = useRecording({ page: teeth, writes: records, text, phone, active });
  // An assistant records with those everybody starts from.
  const favourites = useFavourites(tenantId, records && opened && visit.own);
  return { text, phone, active, records, teeth, rec, favourites };
}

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
  // The dentist's own place in the visit opens first (criterion 1).
  const [picked, setTab] = useState<VisitTab>(visit.teeth === 'record' ? 'teeth' : 'note');
  const hasTeeth = visit.teeth !== null;
  const tab = hasTeeth ? picked : 'note';
  const dental = useTeethOf({
    tenantId,
    visit,
    tab,
    during,
    made: (version) => {
      saver.made(version);
    },
  });
  const { teeth, rec } = dental;
  const elsewhere = isElsewhere(useDevice().view, visit.id, teeth);
  // Also when the chart was taken away while something of it waits: it is told, never signed past.
  const owesTeeth = hasTeeth || teeth.saver.unsaved || elsewhere;
  const signing = useSigning({
    tenantId,
    visit,
    saver,
    teeth: owesTeeth
      ? {
          saver: teeth.saver,
          isWritten: () => isWritten({ ...teeth, view: teeth.saver.view() }),
          reread: teeth.reread,
          elsewhere,
        }
      : null,
    refetch,
    during,
  });
  const [copying, setCopying] = useState(false);
  const next = useNext({
    tenantId,
    visit,
    flush: async () =>
      (await Promise.all([saver.flush(), teeth.saver.flush()])).every((end) => end === 'saved'),
    session,
    online,
  });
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
  // The complaint that signing asks for is on the note.
  useEffect(() => {
    if (problem === 'empty') setTab('note');
  }, [problem]);
  const leaving = (
    <LeaveQuestion
      parts={[
        { saver, kept },
        { saver: teeth.saver, kept: teeth.kept },
      ]}
      begun={Object.keys(rec.drafts).length > 0}
      online={online}
      writing={writing}
    />
  );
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
        <LostNotices visit={visit} teeth={teeth} text={dental.text} />
        {leaving}
      </div>
    );
  const onTeeth = tab === 'teeth';
  const { text: words } = dental;
  return (
    <div data-testid="visit" data-state={visit.state} className="flex flex-col gap-5">
      <VisitCrumbs visit={visit} canOpen={canOpen} />
      {onTeeth ? (
        <SlimHead visit={visit} identity={words('identity')} />
      ) : (
        <VisitHeader visit={visit} />
      )}
      {hasTeeth && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Tabs
            value={tab}
            onValueChange={(to) => {
              setTab(to === 'teeth' ? 'teeth' : 'note');
            }}
          >
            <TabList aria-label={words('tabs')}>
              <Tab value="note">{words('tabNote')}</Tab>
              <Tab value="teeth">{words('tabTeeth')}</Tab>
            </TabList>
          </Tabs>
          {/* Over the note it is told only when it is not simply saved: the note says its own. */}
          {(onTeeth || (dental.records && teeth.view.state.kind !== 'saved')) && (
            <TeethMark visit={visit} teeth={teeth} text={words} />
          )}
        </div>
      )}
      {!onTeeth && (
        <AlertsAndSave
          visit={visit}
          state={view.state}
          writing={writing}
          online={online}
          keeps={kept.keeps}
        />
      )}
      <VisitNotices
        visit={visit}
        view={view}
        writing={writing}
        online={online}
        session={session}
        kept={kept}
        savedAt={saver.savedAt}
        onTeeth={onTeeth}
      />
      {owesTeeth && <ClashNotices visit={visit} teeth={teeth} text={words} />}
      {owesTeeth && <LostNotices visit={visit} teeth={teeth} text={words} />}
      {onTeeth && <MergedNotices page={teeth} rec={rec} text={words} />}
      {onTeeth && (
        <AccessNotice
          access={visit.teeth}
          isOpen={visit.state === 'draft'}
          offline={online ? null : { kept: teeth.kept.keeps }}
          text={words}
        />
      )}
      {writing && problem !== null && <SignNotice problem={problem} />}
      {bundles.applied}
      {writing && bundles.dialog}
      {/* Both stay as they were left: a chosen tooth, a value typed and not saved. */}
      {hasTeeth && (
        <div role="tabpanel" aria-label={words('tabTeeth')} hidden={!onTeeth}>
          <TeethTab
            page={teeth}
            rec={rec}
            text={words}
            phone={dental.phone}
            active={onTeeth}
            alerts={visit.alerts}
            favourites={dental.favourites}
          />
        </div>
      )}
      <div
        {...(hasTeeth ? { role: 'tabpanel', 'aria-label': words('tabNote') } : {})}
        hidden={onTeeth}
        className={onTeeth ? undefined : 'grid grid-cols-1 items-start gap-5 lg:grid-cols-3'}
      >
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
        teeth={
          owesTeeth
            ? barOf(words, { visit, teeth, rec, inFront: onTeeth && writing, elsewhere })
            : null
        }
      />
      {leaving}
    </div>
  );
}
