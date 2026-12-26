// «مراجع بدون موعد» offline (slice A-05-13; drawing `A05WalkIn` `offline` and `savedOffline`;
// spec A-05 criteria 22, 41; contract row "«مراجع بدون موعد» Offline"): the patient searched in
// the device's store (the text never leaves it), the doctors in a shift now from the store's cards,
// a chart registered as `register_patient` with a file number minted here («م-0012»), and the
// walk-in as `add_walk_in` (`patientRef` the chart's id or that command's id) with «م17» and its
// token. Saved offline shows the number large with «رقم مؤقت»; the ticket «مؤقت» prints from
// «حفظ وطباعة» and «إعادة طباعة» (A-05-16).
import { Button, Callout, DescriptionList, Input, RecordList } from '@shifa/ui';
import { useState } from 'react';
import type { BookPatient } from '../../appointments/book/book-appointment.tsx';
import { useAppointmentText } from '../../appointments/text.ts';
import type { LocalDay } from '../../offline/local-day.ts';
import { fileLabel, mintFile, mintTicket, mintToken, ticketLabel } from '../../offline/mint.ts';
import { searchLocal } from '../../offline/search.ts';
import { enqueue, type OfflineDb } from '../../offline/store.ts';
import type { Envelope } from '../data.ts';
import { useQueueText } from '../text.ts';
import type { NewPatient, WalkInDoctor } from './data.ts';

/** The doctors of today from the store's cards: available while their shift is live. */
export function offlineDoctors(local: LocalDay): WalkInDoctor[] {
  const ruleOf = (memberId: string): WalkInDoctor['rule'] => {
    const kept = local.settings.doctors.find((d) => d.memberId === memberId);
    return kept ? { rule: kept.walkInRule, n: kept.n } : { rule: 'every_n', n: 2 };
  };
  return local.day.cards.map((shown) => {
    // The shift now, while the board may still show the one before it (patients wait there).
    const card =
      local.cards.find((c) => c.doctor.memberId === shown.doctor.memberId && c.state === 'live') ??
      shown;
    const live = card.state === 'live';
    const last = card.waiting.at(-1);
    const numbers = [card.inRoom, ...card.waiting, ...card.notArrived, ...card.exits].map(
      (e) => e?.ticketNumber ?? 0,
    );
    const capacity = card.occurrence.capacity;
    return {
      memberId: card.doctor.memberId,
      name: card.doctor.name,
      queueId: card.queueId,
      room: card.room,
      mode: card.occurrence.mode,
      available: live,
      reason: live ? null : card.state === 'before' ? 'before_shift' : 'ended',
      startsAt: card.state === 'before' ? card.occurrence.start : null,
      ahead: card.waiting.length,
      expectedAt: last?.expectedAt ?? null,
      delayMinutes: card.delay ? (card.delay.minutes ?? 0) : null,
      placeAfter: [],
      rule: ruleOf(card.doctor.memberId),
      nextNumber: Math.max(0, ...numbers) + 1,
      overCapacity:
        card.occurrence.mode === 'queue' && capacity !== null && card.occurrence.taken >= capacity,
    };
  });
}

export interface SavedOffline {
  name: string;
  doctor: string;
  number: string;
  file: string | null;
  /** The walk-in's id on the device (its command's): the ticket «مؤقت» is built from it. */
  appointmentId: string;
  /** «حفظ وطباعة» pressed (A-05-16). */
  printed?: boolean;
}

/** Queues the chart (when new) and the walk-in; what the saved state shows. */
export async function queueWalkIn(
  db: OfflineDb,
  local: LocalDay,
  env: Envelope,
  walkIn: { branchId: string; doctor: WalkInDoctor; typeId: string },
  patient: { chosen: BookPatient } | { draft: NewPatient; name: string },
): Promise<SavedOffline> {
  let patientRef: string;
  let file: string | null = null;
  let name: string;
  if ('chosen' in patient) {
    patientRef = patient.chosen.id;
    name = patient.chosen.displayName;
  } else {
    const minted = await mintFile(db);
    const register = crypto.randomUUID();
    await enqueue(
      db,
      {
        commandId: register,
        deviceTime: env.deviceTime,
        type: 'register_patient',
        payload: { patient: patient.draft, provisionalFileNumber: minted },
      },
      { number: fileLabel(minted) },
    );
    patientRef = register;
    file = fileLabel(minted);
    name = patient.name;
  }
  const ticket = await mintTicket(db, walkIn.doctor.queueId);
  await enqueue(
    db,
    {
      ...env,
      type: 'add_walk_in',
      payload: {
        branchId: walkIn.branchId,
        doctorMemberId: walkIn.doctor.memberId,
        typeId: walkIn.typeId,
        patientRef,
        provisionalTicketNumber: ticket,
        provisionalToken: mintToken(local.day.date),
      },
    },
    { number: ticketLabel(ticket) },
  );
  return {
    name,
    doctor: walkIn.doctor.name,
    number: ticketLabel(ticket),
    file,
    appointmentId: env.commandId,
  };
}

/** The patient search on the device's store (today's charts only). */
export function OfflinePatientSearch({
  local,
  onChoose,
  onQuick,
}: {
  local: LocalDay;
  onChoose: (patient: BookPatient) => void;
  onQuick: (() => void) | null;
}) {
  const text = useAppointmentText();
  const [term, setTerm] = useState('');
  const found = term.trim().length >= 2 ? searchLocal(local, term) : null;
  const seen = new Set<string>();
  const results =
    found?.kind === 'ok'
      ? found.value.items.filter((i) => !seen.has(i.patient.id) && seen.add(i.patient.id))
      : [];
  return (
    <div className="flex flex-col gap-3">
      <Input
        type="search"
        label={text('searchPatient')}
        hint={text('searchHint')}
        startIcon="magnifying-glass"
        dir="auto"
        value={term}
        onValueChange={setTerm}
      />
      {found && results.length === 0 && (
        <p className="m-0 text-data text-text-muted">{text('searchNone')}</p>
      )}
      {results.length > 0 && (
        <RecordList
          aria-label={text('results')}
          layout="stack"
          size="sm"
          items={results.map((r) => ({
            id: r.patient.id,
            title: r.patient.displayName,
            details: [{ text: text('fileNumber', { number: r.patient.fileNumber }) }],
            action: {
              label: text('choose'),
              variant: 'secondary',
              onClick: () => {
                onChoose({
                  id: r.patient.id,
                  displayName: r.patient.displayName,
                  fileNumber: r.patient.fileNumber,
                  noShowCount: r.patient.noShowCount,
                });
              },
            },
          }))}
        />
      )}
      {onQuick && (
        <div className="flex items-center gap-2">
          <span className="text-caption text-text-muted">{text('notFoundAsk')}</span>
          <Button variant="secondary" size="sm" startIcon="plus" onClick={onQuick}>
            {text('quickRegister')}
          </Button>
        </div>
      )}
    </div>
  );
}

export function WalkInSavedOffline({ saved }: { saved: SavedOffline }) {
  const text = useQueueText();
  return (
    <div data-testid="walk-in-saved-offline" className="flex flex-col gap-4">
      <Callout
        tone="info"
        title={text('walkInSavedOffline', { name: saved.name, doctor: saved.doctor })}
      >
        {text('walkInSavedOfflineBody')}
      </Callout>
      <div className="flex flex-col items-center gap-1 rounded-card border border-border-default p-4">
        <span className="text-caption text-text-muted">{text('walkInNumberLabel')}</span>
        <b className="text-display-sm tabular-nums">{saved.number}</b>
        <span className="text-data text-text-muted">{text('provisionalNumber')}</span>
      </div>
      <DescriptionList
        aria-label={text('walkInPatient')}
        sections={[
          {
            id: 'w',
            rows: [
              { id: 'p', label: text('walkInPatient'), value: saved.name },
              ...(saved.file
                ? [{ id: 'f', label: text('walkInFileLabel'), value: saved.file }]
                : []),
              { id: 'd', label: text('walkInDoctor'), value: saved.doctor },
            ],
          },
        ]}
      />
      <p className="m-0 text-caption text-text-muted">
        {text(saved.printed ? 'walkInPrintedOffline' : 'walkInPrintLater')}
      </p>
    </div>
  );
}
