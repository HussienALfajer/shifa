// «ملخص الزيارة» as it is prepared for the doctor to correct (spec A-11b criterion 22; slice A-11b-03):
// the signed visit's diagnoses as they are printed, its plan, and the follow-up booked from it.
// Nothing else of the note is read, and nothing is kept.
import { daysInWords } from '@shifa/clinical-templates/report';
import type { VisitSummaryDraft } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { wallClockOf } from '../scheduling/index.ts';
import { diagnosesOf, diagnosisView } from './diagnoses-store.ts';
import type { DiagnosisLists } from './diagnosis-list.ts';
import { printedDiagnosis } from './document-page.ts';
import { branchZone } from './document-paper.ts';
import { followUpOf } from './follow-ups.ts';
import { PLAN } from './visit-plan.ts';
import { sectionsOf, type VisitRow } from './visit-store.ts';

/** «بعد 7 أيام، يوم 05/01/2027»: the day itself says it to who reads it later. */
export function followUpWords(visitDay: string, date: string): string {
  const [year = '', month = '', day = ''] = date.split('-');
  const on = `يوم ${day}/${month}/${year}`;
  const days = Math.round((Date.parse(date) - Date.parse(visitDay)) / 86_400_000);
  if (days < 1) return on;
  const after = days === 1 ? 'يوم' : days === 2 ? 'يومين' : daysInWords(days);
  return `بعد ${after}، ${on}`;
}

export async function summaryDraft(
  tx: Tx,
  lists: DiagnosisLists,
  visit: VisitRow,
): Promise<VisitSummaryDraft> {
  const zone = await branchZone(tx, visit.branchId);
  const diagnoses = await diagnosesOf(tx, visit.id);
  const plan = (await sectionsOf(tx, visit.id)).get(PLAN);
  const next = await followUpOf(tx, visit, zone);
  const stands = next !== null && !['cancelled', 'no_show'].includes(next.appointment.state);
  return {
    found: diagnoses.map((d) => printedDiagnosis(diagnosisView(lists, d))).join('، '),
    todo: plan?.text.trim() ?? '',
    followUp: stands ? followUpWords(wallClockOf(visit.createdAt, zone).date, next.date) : '',
  };
}
