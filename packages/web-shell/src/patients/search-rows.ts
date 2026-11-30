// The rows of «المرضى» and «فتحتها مؤخرًا» (slice A-03-09; `A03Search`): each result's name with
// its matched words heavier (improvement 1), why it matched, the file number, sex and age, the
// phone in its national form and the family size; archived muted with «مؤرشف», a merged number
// with «مدموج» and the number typed.
import type { RecordListCell, RecordListColumn, RecordListDetail, RecordListItem } from '@shifa/ui';
import type { RecentPatient, SearchResult } from './data.ts';
import { ago, nationalPhone, shortDate } from './format.ts';
import { MATCH_WORD, type PatientText, RELATION_OF_HOLDER, sexAge } from './text.ts';

export const chartHref = (id: string) => `/patients/${id}`;

const words = (part: string | null) => (part ?? '').split(/\s+/).filter((w) => w !== '');

/** The indexes of the display name's words that belong to the matched name parts. */
export function matchedWords(result: SearchResult): number[] {
  const parts = [result.givenName, result.fatherName, result.familyName];
  const marks: number[] = [];
  let at = 0;
  parts.forEach((part, index) => {
    const count = words(part).length;
    if (result.matchedParts.includes(index)) {
      for (let i = 0; i < count; i += 1) marks.push(at + i);
    }
    at += count;
  });
  return marks;
}

function reason(text: PatientText, result: SearchResult): string {
  if (result.mergedFileNumber !== null) {
    return text('mergedInThis', { number: result.mergedFileNumber });
  }
  const parts = [text(MATCH_WORD[result.matchedBy])];
  if (result.relation !== null) parts.push(text(RELATION_OF_HOLDER[result.relation]));
  if (result.state === 'archived' && result.archivedAt !== null) {
    parts.push(text('archivedOn', { date: shortDate(result.archivedAt) }));
  }
  return parts.join(' · ');
}

export function resultColumns(text: PatientText, tablet: boolean): RecordListColumn[] {
  const columns: RecordListColumn[] = [
    { header: text('colFileNumber'), weight: tablet ? 0.8 : 0.7 },
    { header: text('colSexAge'), weight: tablet ? 1.1 : 1 },
    { header: text('colPhone'), weight: tablet ? 1.5 : 1.3 },
  ];
  if (!tablet) columns.push({ header: text('colFamily'), weight: 0.6 });
  return columns;
}

export function resultItem(
  text: PatientText,
  result: SearchResult,
  device: 'desktop' | 'tablet' | 'phone',
): RecordListItem {
  const details: RecordListDetail[] = [];
  if (result.state === 'archived') {
    details.push({ badge: text('badgeArchived'), tone: 'neutral', icon: 'archive' });
  }
  if (result.mergedFileNumber !== null) details.push({ badge: text('badgeMerged'), tone: 'info' });
  details.push({ text: reason(text, result) });
  const cells: RecordListCell[] = [
    { text: String(result.fileNumber), kind: 'number' },
    { text: sexAge(text, result) },
    { text: nationalPhone(result.contactPhone), kind: 'latin' },
  ];
  if (device === 'desktop') {
    cells.push({ text: String(result.familySize), icon: 'users' });
  } else if (device === 'phone') {
    cells.push({ text: text('familyCount', { count: result.familySize }) });
  }
  return {
    id: result.id,
    title: result.displayName,
    matches: matchedWords(result),
    details,
    cells,
    href: chartHref(result.id),
    dim: result.state === 'archived',
  };
}

export function recentItem(text: PatientText, item: RecentPatient): RecordListItem {
  return {
    id: item.id,
    title: item.displayName,
    details: [
      { text: text('fileNumberShort', { number: item.fileNumber }) },
      { text: ago(item.openedAt) },
    ],
    href: chartHref(item.id),
  };
}
