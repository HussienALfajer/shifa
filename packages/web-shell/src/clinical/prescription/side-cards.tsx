// Beside the lines (slice A-08-06; `A08Prescription`; spec A-08 criteria 8, 13–16): what was checked and
// what never is, the advice printed under the drugs, and what the doctor needs from the chart.
import { PRESCRIPTION_RULES } from '@shifa/contracts';
import { Button, cn, Icon, Textarea } from '@shifa/ui';
import type { ReactNode } from 'react';
import { wallClock } from '../../appointments/time.ts';
import type { Visit } from '../data.ts';
import { drugsLine } from '../documents/text.ts';
import { Nothing, Panel } from '../panel.tsx';
import { ageOfHead, dateOn, useClinicalText } from '../text.ts';
import { type CheckRow, checkRows } from './checks.ts';
import type { PrescriptionPage } from './data.ts';
import type { DraftView } from './draft-saver.ts';
import { useRxText } from './text.ts';
import type { Change } from './use-undo.ts';

const TONE: Record<CheckRow['tone'], { icon: string; words: string }> = {
  good: { icon: 'text-status-success-fg', words: '' },
  warning: { icon: 'text-status-warning-fg', words: '' },
  // The colour of the allergy itself, not of a mistake.
  danger: { icon: 'text-alert-critical-fg', words: 'font-semibold text-alert-critical-fg' },
  never: { icon: 'text-text-muted', words: 'text-text-muted' },
};

export function ChecksCard({
  view,
  page,
  writing,
  onDevice,
}: {
  view: DraftView;
  page: PrescriptionPage;
  writing: boolean;
  /** When the alerts were read, while the device checks over them itself; null otherwise. */
  onDevice: string | null;
}) {
  const text = useRxText();
  const { alerts, patient } = page;
  const rows = checkRows(text, { view, alerts, sex: patient.sex, writing });
  return (
    <Panel
      data-testid="rx-checks"
      title={text('checks')}
      caption={
        onDevice === null ? text('checksCaption') : text('checksCaptionOffline', { time: onDevice })
      }
    >
      <ul className="m-0 flex list-none flex-col p-0">
        {rows.map((row) => (
          <li
            key={row.id}
            data-tone={row.tone}
            className={cn(
              'flex items-start gap-3 border-t border-border-default py-2 text-data leading-body first:border-t-0',
              TONE[row.tone].words,
            )}
          >
            <Icon name={row.icon} className={cn('mt-0.5 shrink-0', TONE[row.tone].icon)} />
            <span className="min-w-0 break-words">{row.words}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const FOLLOW_UP = 'follow_up_advice';

export function AdviceCard({
  view,
  visit,
  writing,
  change,
}: {
  view: DraftView;
  visit: Visit;
  writing: boolean;
  change: Change;
}) {
  const text = useRxText();
  const max = PRESCRIPTION_RULES.adviceMax;
  const fromVisit = visit.sections.find((s) => s.linkId === FOLLOW_UP)?.text.trim() ?? '';
  const copy = () => {
    const here = view.advice.trim();
    if (here.includes(fromVisit)) {
      change(null, {}, text('adviceThere'));
      return;
    }
    const both = here === '' ? fromVisit : `${here}\n${fromVisit}`;
    if (both.length > max) change(null, {}, text('adviceNoRoom'));
    else change((c) => ({ ...c, advice: both }), {}, text('adviceCopied'));
  };
  return (
    <Panel
      data-testid="rx-advice"
      title={text('advice')}
      action={
        writing &&
        fromVisit !== '' && (
          <Button variant="ghost" size="sm" startIcon="copy" onClick={copy}>
            {text('adviceCopy')}
          </Button>
        )
      }
    >
      {writing ? (
        <Textarea
          label={text('adviceField', { max })}
          dir="auto"
          rows={3}
          value={view.advice}
          maxLength={max}
          onValueChange={(advice) => {
            change((c) => ({ ...c, advice }));
          }}
        />
      ) : view.advice.trim() === '' ? (
        <Nothing>{text('adviceNone')}</Nothing>
      ) : (
        <p dir="auto" className="m-0 text-body leading-body break-words whitespace-pre-wrap">
          {view.advice}
        </p>
      )}
    </Panel>
  );
}

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-3 border-t border-border-default py-2 first:border-t-0">
      <dt className="text-data leading-body text-text-muted">{name}</dt>
      <dd className="col-span-2 m-0 flex min-w-0 flex-col gap-1 text-data leading-body break-words">
        {children}
      </dd>
    </div>
  );
}
const Sub = ({ children }: { children: ReactNode }) => (
  <span className="text-caption leading-body text-text-muted">{children}</span>
);

export function FromFileCard({ page, visit }: { page: PrescriptionPage; visit: Visit }) {
  const text = useRxText();
  const clinical = useClinicalText();
  const { lastWeight, patient } = page;
  const { medications } = visit.summary;
  // One that ended in the visit is not offered at issue either (OD-320).
  const today = visit.diagnoses
    .filter((d) => d.status === 'active')
    .map((d) => d.list?.nameAr ?? d.text ?? '');
  return (
    <Panel data-testid="rx-from-file" title={text('fromFile')}>
      <dl className="m-0 flex flex-col">
        <Row name={text('age')}>{ageOfHead(clinical, patient)}</Row>
        <Row name={text('weight')}>
          {lastWeight === null ? (
            text('weightNone')
          ) : (
            <>
              <span>{text('weightValue', { value: lastWeight.value })}</span>
              <Sub>
                {dateOn(lastWeight.takenAt, visit.timeZone)} ·{' '}
                {wallClock(lastWeight.takenAt, visit.timeZone)}
              </Sub>
            </>
          )}
        </Row>
        <Row name={text('medications')}>
          {medications.length === 0
            ? text('medicationsNone')
            : medications.map((m) => (
                <span key={m.historyItemId} className="flex flex-col">
                  <bdi>{drugsLine([m.name])}</bdi>
                  {m.dose !== null && <Sub>{m.dose}</Sub>}
                </span>
              ))}
        </Row>
        <Row name={text('todayDiagnosis')}>
          {today.length === 0 ? (
            text('todayDiagnosisNone')
          ) : (
            <>
              <span>{today.join('، ')}</span>
              <Sub>{text('todayDiagnosisText')}</Sub>
            </>
          )}
        </Row>
      </dl>
    </Panel>
  );
}
