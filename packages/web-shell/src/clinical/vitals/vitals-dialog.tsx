// «العلامات الحيوية» (slice A-07-12; `A07Vitals`; spec A-07 criteria 2, 8–10, 44, 45): a set
// recorded from the queue card or the visit, or one corrected while its visit is a draft. The
// first set of an appointment opens its visit. The limits are the package's, so the fields work
// when the ranges and the last sets did not load. After a lost answer the same save goes again
// first, and values changed since correct its set, so a set is never recorded twice.
import type { Vital } from '@shifa/clinical-templates/vitals';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  useToast,
} from '@shifa/ui';
import { useRef, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { dayIn, fullDate, wallClock } from '../../appointments/time.ts';
import { useMyName } from '../../auth/me.ts';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalResult, isAnswered } from '../data.ts';
import { useDevice } from '../device/provider.tsx';
import { type ClinicalText, useClinicalText } from '../text.ts';
import { useVitalsContext } from './data.ts';
import {
  formOf,
  lineOf,
  rangeFor,
  VITAL_WORD,
  type VitalsContext,
  type VitalsForm,
  type VitalsSet,
  valuesOf,
} from './model.ts';
import { BmiLine, PressureFields } from './pressure-bmi.tsx';
import { type Trend, VitalField } from './vital-field.tsx';

type SentValues = NonNullable<ReturnType<typeof valuesOf>>;

interface Saved {
  visitId: string;
  set: VitalsSet;
}

export interface VitalsTarget {
  patient: { id: string; displayName: string };
  /** The visit, or the appointment whose visit the first set opens. */
  visitId: string | null;
  appointmentId: string | null;
  /** The set to correct; a new one is recorded without it. */
  correct: VitalsSet | null;
  /** The visit holds a set already: which one, or null when the screen knows only that much. */
  earlier: { set: VitalsSet | null } | null;
  timeZone: string;
  /** The moment it was opened, on the server's clock where the screen has it. */
  openedAt: number;
}

function trendOf(
  context: VitalsContext | undefined,
  vital: Vital,
  { correct, timeZone }: VitalsTarget,
): Trend | null {
  // Newest first; the set being corrected is no previous one.
  const sets = (context?.previous ?? []).filter(
    (p) => p.takenAt !== correct?.takenAt && p.values[vital] !== null,
  );
  const [last] = sets;
  if (!last) return null;
  const { values } = last;
  return {
    values: sets.map((p) => p.values[vital] ?? '').reverse(),
    last:
      vital === 'systolic'
        ? `${values.systolic ?? '—'}/${values.diastolic ?? '—'}`
        : (values[vital] ?? ''),
    date: fullDate(dayIn(last.takenAt, timeZone)),
  };
}

function refusal(text: ClinicalText, result: ClinicalResult<Saved>): string {
  if (result.kind !== 'refused') return text('vitalsFailedText');
  if (result.code === 'visit_signed') return text('vitalsRefusedSigned');
  if (result.code === 'stale') return text('vitalsRefusedStale');
  if (result.reasons.includes('taken_at')) return text('vitalsRefusedClock');
  if (result.reasons.includes('appointment_not_arrived') || result.status === 404)
    return text('vitalsRefusedAppointment');
  return text('vitalsRefusedOther');
}

/** «الحرارة: مرتفع، النبض: منخفض» of what the server marked. */
function offWords(text: ClinicalText, { marks }: VitalsSet): string {
  return (['systolic', 'diastolic', 'temperature', 'pulse', 'spo2'] as const)
    .flatMap((vital) => {
      const mark = marks[vital];
      if (mark !== 'high' && mark !== 'low') return [];
      const word = text(mark === 'high' ? 'vitalHigh' : 'vitalLow');
      return [`${text(VITAL_WORD[vital])}: ${word}`];
    })
    .join('، ');
}

/** What is to know before writing: no connection, no ranges, a child's ranges, an earlier set. */
function Notices({
  target,
  context,
  failed,
  onRetry,
  online,
  keeping,
}: {
  target: VitalsTarget;
  context: VitalsContext | undefined;
  failed: boolean;
  onRetry: () => void;
  online: boolean;
  /** What is saved now waits on the device: said beside the button instead. */
  keeping: boolean;
}) {
  const text = useClinicalText();
  const { earlier, correct, timeZone } = target;
  const band = context?.ageBand;
  const ranged = context?.ranges.some((r) => r.low !== null) === true;
  return (
    <>
      {!online && !keeping && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('vitalsOfflineText')}
        </Callout>
      )}
      {failed && online && (
        <Callout
          tone="warning"
          title={text('vitalsContextTitle')}
          action={
            <Button variant="secondary" size="sm" onClick={onRetry}>
              {text('retry')}
            </Button>
          }
        >
          {text('vitalsContextText')}
        </Callout>
      )}
      {earlier !== null && correct === null && (
        // Never from the chart's last sets: those may be another visit's.
        <Callout tone="info" title={text('vitalsEarlierTitle')}>
          {earlier.set === null
            ? text('vitalsEarlierText')
            : text('vitalsEarlierBy', {
                time: wallClock(earlier.set.takenAt, timeZone),
                name: earlier.set.recordedBy.name,
                values: lineOf(earlier.set.values),
              })}
        </Callout>
      )}
      {band !== undefined && band !== 'adult' && (
        <Callout
          tone="info"
          title={text(band === 'infant' ? 'vitalsBandInfant' : 'vitalsBandChild')}
        >
          {text(ranged ? 'vitalsBandText' : 'vitalsBandUnranged')}
        </Callout>
      )}
    </>
  );
}

const FIELDS = [
  { vital: 'pulse', label: 'vitalPulse' },
  { vital: 'temperature', label: 'vitalTemperature' },
  { vital: 'spo2', label: 'vitalSpo2Name' },
  { vital: 'weight', label: 'vitalWeight' },
  { vital: 'height', label: 'vitalHeight' },
] as const;

export function VitalsDialog({
  tenantId,
  target,
  around,
  onClose,
}: {
  tenantId: string;
  target: VitalsTarget;
  /** Runs the write; when it answers true the screen reads again what it shows. */
  around: (write: () => Promise<boolean>) => Promise<boolean>;
  onClose: () => void;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const { shell } = useShell();
  const online = useOnline();
  const me = useMyName(useSignedIn()?.userId ?? '');
  const { patient, visitId, appointmentId, correct, timeZone } = target;
  const { device, view } = useDevice();
  const keeping = !online && view.ready && correct === null;
  const context = useVitalsContext(tenantId, patient.id, visitId);
  const [form, setForm] = useState<VitalsForm>(() => formOf(correct?.values ?? null));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  // The set on the server that these values belong to, and a save it did not answer.
  const base = useRef(correct);
  const unanswered = useRef<{ commandId: string; values: SentValues } | null>(null);
  const values = valuesOf(form);
  const takenAt = correct?.takenAt ?? new Date(target.openedAt).toISOString();

  const change = (vital: Vital, typed: string) => {
    // Leaving a field tells its value again: that is no other save.
    if (typed === form[vital]) return;
    setForm((f) => ({ ...f, [vital]: typed }));
    setTouched(true);
    setFailure(null);
  };
  const close = () => {
    if (busy) return;
    if (touched && Object.values(form).some((v) => v !== '')) setAsking(true);
    else onClose();
  };

  const bodyOf = (commandId: string, sent: SentValues) => ({
    commandId,
    deviceTime: new Date().toISOString(),
    patientId: patient.id,
    ...(visitId === null ? { appointmentId: appointmentId ?? '' } : { visitId }),
    takenAt,
    values: sent,
  });
  const sendOne = async (commandId: string, sent: SentValues) => {
    const before = unanswered.current;
    unanswered.current = { commandId, values: sent };
    const onto = base.current;
    const result = await clinicalResult<Saved>(() =>
      onto === null
        ? shell.api.POST('/clinical/vitals', { body: bodyOf(commandId, sent) })
        : shell.api.PUT('/clinical/vitals/{id}', {
            params: { path: { id: onto.id } },
            body: { commandId, expectVersion: onto.version, takenAt, values: sent },
          }),
    );
    if (isAnswered(result)) unanswered.current = null;
    // Turned away at the door: this save was not taken, and one held before it is still open.
    else if (result.kind === 'refused') unanswered.current = before;
    if (result.kind === 'ok') base.current = result.value.set;
    return result;
  };
  /**
   * A save without an answer may have been done. It goes again as it was, and values changed since
   * then correct the set it made: one measurement is never two sets.
   */
  const send = async (sent: SentValues) => {
    const held = unanswered.current;
    if (held === null) return sendOne(crypto.randomUUID(), sent);
    const again = await sendOne(held.commandId, held.values);
    const same = JSON.stringify(held.values) === JSON.stringify(sent);
    return again.kind === 'ok' && !same ? sendOne(crypto.randomUUID(), sent) : again;
  };

  /** Without a connection a new set waits on the device, with its own time (criterion 43). */
  const keep = async (sent: SentValues) => {
    const held = unanswered.current;
    // It may be on the server with other values: only the server can put that right.
    if (held !== null && JSON.stringify(held.values) !== JSON.stringify(sent)) {
      setFailure(text('vitalsFailedText'));
      return;
    }
    const commandId = held?.commandId ?? crypto.randomUUID();
    try {
      await device?.add({
        kind: 'vitals',
        id: commandId,
        at: Date.now(),
        patientName: patient.displayName,
        visitId,
        problem: null,
        body: bodyOf(commandId, sent),
      });
    } catch {
      setFailure(text('vitalsKeepFailed'));
      return;
    }
    toast.show({ type: 'success', title: text('vitalsKept'), description: text('vitalsKeptText') });
    onClose();
  };

  const save = async () => {
    if (values === null) return;
    setBusy(true);
    if (keeping) {
      setFailure(null);
      await keep(values);
      setBusy(false);
      return;
    }
    setFailure(null);
    const held: { set: VitalsSet | null } = { set: null };
    await around(async () => {
      const result = await send(values);
      if (result.kind === 'ok') held.set = result.value.set;
      else setFailure(refusal(text, result));
      // Signed or corrected meanwhile: the screen shows what is there now.
      return result.kind === 'ok' || (result.kind === 'refused' && result.status === 409);
    });
    setBusy(false);
    if (held.set === null) return;
    const off = offWords(text, held.set);
    toast.show({
      type: 'success',
      title: text('vitalsSaved'),
      description: [...(off === '' ? [] : [off]), text('vitalsSavedSeen')].join(' · '),
    });
    onClose();
  };

  const time = wallClock(takenAt, timeZone);
  const who = correct?.recordedBy.name ?? me;
  const clinicRanges = context.data?.ranges.some((r) => r.source === 'clinic') === true;
  let about = text(visitId === null ? 'vitalsOpensVisit' : 'vitalsInVisit');
  if (correct !== null) about = text('vitalsCorrectText', { time });
  return (
    <>
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogContent
          className="w-(--shifa-width-140)"
          title={text(correct === null ? 'vitalsTitle' : 'vitalsCorrectTitle', {
            name: patient.displayName,
          })}
          description={about}
        >
          <form
            className="flex flex-col gap-4"
            data-testid="vitals-form"
            onSubmit={(event) => {
              event.preventDefault();
              if ((online || keeping) && !busy) void save();
            }}
          >
            <Notices
              target={target}
              context={context.data}
              failed={context.isError}
              online={online}
              keeping={keeping}
              onRetry={() => void context.refetch()}
            />
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              <PressureFields
                form={form}
                context={context.data}
                trend={trendOf(context.data, 'systolic', target)}
                disabled={busy}
                onChange={change}
              />
              {FIELDS.map(({ vital, label }) => (
                <VitalField
                  key={vital}
                  vital={vital}
                  label={text(label)}
                  typed={form[vital]}
                  range={
                    vital === 'weight' || vital === 'height' ? null : rangeFor(context.data, vital)
                  }
                  trend={trendOf(context.data, vital, target)}
                  disabled={busy}
                  onChange={(typed) => {
                    change(vital, typed);
                  }}
                />
              ))}
            </div>
            <BmiLine form={form} context={context.data} />
            {keeping && (
              <Callout tone="warning" icon="wifi-slash" title={text('vitalsKeepTitle')}>
                {text('vitalsKeepText')}
              </Callout>
            )}
            {failure !== null && (online || keeping) && (
              <Callout data-testid="vitals-failed" tone="danger" title={text('vitalsFailedTitle')}>
                {failure}
              </Callout>
            )}
            <p className="m-0 text-caption leading-body text-text-muted">
              {[
                who === undefined
                  ? text('vitalsTaken', { time })
                  : text('vitalsTakenBy', { time, name: who }),
                ...(context.data
                  ? [text(clinicRanges ? 'vitalsRangesClinic' : 'vitalsRangesPlatform')]
                  : []),
              ].join(' · ')}
            </p>
            {/* Always in sight: a phone's screen is shorter than the fields. */}
            <DialogActions className="sticky -bottom-(--shifa-inset-surface) -mx-(--shifa-inset-surface) -mb-(--shifa-inset-surface) border-t border-border-default bg-bg-surface px-(--shifa-inset-surface) py-4">
              <Button variant="secondary" disabled={busy} onClick={close}>
                {text('cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                startIcon="check"
                loading={busy}
                disabled={!(online || keeping) || values === null}
              >
                {text(keeping ? 'vitalsKeepSave' : 'save')}
              </Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>
      {asking && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) setAsking(false);
          }}
        >
          <AlertDialogContent
            tone="danger"
            title={text('vitalsLeaveTitle')}
            description={text('vitalsLeaveText')}
          >
            <AlertDialogCancel>{text('vitalsLeaveStay')}</AlertDialogCancel>
            <AlertDialogAction variant="danger" onAction={onClose}>
              {text('vitalsLeaveGo')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
