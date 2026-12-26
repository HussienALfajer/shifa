// The detail's actions (slice A-04-07 part 3; `A04Detail`), each only when `allowed` gives it:
// confirm with the channel the patient confirmed on (improvement 16), «إرسال عبر واتساب» with the
// message shown before WhatsApp opens (improvement 14; OD-158: built here from the answer, opened
// apart, never logged), «نقل», and cancel with one of four reasons (no free text).
import { Button, Radio, RadioGroup, SegmentedControl } from '@shifa/ui';
import { useState } from 'react';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { nationalPhone } from '../../patients/format.ts';
import { useShell } from '../../providers.tsx';
import {
  type AppointmentDetail,
  type CancelReason,
  type ConfirmChannel,
  cancelAppointment,
  confirmAppointment,
  type Result,
} from '../data.ts';
import { hasWhatsAppApp, openOutside, whatsappMessage, whatsappUrl } from '../links.ts';
import { REASON_WORD, useAppointmentText, weekdayWord } from '../text.ts';
import { dayIn, fullDate, wallClock } from '../time.ts';

const REASONS: readonly CancelReason[] = ['patient_request', 'clinic', 'doctor_leave', 'other'];

export function DetailActions({
  d,
  zone,
  onChanged,
  onMove,
}: {
  d: AppointmentDetail;
  zone: string;
  onChanged: (result: Result<AppointmentDetail>) => boolean;
  onMove: () => void;
}) {
  const text = useAppointmentText();
  const { shell } = useShell();
  const clinic = useActiveClinic(useSignedIn());
  const [mode, setMode] = useState<'actions' | 'cancel' | 'whatsapp'>('actions');
  const [channel, setChannel] = useState<ConfirmChannel>('phone');
  const [reason, setReason] = useState<CancelReason>('patient_request');
  const [busy, setBusy] = useState(false);
  const { allowed } = d;
  const phone = d.patient.contactPhone;

  async function run(send: () => Promise<Result<AppointmentDetail>>) {
    setBusy(true);
    const result = await send();
    setBusy(false);
    if (onChanged(result)) setMode('actions');
  }

  if (mode === 'cancel') {
    return (
      <div
        role="group"
        aria-label={text('cancelAppointment')}
        className="flex flex-col gap-3 rounded-card border border-border-default p-4"
      >
        <h3 className="m-0 text-body font-semibold">{text('cancelAppointment')}</h3>
        <RadioGroup
          label={text('cancelReason')}
          required
          value={reason}
          onValueChange={(v) => {
            const next = REASONS.find((r) => r === v);
            if (next) setReason(next);
          }}
        >
          {REASONS.map((r) => (
            <Radio key={r} value={r}>
              {text(REASON_WORD[r])}
            </Radio>
          ))}
        </RadioGroup>
        <p className="m-0 text-caption text-text-muted">{text('cancelNote')}</p>
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setMode('actions');
            }}
          >
            {text('goBack')}
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={() => void run(() => cancelAppointment(shell.api, d.id, reason, d.updatedAt))}
          >
            {text('cancelAppointment')}
          </Button>
        </div>
      </div>
    );
  }

  if (mode === 'whatsapp' && phone !== null) {
    const date = dayIn(d.start, zone);
    const message = whatsappMessage((key, facts) => text(key, { ...facts }), {
      name: d.patient.displayName,
      clinic: clinic?.name ?? text('waClinic'),
      weekday: weekdayWord(text, date),
      date: fullDate(date),
      time: d.queue
        ? text('queueTime', { number: d.queue.number, time: wallClock(d.queue.expectedAt, zone) })
        : wallClock(d.start, zone),
      doctor: d.doctor.name,
      clinicPhone: d.clinicPhone,
    });
    return (
      <div
        role="group"
        aria-label={text('waTitle')}
        className="flex flex-col gap-3 rounded-card border border-border-default p-4"
      >
        <h3 className="m-0 text-body font-semibold">{text('waTitle')}</h3>
        <p className="m-0 rounded-card bg-bg-surface-raised p-3 text-data">{message}</p>
        <p className="m-0 text-caption text-text-muted">
          {text('waNote', { phone: nationalPhone(phone) })}
        </p>
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setMode('actions');
            }}
          >
            {text('goBack')}
          </Button>
          <Button
            variant="primary"
            startIcon="share"
            onClick={() => {
              openOutside(whatsappUrl(phone, message, hasWhatsAppApp()));
            }}
          >
            {text('waOpen')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {allowed.confirm && (
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            aria-label={text('confirmVia')}
            items={[
              { value: 'phone', label: text('sourcePhone'), icon: 'phone' },
              { value: 'whatsapp', label: text('channelWhatsapp'), icon: 'share' },
              { value: 'in_person', label: text('sourceInPerson'), icon: 'user' },
            ]}
            value={channel}
            onValueChange={(v) => {
              setChannel(v === 'whatsapp' || v === 'in_person' ? v : 'phone');
            }}
          />
          <Button
            variant="primary"
            startIcon="check"
            loading={busy}
            onClick={() =>
              void run(() => confirmAppointment(shell.api, d.id, channel, d.updatedAt))
            }
          >
            {text('confirm')}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {phone !== null && allowed.confirm && (
          <Button
            variant="secondary"
            startIcon="share"
            onClick={() => {
              setMode('whatsapp');
            }}
          >
            {text('sendWhatsapp')}
          </Button>
        )}
        {allowed.reschedule && (
          <Button variant="secondary" startIcon="calendar" onClick={onMove}>
            {text('move')}
          </Button>
        )}
        {allowed.cancel && (
          <Button
            variant="ghost"
            startIcon="x-circle"
            onClick={() => {
              setMode('cancel');
            }}
          >
            {text('cancelAppointment')}
          </Button>
        )}
      </div>
    </div>
  );
}
