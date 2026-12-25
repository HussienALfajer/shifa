// «مراجع بدون موعد» (slice A-05-14; drawing `A05WalkIn`, approved 2026-12-01; spec A-05 criteria
// 5, 6, 13, 38; SCH-16; screen contract row `A05WalkIn`): the drawer over «الدور اليوم», opened
// from the board or a card's menu (that doctor chosen). The patient first (A-03's search, or the
// quick registration sent with the walk-in itself), then the doctor in a shift now with the place
// the walk-in would take, the visit type, and «إضافة وطباعة التذكرة» / «إضافة دون طباعة». The
// write keeps its command id until it is answered; a shift that ended before saving is said and
// the doctors read again; saved shows the number, the chart and the ticket. A-05-13: offline (or
// behind a pending outbox) it works from the device's store (`offline.tsx`), and a walk-in whose
// online write got no answer is queued with the same command id.
import { Button, Callout, Select } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import type { BookPatient } from '../../appointments/book/book-appointment.tsx';
import { typesOf } from '../../appointments/book/model.ts';
import { ChosenPatient, PatientSearch } from '../../appointments/book/patient-step.tsx';
import { appointmentsKey, useTypes } from '../../appointments/data.ts';
import { SideFrame } from '../../appointments/frame.tsx';
import { useAppointmentText } from '../../appointments/text.ts';
import type { LocalDay } from '../../offline/local-day.ts';
import { storedTicket, type TicketPlace } from '../../offline/ticket.ts';
import { useOffline } from '../../offline/use-offline.tsx';
import { useShell } from '../../providers.tsx';
import { command, type Envelope, queueWrites, todayKey } from '../data.ts';
import { type Printing, PrintSheet } from '../print-sheet.tsx';
import { useQueueText } from '../text.ts';
import { useWalkInOptions, useWalkInWrites, type WalkInResult } from './data.ts';
import { DoctorChoice, NoShiftNow, PlaceLine } from './doctors.tsx';
import { WalkInFoot } from './foot.tsx';
import {
  draftProblem,
  emptyDraft,
  newPatientOf,
  type QuickDraft,
  QuickWalkInPatient,
} from './new-patient.tsx';
import {
  OfflinePatientSearch,
  offlineDoctors,
  queueWalkIn,
  type SavedOffline,
  WalkInSavedOffline,
} from './offline.tsx';
import { WalkInSaved } from './saved.tsx';

type Problem =
  | { kind: 'gone'; doctor: string }
  | { kind: 'noAnswer' }
  | { kind: 'taken' }
  | { kind: 'refused' };

export function WalkInDrawer({
  tenantId,
  branchId,
  timeZone,
  doctorId,
  canRegister,
  local,
  place,
  preset = null,
  onClose,
}: {
  /** The chart chosen before opening («مراجع بدون موعد» from «بعد المزامنة», A-05-16). */
  preset?: BookPatient | null;
  /** The names and origin a ticket «مؤقت» prints (A-05-16). */
  place: TicketPlace;
  tenantId: string;
  branchId: string;
  timeZone: string;
  /** The card's doctor when opened from its menu. */
  doctorId: string | null;
  /** `patients.manage`: «تسجيل سريع» inside the walk-in. */
  canRegister: boolean;
  /** Offline, or behind a pending outbox: the day the device holds (A-05-13). */
  local: LocalDay | null;
  onClose: () => void;
}) {
  const text = useQueueText();
  const appointmentText = useAppointmentText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const options = useWalkInOptions(tenantId, branchId);
  const types = useTypes(tenantId, true);
  const writes = useWalkInWrites();
  const [patient, setPatient] = useState<BookPatient | null>(preset);
  const [draft, setDraft] = useState<QuickDraft | null>(null);
  const [picked, setPicked] = useState<string | null>(doctorId);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [commandOf, setCommand] = useState(command);
  // The command's device time is the first press's (the drawer may stay open a while: review N7);
  // a retry of the same command keeps it.
  const stamped = useRef<string | null>(null);
  const pressed = (): Envelope => {
    if (stamped.current === commandOf.commandId) return commandOf;
    const env = { ...commandOf, deviceTime: new Date().toISOString() };
    stamped.current = env.commandId;
    setCommand(env);
    return env;
  };
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [saved, setSaved] = useState<{
    result: WalkInResult;
    printed: boolean;
    doctor: string;
    room: string | null;
  } | null>(null);
  const [printing, setPrinting] = useState<Printing | null>(null);
  const [savedOffline, setSavedOffline] = useState<SavedOffline | null>(null);
  const offline = useOffline();
  const queued = local !== null;

  const doctors = local ? offlineDoctors(local) : (options.data ?? []);
  const available = doctors.filter((d) => d.available);
  const doctor =
    available.find((d) => d.memberId === picked) ??
    (picked === null || !doctors.some((d) => d.memberId === picked) ? available[0] : undefined);
  const offered = local
    ? local.types.map((t) => ({ id: t.id, name: t.name }))
    : typesOf(types.data ?? [], doctor?.memberId ?? null);
  const type = offered.find((t) => t.id === typeId) ?? offered[0];

  const blocked = patient ? null : draft ? draftProblem(draft) : 'walkInNeedPatient';
  const caption = blocked ? text(blocked) : doctor ? null : text('walkInNeedDoctor');

  function restart() {
    setPatient(null);
    setDraft(null);
    setSaved(null);
    setSavedOffline(null);
    setProblem(null);
    setCommand(command());
    void options.refetch();
  }

  /** The walk-in's ticket «مؤقت» from the store (its appointment is the command's id). */
  async function printOffline(appointmentId: string, copy: boolean) {
    const ticket = offline.db ? await storedTicket(offline.db, appointmentId, place) : null;
    if (ticket) setPrinting({ kind: 'ticket', ticket: { ...ticket, copy }, timeZone });
    else setProblem({ kind: 'refused' });
  }

  /** Offline: the chart (when new) and the walk-in queued on the device. */
  async function addOffline(env: Envelope, print: boolean) {
    const day = offline.local;
    if (!offline.db || !day || !doctor || !type) return;
    const fresh = draft ?? emptyDraft();
    const result = await queueWalkIn(
      offline.db,
      day,
      env,
      { branchId, doctor, typeId: type.id },
      patient
        ? { chosen: patient }
        : {
            draft: newPatientOf(fresh),
            name: [fresh.given, fresh.father, fresh.family].filter((n) => n.trim()).join(' '),
          },
    );
    setCommand(command());
    await offline.refresh();
    setSavedOffline({ ...result, printed: print });
    if (print) await printOffline(result.appointmentId, false);
  }

  async function add(print: boolean) {
    if (!doctor || !type || caption !== null) return;
    setBusy(true);
    setProblem(null);
    const env = pressed();
    if (queued) {
      await addOffline(env, print);
      setBusy(false);
      return;
    }
    const answer = await writes.add({
      ...env,
      branchId,
      doctorMemberId: doctor.memberId,
      typeId: type.id,
      patient: patient
        ? { patientId: patient.id }
        : { newPatient: newPatientOf(draft ?? emptyDraft()) },
    });
    setBusy(false);
    if (answer.kind === 'noAnswer' && answer.network && offline.local) {
      // No answer at all: kept on the device with the same id (A-05-09 replays it if it landed).
      offline.queue?.lost();
      await addOffline(env, print);
      return;
    }
    if (answer.kind === 'noAnswer') {
      setProblem({ kind: 'noAnswer' });
      return;
    }
    // Answered: the next press is a new command.
    setCommand(command());
    if (answer.kind === 'refused') {
      if (answer.code === 'no_shift_now') {
        setProblem({ kind: 'gone', doctor: doctor.name });
        setPicked(null);
        void options.refetch();
      } else if (answer.code === 'command_id_taken') {
        // The lost press may have been saved, then the walk-in changed: say so before a second.
        setProblem({ kind: 'taken' });
        void queryClient.invalidateQueries({ queryKey: todayKey(tenantId, branchId) });
      } else if (answer.code === 'possible_duplicate' && answer.candidates.length > 0) {
        // The save found charts the check did not: offered as the check's own (audit PAT-04).
        setDraft((d) => (d ? { ...d, candidates: answer.candidates, ack: false } : d));
      } else setProblem({ kind: 'refused' });
      return;
    }
    setSaved({
      result: answer.value,
      printed: print,
      doctor: doctor.name,
      room: doctor.room?.name ?? null,
    });
    if (print) setPrinting({ kind: 'ticket', ticket: answer.value.ticket, timeZone });
    void queryClient.invalidateQueries({ queryKey: todayKey(tenantId, branchId) });
    void queryClient.invalidateQueries({ queryKey: appointmentsKey(tenantId) });
  }

  function reprint(appointmentId: string) {
    void queueWrites(shell.api)
      .ticket(appointmentId)
      .then((result) => {
        if (result.kind === 'ok') setPrinting({ kind: 'ticket', ticket: result.value, timeZone });
        else setProblem({ kind: 'refused' });
      });
  }

  const foot = (
    <WalkInFoot
      state={savedOffline ? 'savedOffline' : saved ? 'saved' : queued ? 'offline' : 'online'}
      caption={caption}
      busy={busy}
      ready={caption === null && type !== undefined}
      onAdd={(print) => void add(print)}
      onAnother={restart}
      onReprint={() => {
        if (saved) reprint(saved.result.entry.appointmentId);
        else if (savedOffline) void printOffline(savedOffline.appointmentId, true);
      }}
      onClose={onClose}
    />
  );

  return (
    <SideFrame
      testId="queue-walk-in"
      title={text('walkIn')}
      description={text('walkInDescription')}
      onClose={onClose}
    >
      {savedOffline ? (
        <WalkInSavedOffline saved={savedOffline} />
      ) : saved ? (
        <WalkInSaved
          result={saved.result}
          doctor={saved.doctor}
          room={saved.room}
          printed={saved.printed}
          timeZone={timeZone}
        />
      ) : (
        <>
          {queued && (
            <Callout tone="warning" data-testid="walk-in-offline">
              {text('walkInOfflineNote')}
            </Callout>
          )}
          {problem?.kind === 'gone' && (
            <Callout tone="danger" title={text('walkInGoneTitle', { doctor: problem.doctor })}>
              {text('walkInGoneBody')}
            </Callout>
          )}
          {problem?.kind === 'noAnswer' && <Callout tone="danger">{text('noAnswer')}</Callout>}
          {problem?.kind === 'refused' && <Callout tone="danger">{text('refused')}</Callout>}
          {problem?.kind === 'taken' && (
            <Callout tone="warning">{text('walkInCommandTaken')}</Callout>
          )}
          <section aria-label={text('walkInPatient')} className="flex flex-col gap-3">
            <h3 className="m-0 text-body font-semibold">{text('walkInPatient')}</h3>
            {patient ? (
              <ChosenPatient
                patient={patient}
                next={null}
                onChange={() => {
                  setPatient(null);
                }}
              />
            ) : draft ? (
              <>
                <p className="m-0 text-caption text-text-muted">{text('walkInNewChart')}</p>
                <QuickWalkInPatient
                  draft={draft}
                  onChange={(patch) => {
                    setDraft((d) => (d ? { ...d, ...patch } : d));
                  }}
                  onChoose={(p) => {
                    setPatient(p);
                    setDraft(null);
                  }}
                />
                <div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setDraft(null);
                    }}
                  >
                    {appointmentText('goBack')}
                  </Button>
                </div>
              </>
            ) : local ? (
              <OfflinePatientSearch
                local={local}
                onChoose={setPatient}
                onQuick={
                  canRegister
                    ? () => {
                        setDraft(emptyDraft());
                      }
                    : null
                }
              />
            ) : (
              <PatientSearch
                onChoose={setPatient}
                onQuick={
                  canRegister
                    ? () => {
                        setDraft(emptyDraft());
                      }
                    : null
                }
              />
            )}
          </section>
          <section aria-label={text('walkInDoctor')} className="flex flex-col gap-3">
            {options.isError && !queued ? (
              <Callout tone="danger">{text('walkInOptionsFailed')}</Callout>
            ) : (queued || options.data) && available.length === 0 ? (
              <NoShiftNow doctors={doctors} timeZone={timeZone} />
            ) : (
              <>
                <DoctorChoice
                  doctors={doctors}
                  chosen={doctor?.memberId ?? null}
                  timeZone={timeZone}
                  onChoose={(id) => {
                    setPicked(id);
                    setProblem(null);
                  }}
                />
                {doctor && <PlaceLine doctor={doctor} />}
                {doctor && (
                  <Select
                    label={text('walkInType')}
                    items={offered.map((t) => ({ value: t.id, label: t.name }))}
                    value={type?.id ?? null}
                    onValueChange={setTypeId}
                    {...(offered.length === 0 ? { error: text('walkInTypesNone') } : {})}
                  />
                )}
              </>
            )}
          </section>
        </>
      )}
      {foot}
      {printing && <PrintSheet printing={printing} />}
    </SideFrame>
  );
}
