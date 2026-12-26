// What the doctor chooses before issuing (slice A-08-06; `A08IssueDialog`; spec A-08 criteria 13, 21, 24,
// 30, 38): the alerts and what was not checked, once more, then the signature, the medicines that go
// on the chart's list (none is ticked for them) and whether the diagnosis is printed.
import type { DocumentsKey } from '@shifa/i18n';
import { Button, Callout, Checkbox, Icon, SegmentedControl } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { ShowInAppPart } from '../../patient-app/release/issue-part.tsx';
import { AlertChips } from '../alerts.tsx';
import { useDocumentText } from '../documents/text.ts';
import { Part } from '../part.tsx';
import { checkOf, knownAgents, type LineCheck, safetyOf } from './checks.ts';
import type { PrescriptionPage } from './data.ts';
import type { DraftView } from './draft-saver.ts';
import { type DraftLine, drugWords, instructionWords } from './model.ts';
import { useRxText } from './text.ts';
import type { Issuing } from './use-issue.ts';

const Caption = ({ children }: { children: ReactNode }) => (
  <span className="text-caption leading-body text-text-muted">{children}</span>
);

export const lineWords = (line: DraftLine): string =>
  line.drug === null ? (line.free?.name ?? '') : drugWords(line.drug);

const POINT: Partial<Record<LineCheck, DocumentsKey>> = {
  acknowledged: 'pointAcknowledged',
  unchecked: 'pointUnchecked',
  names: 'pointNamesOnly',
};

const pointsOf = (view: DraftView, known: number) =>
  view.lines.flatMap((line, i) => {
    const safety = safetyOf(line, view);
    const key = POINT[checkOf(safety, known)];
    if (key === undefined) return [];
    const reason = safety?.acknowledgement?.reason ?? '';
    return [{ id: line.id, key, values: { index: String(i + 1), reason } }];
  });

/** The alerts of the chart, and what this prescription does about them. */
export function BeforeIssue({ page, view }: { page: PrescriptionPage; view: DraftView }) {
  const text = useDocumentText();
  const rx = useRxText();
  const unrecorded = view.summary.allergyState === 'not_recorded';
  const points = unrecorded
    ? [{ id: 'none', words: rx('checkNotRecorded', { sex: page.patient.sex }) }]
    : [
        // A line compared with the known agents only has no mark of its own: said here.
        ...view.summary.agentsUnknown.map((agent) => ({
          id: `agent:${agent}`,
          words: rx('checkAgentUnknown', { agent }),
        })),
        ...pointsOf(view, knownAgents(view, page.alerts).length).map(({ id, key, values }) => ({
          id,
          words: text(key, values),
        })),
      ];
  return (
    <div className="flex flex-col gap-2">
      <AlertChips alerts={page.alerts} />
      {points.length > 0 && (
        <ul
          aria-label={text('beforeIssue')}
          data-testid="issue-points"
          className="m-0 flex list-none flex-col p-0"
        >
          {points.map(({ id, words }) => (
            <li
              key={id}
              className="flex items-start gap-2 border-t border-border-default py-2 text-data leading-body font-semibold text-alert-warning-fg first:border-t-0"
            >
              <Icon name="warning" className="mt-0.5 shrink-0" />
              <span className="min-w-0 break-words">{words}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** On a phone, where the paper comes after a press. */
export function IssueSummary({
  lines,
  open,
  onToggle,
}: {
  lines: readonly DraftLine[];
  open: boolean;
  onToggle: () => void;
}) {
  const text = useDocumentText();
  return (
    <Part title={text('summary')}>
      <ol className="m-0 flex list-decimal flex-col gap-2 ps-5 text-data leading-body">
        {lines.map((line) => (
          <li key={line.id}>
            <strong className="block break-words">
              <bdi>{lineWords(line)}</bdi>
            </strong>
            {instructionWords(line)}
          </li>
        ))}
      </ol>
      <span>
        <Button variant="secondary" startIcon={open ? 'eye-slash' : 'eye'} onClick={onToggle}>
          {text(open ? 'sheetHide' : 'sheetShow')}
        </Button>
      </span>
    </Part>
  );
}

export function IssueOptions({
  issuing,
  page,
  lines,
}: {
  issuing: Issuing;
  page: PrescriptionPage;
  lines: readonly DraftLine[];
}) {
  const text = useDocumentText();
  const { preview, signing } = issuing;
  // The request that may already have been carried out goes again as it was.
  const locked = issuing.busy !== null || issuing.phase.kind === 'lost';
  const noImage = preview.data !== undefined && !preview.data.signing.imageAvailable;
  const { sex } = page.patient;
  const diagnoses = preview.data?.diagnoses ?? [];
  const layout = preview.data?.page.layout;
  return (
    <>
      <Part title={text('signing')}>
        <SegmentedControl
          aria-label={text('signing')}
          value={signing}
          disabled={locked}
          items={[
            { value: 'hand', label: text('signHand') },
            {
              value: 'image',
              label: text('signImage'),
              disabled: preview.data === undefined || noImage,
            },
          ]}
          onValueChange={(value) => {
            issuing.setSigning(value === 'image' ? 'image' : 'hand');
          }}
        />
        <Caption>
          {text(noImage ? 'signImageNone' : signing === 'image' ? 'signImageText' : 'signHandText')}
          {noImage && (
            <>
              {' '}
              <Link to="/account/print">{text('signImageUpload')}</Link>
            </>
          )}
        </Caption>
      </Part>
      <Part title={text('medications', { sex })}>
        <Caption>{text('medicationsText', { sex })}</Caption>
        <div className="flex flex-col">
          {lines.map((line) => (
            <Checkbox
              key={line.id}
              checked={issuing.medications.has(line.id)}
              disabled={locked}
              onCheckedChange={(on) => {
                issuing.toggleMedication(line.id, on);
              }}
            >
              <bdi>{lineWords(line)}</bdi>
            </Checkbox>
          ))}
        </div>
      </Part>
      <ShowInAppPart app={issuing.app} sex={sex} disabled={locked} />
      {layout !== undefined && (
        <Part title={text('paper')}>
          {diagnoses.length > 0 && (
            <Checkbox
              checked={issuing.diagnosis}
              disabled={locked}
              onCheckedChange={issuing.setDiagnosis}
            >
              {text('printDiagnosis', { diagnosis: diagnoses.join('، ') })}
            </Checkbox>
          )}
          <Caption>
            {text(layout.header === 'system' ? 'paperSystem' : 'paperPreprinted', {
              size: layout.paper.toUpperCase(),
            })}
          </Caption>
        </Part>
      )}
      <Callout tone="info" title={text('afterTitle')}>
        {text('afterText')}
      </Callout>
    </>
  );
}
