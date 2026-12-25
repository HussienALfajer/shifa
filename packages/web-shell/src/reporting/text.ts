// The reports' words (slice A-12-05): the `reporting` namespace of @shifa/i18n, typed by its keys,
// and the word of every key and code a report answers with (screen contract A-12).
import type { Schemas } from '@shifa/api-client-ts';
import type { ReportingKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';

export type ReportingText = (key: ReportingKey, values?: Record<string, unknown>) => string;
export type ReportKey = Schemas['ReportKey'];
export type GroupBy = Schemas['ReportGroupBy'];

export function useReportingText(): ReportingText {
  const { t } = useTranslation('reporting');
  return (key, values) => t(key, values ?? {});
}

/** Each report's title, its definition and what an empty one says. */
export const REPORT_WORDS = {
  revenue: { title: 'revenueTitle', text: 'revenueText', empty: 'emptyRevenue' },
  receivables: { title: 'receivablesTitle', text: 'receivablesText', empty: 'emptyReceivables' },
  installments: {
    title: 'installmentsTitle',
    text: 'installmentsText',
    empty: 'emptyInstallments',
  },
  expenses: { title: 'expensesTitle', text: 'expensesText', empty: 'emptyExpenses' },
  rounding: { title: 'roundingTitle', text: 'roundingText', empty: 'emptyRounding' },
  sessions: { title: 'sessionsTitle', text: 'sessionsText', empty: 'emptySessions' },
  appointments: {
    title: 'appointmentsTitle',
    text: 'appointmentsText',
    empty: 'emptyAppointments',
  },
  new_patients: { title: 'newPatientsTitle', text: 'newPatientsText', empty: 'emptyNewPatients' },
  follow_ups: { title: 'followUpsTitle', text: 'followUpsText', empty: 'emptyFollowUps' },
} as const satisfies Record<ReportKey, Record<'title' | 'text' | 'empty', ReportingKey>>;

export const isReportKey = (key: string): key is ReportKey => Object.hasOwn(REPORT_WORDS, key);

/** «حسب»: the ways a report is grouped. */
export const GROUP_WORD = {
  doctor: 'byDoctor',
  branch: 'byBranch',
  service: 'byService',
  category: 'byCategory',
  source: 'bySource',
  day: 'byDay',
  month: 'byMonth',
} as const satisfies Record<GroupBy, ReportingKey>;

/** A group whose name is gone or never was. */
export const NAMELESS = {
  doctor: 'noDoctor',
  branch: 'noBranch',
  service: 'noService',
  category: 'noCategory',
  source: 'noName',
  day: 'noName',
  month: 'noName',
} as const satisfies Record<GroupBy, ReportingKey>;

/** Figures and columns by their key; the ages of the receivables carry their days. */
const LABEL: Readonly<Record<string, readonly [ReportingKey, Record<string, string>?]>> = {
  issued: ['issued'],
  collected: ['collected'],
  discounts: ['discounts'],
  voided: ['voided'],
  received: ['received'],
  expenses: ['expenses'],
  rounding: ['rounding'],
  rateGain: ['rateGain'],
  booked: ['booked'],
  seen: ['seen'],
  cancelled: ['cancelled'],
  noShow: ['noShow'],
  noShowRate: ['noShowRate'],
  walkIns: ['walkIns'],
  registered: ['registered'],
  firstVisits: ['firstVisits'],
  returning: ['returning'],
  attended: ['attended'],
  coming: ['coming'],
  missed: ['missed'],
  unbooked: ['unbooked'],
  total: ['total'],
  d0_30: ['ages0', { to: '30' }],
  d31_60: ['ages1', { from: '31', to: '60' }],
  d61_90: ['ages1', { from: '61', to: '90' }],
  d91_more: ['ages2', { from: '90' }],
  credit: ['creditColumn'],
  remaining: ['remaining'],
  due: ['due'],
  paid: ['paid'],
  count: ['countInstallments'],
  sessions: ['sessions'],
  short: ['short'],
  over: ['over'],
};

/** The name of a figure or a column; an unknown one as it came. */
export function labelOf(text: ReportingText, key: string): string {
  const word = LABEL[key];
  return word ? text(word[0], word[1]) : key;
}

/** The keys a cell or a group carries in place of words. */
const CODE: Readonly<Record<string, readonly [ReportingKey, Record<string, string>?]>> = {
  phone: ['sourcePhone'],
  in_person: ['sourceInPerson'],
  walk_in: ['sourceWalkIn'],
  web: ['sourceWeb'],
  app: ['sourceApp'],
  declined: ['reasonDeclined'],
  unanswered: ['reasonUnanswered'],
  booked: ['statusBooked'],
  confirmed: ['statusConfirmed'],
  waiting: ['statusWaiting'],
  in_room: ['statusInRoom'],
  done: ['statusDone'],
  no_show: ['statusNoShow'],
  cancelled: ['statusCancelled'],
  patient_request: ['reasonPatient'],
  clinic: ['reasonClinic'],
  doctor_leave: ['reasonLeave'],
  other: ['reasonOther'],
  photo: ['rowPhoto'],
  saturday: ['saturday'],
  sunday: ['sunday'],
  monday: ['monday'],
  tuesday: ['tuesday'],
  wednesday: ['wednesday'],
  thursday: ['thursday'],
  friday: ['friday'],
  same_day: ['leadSameDay'],
  days_1_3: ['leadDays', { from: '1', to: '3' }],
  days_4_7: ['leadDays', { from: '4', to: '7' }],
  days_8_14: ['leadRange', { from: '8', to: '14' }],
  days_15_more: ['leadMore', { from: '15' }],
};

export function codeText(text: ReportingText, code: string): string {
  const word = CODE[code];
  return word ? text(word[0], word[1]) : code;
}
