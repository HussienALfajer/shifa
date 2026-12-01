// A row of the chart's appointments (slice A-04-07 part 3; `A04ChartCard`): one shape
// (`PatientAppointmentRow`) drawn three ways — an appointment the member may open (day and time or
// number, status, doctor, type, branch), a colleague's for a doctor «طبيب آخر» (date and doctor
// only, not openable, spec gap 17), another branch's for a branch-scoped member «للقراءة» (gap 18).
import type { RecordListItem } from '@shifa/ui';
import type { PatientAppointmentRow } from '../data.ts';
import { statusLook } from '../status.ts';
import { type AppointmentText, joined, longDay, REASON_WORD } from '../text.ts';
import { dayIn, fullDate, wallClock } from '../time.ts';

function when(text: AppointmentText, row: PatientAppointmentRow, zone: string, long: boolean) {
  const date = dayIn(row.start, zone);
  const day = long ? longDay(text, date) : fullDate(date);
  const q = row.appointment?.queue;
  if (row.restricted || !row.appointment) return day;
  return q
    ? joined(
        day,
        `${text('queueNumber', { number: q.number })} (~${wallClock(q.expectedAt, zone)})`,
      )
    : joined(day, wallClock(row.start, zone));
}

export function rowItem(
  text: AppointmentText,
  row: PatientAppointmentRow,
  zone: string,
  index: number,
  history = false,
): RecordListItem {
  const a = row.appointment;
  const id = a?.id ?? `restricted-${String(index)}`;
  if (row.restricted || !a) {
    return {
      id,
      icon: 'calendar',
      title: when(text, row, zone, !history),
      details: [{ text: text('ccWith', { doctor: row.doctorName }) }],
      badge: { label: text('ccOtherDoctor'), tone: 'outline', icon: 'eye-slash' },
      dim: true,
    };
  }
  const look = statusLook(a.status);
  const branch =
    row.branchName === null
      ? []
      : [
          {
            text: row.readOnly
              ? text('ccReadOnlyBranch', { branch: row.branchName })
              : row.branchName,
          },
        ];
  return {
    id,
    icon: 'calendar',
    title: when(text, row, zone, !history),
    href: `#${a.id}`,
    dim: history && (row.past || a.status === 'cancelled'),
    details: [
      { badge: text(look.word), tone: look.tone },
      ...(history && row.past ? [{ text: text('histPast') }] : []),
      { text: a.doctor.name },
      { text: a.type.name },
      ...branch,
      ...(row.cancelReason
        ? [{ text: text('histReason', { reason: text(REASON_WORD[row.cancelReason]) }) }]
        : []),
    ],
  };
}
