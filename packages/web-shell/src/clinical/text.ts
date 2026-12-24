// The clinical screens' words (slice A-07-11): the `clinical` namespace of @shifa/i18n, typed by its
// keys; the API's keys (sections, reasons, severities, file types) to their words. A section this
// client does not know yet still reads as one («قسم»), never as its linkId.
import type { ClinicalKey } from '@shifa/i18n';
import { useTranslation } from 'react-i18next';
import { dayIn, fullDate, wallClock } from '../appointments/time.ts';
import type { PatientHead, Visit } from './data.ts';

export type ClinicalText = (key: ClinicalKey, values?: Record<string, unknown>) => string;

export function useClinicalText(): ClinicalText {
  const { t } = useTranslation('clinical');
  return (key, values) => t(key, values ?? {});
}

export const SECTION_WORD: Readonly<Record<string, ClinicalKey>> = {
  chief_complaint: 'sectionChiefComplaint',
  present_illness: 'sectionPresentIllness',
  examination: 'sectionExamination',
  assessment: 'sectionAssessment',
  plan: 'sectionPlan',
  follow_up_advice: 'sectionFollowUpAdvice',
};

export const sectionTitle = (text: ClinicalText, linkId: string) =>
  text(SECTION_WORD[linkId] ?? 'sectionOther');

export const REASON_WORD = {
  correction: 'reasonCorrection',
  late_entry: 'reasonLate',
  result: 'reasonResult',
  other: 'reasonOther',
} as const satisfies Record<string, ClinicalKey>;

export const SEVERITY_WORD = {
  mild: 'severityMild',
  moderate: 'severityModerate',
  severe: 'severitySevere',
} as const satisfies Record<string, ClinicalKey>;

/** «بنسلين (شديدة)، أسبرين». */
export const agentWords = (
  text: ClinicalText,
  allergies: readonly { agent: string; severity: keyof typeof SEVERITY_WORD | null }[],
) =>
  allergies
    .map((a) => (a.severity === null ? a.agent : `${a.agent} (${text(SEVERITY_WORD[a.severity])})`))
    .join('، ');

export const SIDE_WORD = {
  right: 'sideRight',
  left: 'sideLeft',
  both: 'sideBoth',
} as const satisfies Record<string, ClinicalKey>;

export const FILE_WORD = {
  lab_result: 'fileLab',
  outside_report: 'fileReport',
  film_photo: 'fileFilm',
  photo: 'filePhoto',
  other: 'fileOther',
} as const satisfies Record<string, ClinicalKey>;

/** «34 سنة», «14 شهرًا», with «~ » before an estimated one. */
export function ageOfHead(text: ClinicalText, { age }: PatientHead): string {
  const words =
    age.months === null
      ? text('ageYears', { count: age.years })
      : text('ageMonths', { count: age.months });
  return age.estimated ? `~ ${words}` : words;
}

/** `dd/mm/yyyy` of an instant on the visit's own clock (its branch's zone). */
export const dateOn = (at: string, zone: string) => fullDate(dayIn(at, zone));

/** `HH:mm`, with the date before it when it is not of the visit's day. */
export function momentOn(at: string, visit: Pick<Visit, 'timeZone' | 'createdAt'>): string {
  const zone = visit.timeZone;
  const time = wallClock(at, zone);
  return dayIn(at, zone) === dayIn(visit.createdAt, zone) ? time : `${dateOn(at, zone)} ${time}`;
}
