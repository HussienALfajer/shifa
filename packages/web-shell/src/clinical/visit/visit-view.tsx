// An open visit (slice A-07-11; `A07Visit`, desktop, tablet and phone; spec A-07 criteria 1–7, 19,
// 20, 29–35, 38): the note is written or read by what `allowed` says, never by the role; beside it
// what the doctor needs from the chart. Vitals, diagnoses, services and the follow-up are each
// written by their own card (A-07-12), through `around`: one read of the visit after each write.
import { Tab, TabList, Tabs } from '@shifa/ui';
import { type ReactNode, useEffect, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { ReleaseCards } from '../../patient-app/release/cards.tsx';
import { TeethNotSigned } from '../../patient-app/release/teeth-card.tsx';
import { useTeethSending } from '../../patient-app/release/use-teeth-sending.tsx';
import { holds } from '../../patients/data.ts';
import { ChargeQuestion } from '../charging/question.tsx';
import { VisitAccount } from '../charging/visit-account.tsx';
import { useInvoicesAgain, VisitMoneyOf } from '../charging/visit-money.tsx';
import { useChargingText } from '../charging/words.ts';
import { type Visit, writesNotes } from '../data.ts';
import { useDevice } from '../device/provider.tsx';
import { useDiagnosisStart } from '../diagnosis/data.ts';
import { DiagnosesCard } from '../diagnosis/diagnoses-card.tsx';
import { ProblemsCard } from '../diagnosis/problems-card.tsx';
import { PatientTeeth, teethAtAge } from '../files/patient-teeth.ts';
import { VisitFilesCard } from '../files/visit-files-card.tsx';
import { InPlans } from '../plans/in-plans.tsx';
import { ReleasePlans } from '../plans/release-plans.tsx';
import { VisitPlans } from '../plans/visit-plans.tsx';
import { usePlansText } from '../plans/words.ts';
import { PrescriptionsCard } from '../prescription/visit-card.tsx';
import { ReportsCard } from '../reports/entry.tsx';
import { TeethMark } from '../teeth/mark.tsx';
import { LinesDialog, TeethInNote } from '../teeth/note-lines.tsx';
import { AccessNotice, ClashNotices, LostNotices, MergedNotices } from '../teeth/notices.tsx';
import { DayBar, DayNotice } from '../teeth/old-day.tsx';
import { barOf, isElsewhere, isWritten } from '../teeth/signing.ts';
import { TeethTab } from '../teeth/teeth-tab.tsx';
import { TEETH_SECTION, useTeethNote } from '../teeth/use-teeth-note.ts';
import { useBundles } from '../templates/bundle-button.tsx';
import { sectionTitle, useClinicalText } from '../text.ts';
import { AddendaCard } from './addenda.tsx';
import { FollowUpCard } from './follow-up-card.tsx';
import { LeaveQuestion } from './leave.tsx';
import { useNext } from './next-button.tsx';
import { NoteCard } from './note-card.tsx';
import { UnsavedText, VisitNotices } from './notices.tsx';
import { FromFileCard, ReadNote } from './read-cards.tsx';
import { ServicesCard } from './services-card.tsx';
import { useKept, useNote, useNoteView, useVisitSignals } from './use-note.ts';
import { useSigning } from './use-signing.ts';
import { subjectOf, useTeethOf, type VisitTab } from './use-teeth-of.ts';
import { VisitBar } from './visit-bar.tsx';
import { AlertsAndSave, SlimHead, VisitHeader } from './visit-head.tsx';
import { SignNotice, VisitCrumbs } from './visit-parts.tsx';
import { VitalsCard } from './vitals-card.tsx';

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
  const plansText = usePlansText();
  const charging = useChargingText();
  const session = useSignedIn();
  const online = useOnline();
  const saver = useNote(visit);
  const kept = useKept(visit, saver);
  const view = useNoteView(saver);
  const { reread, during, filesChanged, papersChanged } = useVisitSignals(tenantId, visit, saver);
  const invoicesAgain = useInvoicesAgain(tenantId);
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
    charged: () => {
      papersChanged();
      invoicesAgain();
    },
  });
  const { teeth, rec, reading } = dental;
  const elsewhere = isElsewhere(useDevice().view, visit.id, teeth);
  // Also when the chart was taken away while something of it waits: it is told, never signed past.
  const owesTeeth = hasTeeth || teeth.saver.unsaved || elsewhere;
  const sending = useTeethSending(tenantId, visit, online);
  const note = useTeethNote({ visit, teeth, saver, view, writing, text: dental.text });
  const [adding, setAdding] = useState(false);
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
  const onNote = tab === 'note';
  const { text: words } = dental;
  const day = onTeeth ? reading.day : null;
  const subject = subjectOf({ tenantId, visit, online, onChanged: filesChanged });
  // What is charged comes of what is done on the teeth: beside them, and on no day but today's.
  const hasAccount = (visit.teeth === 'record' || visit.teeth === 'read') && day === null;
  const [asked] = teeth.view.asks;
  const teethHere =
    visit.teeth === 'record' || visit.teeth === 'read'
      ? (teeth.view.mouth?.teeth ?? teethAtAge(visit.patient.age.years))
      : null;
  return (
    <div data-testid="visit" data-state={visit.state} className="flex flex-col gap-5">
      <VisitCrumbs visit={visit} canOpen={canOpen} />
      {onNote ? (
        <VisitHeader visit={visit} />
      ) : (
        <SlimHead visit={visit} identity={words('identity')} />
      )}
      {day !== null && teeth.view.mouth !== null && (
        <DayNotice mouth={teeth.view.mouth} day={day} text={words} />
      )}
      {hasTeeth && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Tabs
            value={tab}
            onValueChange={(to) => {
              setTab(to === 'teeth' || to === 'plans' ? to : 'note');
            }}
          >
            <TabList aria-label={words('tabs')}>
              <Tab value="note">{words('tabNote')}</Tab>
              <Tab value="teeth">{words('tabTeeth')}</Tab>
              <Tab value="plans">{plansText('tabPlans')}</Tab>
            </TabList>
          </Tabs>
          {/* Over the note it is told only when it is not simply saved: the note says its own. */}
          {(onTeeth || (dental.records && teeth.view.state.kind !== 'saved')) && (
            <TeethMark visit={visit} teeth={teeth} text={words} />
          )}
        </div>
      )}
      {onNote && (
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
        onTeeth={!onNote}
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
          <InPlans
            of={{ tenantId, patientId: visit.patient.id, branchId: visit.branchId }}
            enabled={visit.teeth === 'record' || visit.teeth === 'read'}
            view={reading.page.view}
          >
            <VisitMoneyOf tenantId={tenantId} visit={visit} enabled={onTeeth && hasAccount}>
              <TeethTab
                reading={reading}
                subject={subject}
                account={hasAccount ? <VisitAccount visit={visit} view={teeth.view} /> : null}
                rec={rec}
                text={words}
                phone={dental.phone}
                active={onTeeth}
                alerts={visit.alerts}
                favourites={dental.favourites}
              />
            </VisitMoneyOf>
          </InPlans>
        </div>
      )}
      {hasTeeth && (
        <VisitPlans
          visit={visit}
          tenantId={tenantId}
          teeth={dental.records ? teeth : null}
          active={tab === 'plans'}
        />
      )}
      <div
        {...(hasTeeth ? { role: 'tabpanel', 'aria-label': words('tabNote') } : {})}
        hidden={!onNote}
        className={!onNote ? undefined : 'grid grid-cols-1 items-start gap-5 lg:grid-cols-3'}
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
              teethAction={
                note !== null && (
                  <TeethInNote
                    note={note}
                    text={words}
                    disabled={signing.locked}
                    onAdd={() => {
                      setAdding(true);
                    }}
                  />
                )
              }
            />
          ) : (
            <ReadNote visit={visit} />
          )}
          {visit.state === 'signed' && (
            <AddendaCard visit={visit} online={online} onAdded={around} />
          )}
          {visit.state === 'signed' && (
            <ReleaseCards
              tenantId={tenantId}
              visit={visit}
              online={online}
              read={sending.read}
              onSendTeeth={sending.open}
            />
          )}
          {visit.state === 'signed' && visit.teeth !== null && (
            <ReleasePlans tenantId={tenantId} visit={visit} online={online} />
          )}
          {visit.state === 'draft' && visit.teeth === 'record' && <TeethNotSigned />}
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
            onChanged={papersChanged}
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
          <PatientTeeth value={teethHere}>
            <VisitFilesCard visit={visit} onChanged={filesChanged} />
          </PatientTeeth>
        </div>
      </div>
      {/* Nothing of the visit is signed from its plans (design/screens/dental-plans). */}
      {tab !== 'plans' && day === null && (
        <VisitBar
          visit={visit}
          writing={writing}
          conflict={conflict}
          online={online}
          copying={copying}
          signing={signing}
          problem={problem}
          next={next}
          sending={hasTeeth ? sending : null}
          teeth={
            owesTeeth
              ? barOf(words, {
                  visit,
                  teeth,
                  rec,
                  note,
                  section: sectionTitle(text, TEETH_SECTION),
                  onAdd: () => {
                    setAdding(true);
                  },
                  inFront: onTeeth && writing,
                  elsewhere,
                })
              : null
          }
        />
      )}
      {day !== null && (
        <DayBar
          mouth={teeth.view.mouth}
          day={day}
          text={words}
          onBack={() => {
            reading.goTo(null);
          }}
        />
      )}
      {adding && note !== null && (
        <LinesDialog
          note={note}
          text={words}
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
      {asked !== undefined && (
        <ChargeQuestion
          key={asked.commandId + String(asked.again)}
          asked={asked}
          patient={visit.patient}
          branchId={visit.branchId}
          onAnswer={(charges) => {
            teeth.saver.answer(asked.commandId, charges);
            if (charges === null) rec.say(charging('nothingRecorded'));
          }}
        />
      )}
      {sending.dialog}
      {leaving}
    </div>
  );
}
