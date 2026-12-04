// «مراجع بدون موعد» (slice A-05-14; drawing `A05WalkIn`, approved 2026-12-01; spec A-05 criteria
// 5, 6, 13, 38; SCH-16; screen contract row `A05WalkIn`): the drawer over «الدور اليوم», opened
// from the board or a card's menu (that doctor chosen). The patient first (A-03's search, or the
// quick registration sent with the walk-in itself), then the doctor in a shift now with the place
// the walk-in would take, the visit type, and «إضافة وطباعة التذكرة» / «إضافة دون طباعة». The
// write keeps its command id until it is answered; a shift that ended before saving is said and
// the doctors read again; saved shows the number, the chart and the ticket.
import { Button, Callout, Select } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { BookPatient } from '../../appointments/book/book-appointment.tsx';
import { typesOf } from '../../appointments/book/model.ts';
import { ChosenPatient, PatientSearch } from '../../appointments/book/patient-step.tsx';
import { appointmentsKey, useTypes } from '../../appointments/data.ts';
import { SideFrame } from '../../appointments/frame.tsx';
import { useAppointmentText } from '../../appointments/text.ts';
import { useShell } from '../../providers.tsx';
import { command, queueWrites, todayKey } from '../data.ts';
import { type Printing, PrintSheet } from '../print-sheet.tsx';
import { useQueueText } from '../text.ts';
import { useWalkInOptions, useWalkInWrites, type WalkInResult } from './data.ts';
import { DoctorChoice, NoShiftNow, PlaceLine } from './doctors.tsx';
import {
  draftProblem,
  emptyDraft,
  newPatientOf,
  type QuickDraft,
  QuickWalkInPatient,
} from './new-patient.tsx';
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
  onClose,
}: {
  tenantId: string;
  branchId: string;
  timeZone: string;
  /** The card's doctor when opened from its menu. */
  doctorId: string | null;
  /** `patients.manage`: «تسجيل سريع» inside the walk-in. */
  canRegister: boolean;
  onClose: () => void;
}) {
  const text = useQueueText();
  const appointmentText = useAppointmentText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const options = useWalkInOptions(tenantId, branchId);
  const types = useTypes(tenantId, true);
  const writes = useWalkInWrites();
  const [patient, setPatient] = useState<BookPatient | null>(null);
  const [draft, setDraft] = useState<QuickDraft | null>(null);
  const [picked, setPicked] = useState<string | null>(doctorId);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [commandOf, setCommand] = useState(command);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [saved, setSaved] = useState<{
    result: WalkInResult;
    printed: boolean;
    doctor: string;
    room: string | null;
  } | null>(null);
  const [printing, setPrinting] = useState<Printing | null>(null);

  const doctors = options.data ?? [];
  const available = doctors.filter((d) => d.available);
  const doctor =
    available.find((d) => d.memberId === picked) ??
    (picked === null || !doctors.some((d) => d.memberId === picked) ? available[0] : undefined);
  const offered = typesOf(types.data ?? [], doctor?.memberId ?? null);
  const type = offered.find((t) => t.id === typeId) ?? offered[0];

  const blocked = patient
    ? null
    : draft
      ? draftProblem(draft) === 'similar'
        ? text('walkInNeedSimilar')
        : draftProblem(draft) === 'fields'
          ? text('walkInNeedNew')
          : null
      : text('walkInNeedPatient');
  const caption = blocked ?? (doctor ? null : text('walkInNeedDoctor'));

  function restart() {
    setPatient(null);
    setDraft(null);
    setSaved(null);
    setProblem(null);
    setCommand(command());
    void options.refetch();
  }

  async function add(print: boolean) {
    if (!doctor || !type || caption !== null) return;
    setBusy(true);
    setProblem(null);
    const answer = await writes.add({
      ...commandOf,
      branchId,
      doctorMemberId: doctor.memberId,
      typeId: type.id,
      patient: patient
        ? { patientId: patient.id }
        : { newPatient: newPatientOf(draft ?? emptyDraft()) },
    });
    setBusy(false);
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

  const foot = saved ? (
    <div className="flex flex-wrap justify-end gap-2">
      <Button variant="secondary" startIcon="plus" onClick={restart}>
        {text('walkInAnother')}
      </Button>
      <Button
        variant="secondary"
        startIcon="printer"
        onClick={() => {
          reprint(saved.result.entry.appointmentId);
        }}
      >
        {text('walkInReprint')}
      </Button>
      <Button variant="primary" onClick={onClose}>
        {text('walkInDone')}
      </Button>
    </div>
  ) : (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {caption !== null && <span className="me-auto text-caption text-text-muted">{caption}</span>}
      <Button variant="ghost" onClick={onClose}>
        {text('cancel')}
      </Button>
      <Button
        variant="secondary"
        disabled={caption !== null || !type}
        loading={busy}
        onClick={() => void add(false)}
      >
        {text('walkInAdd')}
      </Button>
      <Button
        variant="primary"
        startIcon="printer"
        disabled={caption !== null || !type}
        loading={busy}
        onClick={() => void add(true)}
      >
        {text('walkInAddPrint')}
      </Button>
    </div>
  );

  return (
    <SideFrame
      testId="queue-walk-in"
      title={text('walkIn')}
      description={text('walkInDescription')}
      onClose={onClose}
    >
      {saved ? (
        <WalkInSaved
          result={saved.result}
          doctor={saved.doctor}
          room={saved.room}
          printed={saved.printed}
          timeZone={timeZone}
        />
      ) : (
        <>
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
            {options.isError ? (
              <Callout tone="danger">{text('walkInOptionsFailed')}</Callout>
            ) : options.data && available.length === 0 ? (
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
