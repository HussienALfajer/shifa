// The duplicate box (slice A-03-09; contract rows "Duplicate candidates" and "Archived candidate";
// criteria 7, 11, 27): up to 5 charts that may be this patient, each with «فتح الملف»; an archived
// one muted with «مؤرشف» and the advice to ask the owner to restore it; one hidden by «مرضاي فقط»
// shown by its file number only. The tick under it lets the member register anyway.
import { Callout, RecordList, type RecordListItem } from '@shifa/ui';
import type { ReactNode } from 'react';
import type { Candidate } from '../data.ts';
import { nationalPhone } from '../format.ts';
import { type PatientText, sexAge, usePatientText } from '../text.ts';

const REASON = {
  same_phone_similar_name: 'reasonSamePhone',
  similar_name_near_birth_year: 'reasonNearBirth',
} as const;

function item(text: PatientText, c: Candidate, onOpenChart: (id: string) => void): RecordListItem {
  const card = c.card;
  if (!c.visible || card === null) {
    return {
      id: `hidden-${String(c.fileNumber)}`,
      title: text('hiddenCandidate'),
      locked: true,
      details: [
        { text: text('fileNumberShort', { number: c.fileNumber }) },
        { text: text('hiddenCandidateText') },
      ],
    };
  }
  const archived = card.state === 'archived';
  return {
    id: card.id,
    title: card.displayName,
    details: [
      ...(archived
        ? [{ badge: text('badgeArchived'), tone: 'neutral' as const, icon: 'archive' as const }]
        : []),
      { text: text('fileNumberShort', { number: card.fileNumber }) },
      { text: sexAge(text, card) },
      { text: nationalPhone(card.contactPhone), kind: 'latin' as const },
      {
        text: archived
          ? `${text(REASON[c.reason])} · ${text('archivedCandidateText')}`
          : text(REASON[c.reason]),
      },
    ],
    action: {
      label: text('openChart'),
      variant: 'secondary',
      onClick: () => {
        onOpenChart(card.id);
      },
    },
    dim: archived,
  };
}

export function CandidatesBox({
  candidates,
  onOpenChart,
  children,
}: {
  candidates: readonly Candidate[];
  onOpenChart: (id: string) => void;
  children: ReactNode;
}) {
  const text = usePatientText();
  const archived = candidates.length === 1 && candidates[0]?.card?.state === 'archived';
  return (
    <div role="region" aria-label={text('similarLabel')} className="flex flex-col gap-3">
      <Callout
        tone="warning"
        title={
          archived
            ? text('similarArchivedTitle')
            : text('similarTitle', { count: candidates.length })
        }
      >
        {text('similarText', { max: 5 })}
      </Callout>
      <RecordList
        aria-label={text('similarLabel')}
        layout="stack"
        size="sm"
        items={candidates.map((c) => item(text, c, onOpenChart))}
      />
      {children}
    </div>
  );
}
