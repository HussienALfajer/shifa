// What the booking form says after a refusal or a lost answer (slice A-04-07 part 2; `A04Book`
// `slotTaken`, `outsideHours`, `shiftFull`, `overbookFull`, `noAnswer` and the reschedule's `stale`),
// one Callout per notice, in the words of its contract row.
import type { AppointmentsKey } from '@shifa/i18n';
import { Button, Callout, type CalloutTone } from '@shifa/ui';
import { useAppointmentText } from '../text.ts';
import { isOfPlan, type Notice } from './model.ts';

const LOOK: Record<
  Exclude<Notice['kind'], 'stale'>,
  { tone: CalloutTone; title: AppointmentsKey; text: AppointmentsKey }
> = {
  slotTaken: { tone: 'danger', title: 'slotTakenTitle', text: 'slotTakenText' },
  outsideHours: { tone: 'warning', title: 'outsideHoursTitle', text: 'outsideHoursText' },
  past: { tone: 'warning', title: 'pastTitle', text: 'pastText' },
  shiftFull: { tone: 'warning', title: 'shiftFullTitle', text: 'shiftFullText' },
  overbookLimit: { tone: 'warning', title: 'overbookLimitTitle', text: 'overbookLimitText' },
  forbidden: { tone: 'danger', title: 'forbiddenTitle', text: 'forbiddenText' },
  patientGone: { tone: 'warning', title: 'patientGoneTitle', text: 'patientGoneText' },
  idTaken: { tone: 'warning', title: 'idTakenTitle', text: 'idTakenText' },
  noAnswer: { tone: 'warning', title: 'noAnswerTitle', text: 'noAnswerText' },
  cancelled: { tone: 'warning', title: 'cancelledTitle', text: 'pastAppointmentText' },
  appointmentPast: { tone: 'warning', title: 'pastAppointmentTitle', text: 'pastAppointmentText' },
  planBooked: { tone: 'warning', title: 'planBookedTitle', text: 'planBookedText' },
  planNotAccepted: { tone: 'warning', title: 'planNotAcceptedTitle', text: 'planNotAcceptedText' },
};

export function NoticeCallout({
  notice,
  doctor,
  onRetry,
  onLatest,
}: {
  notice: Notice;
  doctor: string;
  onRetry: () => void;
  onLatest: () => void;
}) {
  const text = useAppointmentText();
  if (notice.kind === 'stale') {
    return (
      <Callout
        tone="warning"
        title={
          notice.name === null
            ? text('staleTitleNoName')
            : text('staleTitle', { name: notice.name })
        }
        action={
          <Button variant="secondary" size="sm" onClick={onLatest}>
            {text('loadLatest')}
          </Button>
        }
      >
        {text('staleText')}
      </Callout>
    );
  }
  const look = LOOK[notice.kind];
  const values = { doctor, time: notice.kind === 'slotTaken' ? notice.time : '' };
  return (
    <Callout
      tone={look.tone}
      {...(notice.kind === 'noAnswer' || notice.kind === 'outsideHours' ? { icon: 'clock' } : {})}
      title={text(look.title, values)}
      action={
        notice.kind === 'noAnswer' ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            {text('retry')}
          </Button>
        ) : isOfPlan(notice) ? (
          <Button variant="secondary" size="sm" onClick={onLatest}>
            {text('backToPlan')}
          </Button>
        ) : undefined
      }
    >
      {text(look.text, values)}
    </Callout>
  );
}
