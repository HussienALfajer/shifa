// «فاتورة جديدة» on «الحسابات» (slice A-06-13; OD-225; drawing `A06Rates` «فاتورة جديدة»): a
// patient of today from the day the device holds (searched by name or file number, each with the
// visit's doctor and state), the visit's doctor chosen for them, and «فتح الفاتورة» opening the
// draft in the invoice drawer. Offline the draft is priced and issued on the device.
import { Button, Callout, Combobox, Dialog, DialogActions, DialogContent, Select } from '@shifa/ui';
import { useState } from 'react';
import type { LocalDay } from '../../offline/local-day.ts';
import { useOffline } from '../../offline/use-offline.tsx';
import { useDeviceBilling } from '../device.ts';
import { timeIn } from '../format.ts';
import type { InvoiceTarget } from '../invoice/drawer.tsx';
import { ratesTime } from '../offline/invoice.ts';
import type { BillingText } from '../text.ts';
import { useBillingText } from '../text.ts';

interface Visit {
  patientId: string;
  memberId: string;
  label: string;
  description: string;
}

function stateOf(text: BillingText, status: string, startsAt: string, zone: string): string {
  if (status === 'in_room') return text('newInvoiceInRoom');
  if (status === 'done') return text('newInvoiceDone');
  if (status === 'waiting') return text('newInvoiceWaiting');
  return text('newInvoiceBooked', { time: timeIn(startsAt, zone) });
}

/** The day's visits in their order, without a cancelled or missed one. */
const keptOf = (day: LocalDay) =>
  [...day.appointments]
    .filter((a) => a.status !== 'cancelled' && a.status !== 'no_show')
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

/** The patient's latest visit with this doctor: another doctor's is never charged by the invoice. */
const visitWith = (day: LocalDay, patientId: string, memberId: string) =>
  keptOf(day).findLast((a) => a.patientId === patientId && a.memberId === memberId);

/** Today's patients, one row each (their latest visit). */
function visitsOf(text: BillingText, day: LocalDay, zone: string): Visit[] {
  const byPatient = new Map<string, Visit>();
  for (const a of keptOf(day)) {
    const patient = day.patients.get(a.patientId);
    if (!patient) continue;
    const doctor = day.doctors.find((d) => d.memberId === a.memberId)?.name ?? '';
    byPatient.set(a.patientId, {
      patientId: a.patientId,
      memberId: a.memberId,
      label: patient.displayName,
      description: text('newInvoicePatientItem', {
        file: patient.fileNumber,
        doctor,
        state: stateOf(text, a.status, a.startsAt, zone),
      }),
    });
  }
  return [...byPatient.values()];
}

export function NewInvoiceDialog({
  branchId,
  branchName,
  zone,
  onOpen,
  onClose,
}: {
  branchId: string;
  branchName: string;
  zone: string;
  onOpen: (target: Extract<InvoiceTarget, { kind: 'open' }>) => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const offline = useOffline();
  const device = useDeviceBilling();
  const day = offline.local;
  const [patientId, setPatientId] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<string | null>(null);
  const visits = day === null ? [] : visitsOf(text, day, zone);
  const visit = visits.find((v) => v.patientId === patientId);
  const synced = offline.billing === null ? null : ratesTime(offline.billing, zone);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('invNew')}
        description={text('newInvoiceCaption', { branch: branchName })}
        closeLabel={text('invClose')}
        className="w-(--shifa-size-command)"
      >
        <div className="flex flex-col gap-4" data-testid="new-invoice">
          {device.active && synced !== null && (
            <Callout tone="warning" icon="wifi-slash" title={text('newInvoiceOfflineTitle')}>
              {text('newInvoiceOfflineText', { time: synced })}
            </Callout>
          )}
          <Combobox
            label={text('newInvoicePatient')}
            placeholder={text('newInvoicePatientPlaceholder')}
            emptyMessage={text('newInvoicePatientEmpty')}
            value={patientId}
            items={visits.map((v) => ({
              value: v.patientId,
              label: v.label,
              description: v.description,
            }))}
            onValueChange={(id) => {
              setPatientId(id);
              setDoctor(visits.find((v) => v.patientId === id)?.memberId ?? null);
            }}
          />
          {visit !== undefined && day !== null && (
            <Select
              label={text('newInvoiceDoctor')}
              hint={text('newInvoiceDoctorNote')}
              items={day.doctors.map((d) => ({ value: d.memberId, label: d.name }))}
              value={doctor}
              onValueChange={setDoctor}
            />
          )}
          <DialogActions>
            <Button variant="ghost" onClick={onClose}>
              {text('invCancel')}
            </Button>
            <Button
              disabled={visit === undefined || doctor === null}
              onClick={() => {
                if (day === null || visit === undefined || doctor === null) return;
                const theirs = visitWith(day, visit.patientId, doctor);
                onOpen({
                  kind: 'open',
                  patientId: visit.patientId,
                  branchId,
                  doctorMemberId: doctor,
                  ...(theirs === undefined ? {} : { appointmentId: theirs.id }),
                });
              }}
            >
              {text('newInvoiceOpen')}
            </Button>
          </DialogActions>
        </div>
      </DialogContent>
    </Dialog>
  );
}
