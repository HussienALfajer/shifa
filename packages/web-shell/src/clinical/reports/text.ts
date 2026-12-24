// The words of the report screens (slice A-08-07): the `reports` namespace of @shifa/i18n, the names
// of the kinds and of the fields a report still needs.
import type { ReportsKey } from '@shifa/i18n';
import type { IconName } from '@shifa/ui';
import { useTranslation } from 'react-i18next';
import type { ReportKind } from './model.ts';

export type ReportText = (key: ReportsKey, values?: Record<string, unknown>) => string;

export function useReportText(): ReportText {
  const { t } = useTranslation('reports');
  return (key, values) => t(key, values ?? {});
}

export const KINDS = [
  { kind: 'sick_leave', icon: 'calendar', word: 'kindSickLeave', what: 'chooseSickLeave' },
  { kind: 'medical_report', icon: 'file-text', word: 'kindReport', what: 'chooseReport' },
  { kind: 'referral', icon: 'users', word: 'kindReferral', what: 'chooseReferral' },
] as const satisfies readonly {
  kind: ReportKind;
  icon: IconName;
  word: ReportsKey;
  what: ReportsKey;
}[];

export const KIND_WORD = {
  sick_leave: 'kindSickLeave',
  medical_report: 'kindReport',
  referral: 'kindReferral',
} as const satisfies Record<ReportKind, ReportsKey>;

const FIELD: Readonly<Record<ReportKind, Readonly<Record<string, ReportsKey>>>> = {
  sick_leave: { leave_start: 'leaveStart', leave_days: 'leaveCount' },
  medical_report: { addressee: 'addressee' },
  referral: { addressee: 'referTo', reason: 'reason', allergies: 'allergies' },
};

/** The fields still needed; any section of a medical report is «قسم واحد على الأقل». */
export function missingWords(text: ReportText, kind: ReportKind, missing: readonly string[]) {
  const words = missing.map((linkId) => text(FIELD[kind][linkId] ?? 'oneSection'));
  return [...new Set(words)].join('، ');
}
