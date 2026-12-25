// The appointment screens' words (slice A-04-07): the `appointments` namespace of @shifa/i18n, typed
// by its keys, and the dates as the drawings write them: «الخميس 3 كانون الأول» (the Levantine
// month names), «الخميس 03/12», «اليوم», «غدًا»; statuses, sources, reasons, channels and causes
// by the key the API sends.
import type { AppointmentsKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import type {
  AppointmentEndReason,
  AppointmentSource,
  ConfirmChannel,
  NeedsMovingCause,
} from './data.ts';
import { addDays, dayMonth, weekdayOf } from './time.ts';

export type AppointmentText = (key: AppointmentsKey, values?: Record<string, unknown>) => string;

export function useAppointmentText(): AppointmentText {
  const { t } = useTranslation('appointments');
  return (key, values) => t(key, values ?? {});
}

const WEEKDAY = [
  'weekday0',
  'weekday1',
  'weekday2',
  'weekday3',
  'weekday4',
  'weekday5',
  'weekday6',
] as const satisfies readonly AppointmentsKey[];

const MONTH = [
  'month1',
  'month2',
  'month3',
  'month4',
  'month5',
  'month6',
  'month7',
  'month8',
  'month9',
  'month10',
  'month11',
  'month12',
] as const satisfies readonly AppointmentsKey[];

export const weekdayWord = (text: AppointmentText, date: string) =>
  text(WEEKDAY[weekdayOf(date)] ?? 'weekday0');

export const monthWord = (text: AppointmentText, month: number) =>
  text(MONTH[month - 1] ?? 'month1');

/** «الخميس 3 كانون الأول». */
export function longDay(text: AppointmentText, date: string): string {
  const [, m = 1, d = 1] = date.split('-').map(Number);
  return `${weekdayWord(text, date)} ${String(d)} ${monthWord(text, m)}`;
}

/** «الخميس 03/12». */
export const shortDay = (text: AppointmentText, date: string) =>
  `${weekdayWord(text, date)} ${dayMonth(date)}`;

/** Parts of a line joined as the drawings write them: «الخميس 03/12 · 10:30 · د. …». */
export const joined = (...parts: readonly string[]) => parts.filter((p) => p !== '').join(' · ');

/** «اليوم», «غدًا», else «الخميس 03/12». */
export function nearDay(text: AppointmentText, date: string, today: string): string {
  if (date === today) return text('todayWord');
  if (date === addDays(today, 1)) return text('tomorrowWord');
  return shortDay(text, date);
}

/** The zone's name for «الأوقات بتوقيت …»: Damascus in words, any other zone as named. */
export const zoneWord = (text: AppointmentText, zone: string) =>
  zone === 'Asia/Damascus' ? text('zoneDamascus') : zone;

export const SOURCE_WORD = {
  phone: 'sourcePhone',
  in_person: 'sourceInPerson',
  // A-05-02: a walk-in comes through the queue, never through booking.
  walk_in: 'sourceWalkIn',
  // A-11a-04: the patient's own, on the site or in the app.
  web: 'sourceWeb',
  app: 'sourceApp',
} as const satisfies Record<AppointmentSource, AppointmentsKey>;

export const isOnline = (source: AppointmentSource): source is 'web' | 'app' =>
  source === 'web' || source === 'app';

export const CHANNEL_WORD = {
  phone: 'channelPhone',
  whatsapp: 'channelWhatsapp',
  in_person: 'channelInPerson',
} as const satisfies Record<ConfirmChannel, AppointmentsKey>;

export const REASON_WORD = {
  patient_request: 'reasonPatientRequest',
  clinic: 'reasonClinic',
  doctor_leave: 'reasonDoctorLeave',
  other: 'reasonOther',
  // A-11a-04: how a request ends; nobody chooses these.
  declined: 'reasonDeclined',
  unanswered: 'reasonUnanswered',
  move_ended: 'reasonMoveEnded',
} as const satisfies Record<AppointmentEndReason, AppointmentsKey>;

export const CAUSE_WORD = {
  doctor_left_branch: 'causeDoctorLeftBranch',
  branch_closure: 'causeBranchClosure',
  doctor_leave: 'causeDoctorLeave',
  room_archived: 'causeRoomArchived',
  type_limits: 'causeTypeLimits',
  hours_changed: 'causeHoursChanged',
} as const satisfies Record<NeedsMovingCause, AppointmentsKey>;
