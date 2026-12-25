// The alert chips of every clinical header and «من الملف» beside a note (spec A-07 criteria 15, 33,
// 35; slice A-07-05), read from a chart's active history. Pure: the caller has read the rows for a
// member who may see them. Critical is a severe allergy alone; then the warnings (other allergies,
// blood thinners, chronic diseases), then what is only told (flagged items, pregnancy until its
// date), then what is known of allergies when the chart has none.
import type {
  AlertChip,
  AlertSeverity,
  CurrentMedication,
  VisitChartSummary,
} from '@shifa/contracts';
import type { DiagnosisLists } from './diagnosis-list.ts';
import { diseaseOf, type HistoryRow } from './history-store.ts';

const chip = (
  row: HistoryRow,
  kind: AlertChip['kind'],
  severity: AlertSeverity,
  label: string | null,
  detail: string | null = null,
): AlertChip => ({ kind, severity, label, detail, source: row.source, historyItemId: row.id });

/** A disease's name: Arabic from the list, or as typed. */
export function diseaseName(lists: DiagnosisLists, row: HistoryRow): string {
  const { list, text } = diseaseOf(lists, row.fields);
  return list?.nameAr ?? text ?? '';
}

function chipOf(lists: DiagnosisLists, row: HistoryRow, today: string): AlertChip | null {
  const { agent, reaction, severity, name, anticoagulant, text, expectedDate } = row.fields;
  if (row.type === 'allergy') {
    const level = severity === 'severe' ? 'critical' : 'warning';
    return chip(row, 'allergy', level, agent ?? null, reaction ?? null);
  }
  if (row.type === 'chronic') return chip(row, 'chronic', 'warning', diseaseName(lists, row));
  if (row.type === 'pregnancy') {
    if (expectedDate === undefined || expectedDate < today) return null;
    return chip(row, 'pregnancy', 'info', null, expectedDate);
  }
  if (row.type === 'medication' && anticoagulant) {
    return chip(row, 'anticoagulant', 'warning', name ?? null);
  }
  return row.flagged ? chip(row, 'flagged', 'info', name ?? text ?? null) : null;
}

const ORDER: Readonly<Record<AlertChip['kind'], number>> = {
  allergy: 1,
  anticoagulant: 2,
  chronic: 3,
  flagged: 4,
  pregnancy: 5,
  no_known_allergy: 6,
  allergy_not_recorded: 6,
};
const rank = ({ kind, severity }: AlertChip) => (severity === 'critical' ? 0 : ORDER[kind]);

/**
 * The chips of a chart whose active history is `rows`, on `today`. `saidNone`: the patient said «لا
 * يوجد» of allergies, which records nothing: the chip says who said it.
 */
export function alertsOf(
  lists: DiagnosisLists,
  rows: readonly HistoryRow[],
  today: string,
  saidNone: boolean,
): AlertChip[] {
  const chips = rows.flatMap((row) => chipOf(lists, row, today) ?? []);
  if (!rows.some((r) => r.type === 'allergy')) {
    const none = rows.find((r) => r.type === 'no_known_allergy');
    chips.push(
      none
        ? chip(none, 'no_known_allergy', 'none', null)
        : {
            kind: 'allergy_not_recorded',
            severity: 'none',
            label: null,
            detail: null,
            source: saidNone ? 'self_reported' : null,
            historyItemId: null,
          },
    );
  }
  return chips.sort((a, b) => rank(a) - rank(b));
}

export const medicationsOf = (rows: readonly HistoryRow[]): CurrentMedication[] =>
  rows
    .filter((r) => r.type === 'medication')
    .map((r) => ({
      historyItemId: r.id,
      name: r.fields.name ?? '',
      dose: r.fields.dose ?? null,
      anticoagulant: r.fields.anticoagulant ?? false,
      source: r.source,
      documentId: r.fields.documentId ?? null,
    }));

/** «من الملف» but for its last visit. */
export function fileOf(
  lists: DiagnosisLists,
  rows: readonly HistoryRow[],
): Omit<VisitChartSummary, 'lastVisit'> {
  return {
    allergies: rows
      .filter((r) => r.type === 'allergy')
      .map((r) => ({
        historyItemId: r.id,
        agent: r.fields.agent ?? '',
        reaction: r.fields.reaction ?? null,
        severity: r.fields.severity ?? null,
        source: r.source,
      })),
    noKnownAllergy:
      rows.some((r) => r.type === 'no_known_allergy') && !rows.some((r) => r.type === 'allergy'),
    chronic: rows
      .filter((r) => r.type === 'chronic')
      .map((r) => ({
        historyItemId: r.id,
        name: diseaseName(lists, r),
        sinceYear: r.fields.sinceYear ?? null,
        source: r.source,
      })),
    medications: medicationsOf(rows),
  };
}
