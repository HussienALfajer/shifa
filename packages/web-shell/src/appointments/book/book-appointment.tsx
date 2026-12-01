// «موعد جديد» and «نقل» (slice A-04-07 part 2), as the owner approved `A04Book` on 2026-11-30: one
// route-free component opened from the calendar (a working band: doctor, date and the pressed
// time), the chart card and the detail (the patient kept), and from «مواعيد تحتاج نقلاً» and the
// detail to move an appointment. The wide Drawer on a desktop or tablet, the whole page on a
// phone; the patient, the appointment and its details; the refusals by their contract rows
// (notices.tsx), the overbook question, saved with «موعد آخر للمريض نفسه», «فتح الملف» and «تم»;
// a reschedule ends with the Toast «نُقل الموعد» (a moved confirmed appointment is «محجوز» again,
// OD-162).
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  Drawer,
  DrawerContent,
  IconButton,
  useToast,
} from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useId, useState } from 'react';
import { useIsPhone } from '../../auth/media.ts';
import type { AppointmentDetail } from '../data.ts';
import { joined, longDay, shortDay, useAppointmentText, zoneWord } from '../text.ts';
import { dayIn, dayMonth, wallClock } from '../time.ts';
import { NoticeCallout } from './notices.tsx';
import { ChosenPatient, PatientSearch, QuickRegister } from './patient-step.tsx';
import { SavedView } from './saved.tsx';
import { DetailsStep, TimeStep } from './time-step.tsx';
import { useBooking } from './use-booking.ts';

export interface BookPatient {
  id: string;
  displayName: string;
  fileNumber: number;
}

export interface BookDefaults {
  doctorId?: string | undefined;
  /** `YYYY-MM-DD` in the branch zone. */
  date?: string | undefined;
  /** An instant: picked when it is free (a pressed working band, rounded to the step). */
  start?: string | undefined;
}

export interface BookAppointmentProps {
  branchId: string;
  defaults?: BookDefaults | undefined;
  /** The chart already chosen (the chart card, the detail's «موعد جديد لها»). */
  patient?: BookPatient | null | undefined;
  /** «نقل»: the appointment to move. */
  reschedule?: AppointmentDetail | null | undefined;
  onClose: () => void;
  onRescheduled?: ((detail: AppointmentDetail) => void) | undefined;
}

function Frame({
  title,
  description,
  onClose,
  footer,
  children,
}: {
  title: string;
  description: string;
  onClose: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  const text = useAppointmentText();
  const phone = useIsPhone();
  const titleId = useId();
  const body = (
    <div className="flex flex-col gap-6">
      {children}
      {footer}
    </div>
  );
  if (phone) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="book-form"
        className="fixed inset-0 z-20 flex flex-col overflow-auto bg-bg-surface font-ui text-text-default"
      >
        <div className="flex items-start gap-2 border-b border-border-default px-4 py-3">
          <IconButton
            icon="arrow-back"
            label={text('backToCalendar')}
            variant="ghost"
            onClick={onClose}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <h2 id={titleId} className="m-0 text-heading-sm leading-heading font-semibold">
              {title}
            </h2>
            <p className="m-0 text-caption leading-body text-text-muted">{description}</p>
          </div>
        </div>
        <div className="flex flex-1 flex-col px-4 pt-4 pb-6">{body}</div>
      </div>
    );
  }
  return (
    <Drawer
      open
      side="end"
      size="wide"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent
        data-testid="book-form"
        title={title}
        description={description}
        closeLabel={text('close')}
      >
        {body}
      </DrawerContent>
    </Drawer>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h3 className="m-0 flex-1 text-body font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function BookAppointment(props: BookAppointmentProps) {
  const text = useAppointmentText();
  const toast = useToast();
  const navigate = useNavigate();
  const b = useBooking(props);
  const [quick, setQuick] = useState(false);
  const [asking, setAsking] = useState(false);
  const { state, zone, slots } = b;
  const moving = b.moving;
  const doctor = (b.doctors.data ?? []).find((d) => d.memberId === state.doctorId);
  const pick = state.pick;
  const picked = pick?.kind === 'slot' ? slots.find((s) => s.start === pick.start) : undefined;
  const queue =
    pick?.kind === 'queue' ? b.day?.queues.find((q) => q.shiftId === pick.shiftId) : undefined;
  const queueBlocked = queue !== undefined && queue.taken >= queue.capacity && !state.overbook;
  const overbooking = state.overbook && (picked?.state === 'taken' || queue !== undefined);

  const title = moving ? text('rescheduleTitle') : text('bookTitle');
  const description = moving
    ? text('rescheduleSub', { name: moving.patient.displayName })
    : text('bookSub', { zone: zoneWord(text, zone) });

  async function save() {
    const done = await b.save();
    if (done === 'moved') {
      toast.show({ title: text('movedToast'), type: 'success' });
      props.onClose();
    } else if (done === 'closed') props.onClose();
  }

  if (state.saved) {
    return (
      <Frame title={title} description={description} onClose={props.onClose} footer={null}>
        <SavedView
          card={state.saved}
          zone={zone}
          source={state.source}
          onAnother={b.another}
          onOpenChart={() => {
            props.onClose();
            void navigate({ to: '/patients/$id', params: { id: state.saved?.patient.id ?? '' } });
          }}
          onDone={props.onClose}
        />
      </Frame>
    );
  }

  const next = (b.card.data?.upcoming ?? []).find((r) => r.appointment !== null && !r.restricted);
  const nextLine = next ? text('hasNext', { date: dayMonth(dayIn(next.start, zone)) }) : null;
  const doctorName = doctor?.name ?? '';
  let footLine = text('footChooseTime');
  if (!state.patient) footLine = text('footChoosePatient');
  else if (picked) {
    footLine = joined(
      shortDay(text, state.date),
      picked.time,
      doctorName,
      overbooking ? text('extraMark') : '',
    );
  } else if (queue) {
    footLine = text('footQueue', {
      day: shortDay(text, state.date),
      number: queue.nextNumber,
      time: wallClock(queue.nextExpectedAt, zone),
      doctor: doctorName,
    });
  }
  const saveLabel = moving
    ? text('saveReschedule')
    : overbooking
      ? text('saveOverbook')
      : text('save');
  const blocked =
    !b.online ||
    state.saving ||
    !state.patient ||
    state.pick === null ||
    picked?.state === 'gone' ||
    (picked?.state === 'taken' && !state.overbook) ||
    queueBlocked;

  const footer = (
    <div className="flex flex-wrap items-center gap-3 border-t border-border-default pt-4">
      <span className="flex-1 text-caption text-text-muted">{footLine}</span>
      <Button variant="secondary" onClick={props.onClose}>
        {text('cancel')}
      </Button>
      <Button
        variant="primary"
        loading={state.saving}
        disabled={blocked}
        onClick={() => {
          if (overbooking && picked?.state === 'taken') setAsking(true);
          else void save();
        }}
      >
        {saveLabel}
      </Button>
    </div>
  );

  return (
    <Frame title={title} description={description} onClose={props.onClose} footer={footer}>
      {!b.online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      {state.notice && (
        <NoticeCallout
          notice={state.notice}
          doctor={doctorName}
          onRetry={() => void save()}
          onLatest={props.onClose}
        />
      )}
      <Section
        title={text('sectionPatient')}
        action={
          state.patient && !moving ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                b.set.patient(null);
                setQuick(false);
              }}
            >
              {text('change')}
            </Button>
          ) : undefined
        }
      >
        {state.patient ? (
          <ChosenPatient patient={state.patient} next={nextLine} onChange={null} />
        ) : quick ? (
          <QuickRegister
            onChoose={(p) => {
              b.set.patient(p);
              setQuick(false);
            }}
          />
        ) : (
          <PatientSearch
            onChoose={b.set.patient}
            onQuick={() => {
              setQuick(true);
            }}
          />
        )}
      </Section>
      <Section title={text('sectionAppointment')}>
        {moving && (
          <p className="m-0 flex flex-wrap items-center gap-2 text-data">
            <span className="text-caption text-text-muted">{text('currentAppointment')}</span>
            <s>{`${longDay(text, dayIn(moving.start, zone))} · ${wallClock(moving.queue?.expectedAt ?? moving.start, zone)}`}</s>
            <strong>{text('newTimeBelow')}</strong>
          </p>
        )}
        <TimeStep b={b} />
      </Section>
      {!moving && (
        <Section title={text('sectionDetails')}>
          <DetailsStep b={b} />
        </Section>
      )}
      {asking && picked && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) setAsking(false);
          }}
        >
          <AlertDialogContent
            tone="info"
            title={text('overbookAskTitle', { time: picked.time })}
            description={text('overbookAskText', {
              time: picked.time,
              doctor: doctorName,
              patient: state.patient?.displayName ?? moving?.patient.displayName ?? '',
            })}
          >
            <AlertDialogCancel>{text('goBack')}</AlertDialogCancel>
            <AlertDialogAction
              variant="primary"
              onAction={async () => {
                setAsking(false);
                await save();
              }}
            >
              {text('overbookConfirm')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </Frame>
  );
}
