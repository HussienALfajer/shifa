// The cards beside the timeline (slice A-07-13; `A07Chart`; spec A-07 criteria 13, 16): the chart's
// active problems with «حُلّت» for the doctor, and what the patient takes now, kept under «التاريخ
// المرضي».
import { Badge, Button } from '@shifa/ui';
import { useState } from 'react';
import { DEFAULT_ZONE } from '../../appointments/book/use-booking.ts';
import { todayIn } from '../../appointments/time.ts';
import type { Problem } from '../diagnosis/model.ts';
import { ProblemLine, ResolveDialog } from '../diagnosis/problems-card.tsx';
import { drugsLine, useDocumentText } from '../documents/text.ts';
import { Nothing, Panel } from '../panel.tsx';
import { useClinicalText } from '../text.ts';
import type { ChartSummary } from './data.ts';

const LIST = 'm-0 flex list-none flex-col p-0';

export function ChartProblemsCard({
  tenantId,
  patientId,
  problems,
  resolves,
  online,
  onChanged,
}: {
  tenantId: string;
  patientId: string;
  problems: readonly Problem[];
  resolves: boolean;
  online: boolean;
  /** Resolved here, or not as shown any more: the cards are read again. */
  onChanged: () => void;
}) {
  const text = useClinicalText();
  const [asked, setAsked] = useState<Problem | null>(null);
  return (
    <Panel
      data-testid="chart-problems"
      title={text('problems')}
      caption={text('chartProblemsText')}
    >
      {problems.length === 0 ? (
        <Nothing>{text('chartProblemsNone')}</Nothing>
      ) : (
        <ul className={LIST}>
          {problems.map((problem) => (
            <ProblemLine
              key={problem.id}
              problem={problem}
              disabled={!online}
              onResolve={
                resolves
                  ? () => {
                      setAsked(problem);
                    }
                  : null
              }
            />
          ))}
        </ul>
      )}
      {asked !== null && (
        <ResolveDialog
          tenantId={tenantId}
          patientId={patientId}
          problem={asked}
          today={todayIn(DEFAULT_ZONE)}
          onResolved={onChanged}
          onStale={onChanged}
          onClose={() => {
            setAsked(null);
          }}
        />
      )}
    </Panel>
  );
}

export function MedicationsCard({
  medications,
  edits,
  online,
  onDocument,
  onEdit,
}: {
  medications: ChartSummary['medications'];
  edits: boolean;
  online: boolean;
  /** The prescription that added one, to its viewer (A-08-06). */
  onDocument: (id: string) => void;
  /** To «التاريخ المرضي», where they are kept. */
  onEdit: () => void;
}) {
  const text = useClinicalText();
  const documentText = useDocumentText();
  return (
    <Panel
      data-testid="chart-medications"
      title={text('chartMedications')}
      caption={text('chartMedicationsText')}
      action={
        edits && (
          <Button
            variant="ghost"
            size="sm"
            startIcon="pencil"
            aria-label={text('chartMedicationsEdit')}
            onClick={onEdit}
          >
            {text('historyEdit')}
          </Button>
        )
      }
    >
      {medications.length === 0 ? (
        <Nothing>{text('chartMedicationsNone')}</Nothing>
      ) : (
        <ul className={LIST}>
          {medications.map((m) => (
            <li
              key={m.historyItemId}
              className="flex flex-wrap items-center gap-2 border-t border-border-default py-2 text-data leading-body first:border-t-0 last:pb-0"
            >
              <span className="min-w-0 break-words">
                <strong>
                  <bdi>{drugsLine([m.name])}</bdi>
                </strong>
                {m.dose !== null && (
                  <>
                    {' · '}
                    <bdi>{m.dose}</bdi>
                  </>
                )}
              </span>
              {m.anticoagulant && <Badge tone="warning">{text('anticoagulant')}</Badge>}
              {m.source === 'self_reported' && (
                <Badge tone="outline" icon="user">
                  {text('historySelfReported')}
                </Badge>
              )}
              {m.documentId !== null && (
                <Button
                  variant="ghost"
                  size="sm"
                  startIcon="eye"
                  className="ms-auto"
                  disabled={!online}
                  onClick={() => {
                    if (m.documentId !== null) onDocument(m.documentId);
                  }}
                >
                  {documentText('openPrescription')}
                  <span className="sr-only"> {m.name}</span>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
