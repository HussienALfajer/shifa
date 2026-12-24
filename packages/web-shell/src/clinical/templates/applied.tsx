// What a bundle added, over the visit (slice A-08-07; `A08ApplyBundle` state `applied`; spec A-08 criteria
// 18, 46): what joined, what an allergy kept out and what waits for its reason in the prescription;
// and the way back, all of it, until something of it was changed. One added earlier is said in a line.
import { Button, Callout, useToast } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalResult, type Visit } from '../data.ts';
import { agentWords, momentOn, useClinicalText } from '../text.ts';
import type { Applied } from './apply-model.ts';
import { AFTER_WORD, useTemplateText } from './text.ts';
import type { ApplyProps } from './use-apply.ts';

type AppliedBundle = Visit['bundles'][number];
const names = (list: readonly string[]) => list.map((n) => `\u2068${n}\u2069`).join('، ');

export function AppliedBundles({
  visit,
  made,
  online,
  here = null,
  ...writes
}: {
  visit: Visit;
  /** Those added from this screen, whose details are known. */
  made: readonly Applied[];
  online: boolean;
  /** The prescription on the screen: no way to it is offered. Null on the visit. */
  here?: string | null;
} & Pick<ApplyProps, 'flush' | 'around'>) {
  if (!visit.own || visit.state !== 'draft') return null;
  // The visit says all of them; a prescription only what was just added from it.
  const shown = visit.bundles.filter(
    (b) => here === null || made.some((m) => m.applicationId === b.applicationId),
  );
  return shown.map((bundle) => (
    <One
      key={bundle.applicationId}
      {...writes}
      visit={visit}
      bundle={bundle}
      made={made.find((m) => m.applicationId === bundle.applicationId) ?? null}
      online={online}
      here={here}
    />
  ));
}

function One({
  visit,
  bundle,
  made,
  online,
  here,
  flush,
  around,
}: {
  visit: Visit;
  bundle: AppliedBundle;
  made: Applied | null;
  online: boolean;
  here: string | null;
} & Pick<ApplyProps, 'flush' | 'around'>) {
  const text = useTemplateText();
  const clinical = useClinicalText();
  const toast = useToast();
  const { shell } = useShell();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'changed' | 'failed' | null>(null);
  const { name, applicationId, followUp } = bundle;
  const undo = async () => {
    setBusy(true);
    setProblem(null);
    // What was typed since is on the server first: it may be what keeps the bundle from going.
    const saved = await flush();
    const held: { result: ClinicalResult<unknown> } = { result: { kind: 'noAnswer' } };
    if (saved)
      await around(async () => {
        held.result = await clinicalResult(() =>
          shell.api.DELETE('/clinical/visits/{id}/bundles/{applicationId}', {
            params: { path: { id: visit.id, applicationId } },
          }),
        );
        return held.result.kind !== 'refused' || held.result.status === 409;
      });
    setBusy(false);
    const { result } = held;
    if (result.kind === 'ok') {
      toast.show({ type: 'success', title: text('undone', { name }) });
      return;
    }
    const changed = result.kind === 'refused' && result.code === 'changed_since';
    setProblem(changed ? 'changed' : 'failed');
  };
  if (problem === 'changed')
    return (
      <Callout
        data-testid="bundle-undo-refused"
        tone="warning"
        title={text('undoChangedTitle', { name })}
      >
        {text('undoChanged')}
      </Callout>
    );
  const parts =
    made === null
      ? []
      : [
          ...(made.diagnoses.length > 0 ? [text('appliedDiagnosis')] : []),
          ...(made.drugs.length > 0 ? [text('appliedDrugs', { names: names(made.drugs) })] : []),
          ...(made.advice ? [text('appliedAdvice')] : []),
          ...(followUp === null
            ? []
            : [text('appliedFollowUp', { after: text(AFTER_WORD[followUp.interval]) })]),
        ];
  const { prescriptionId = null } = made ?? {};
  const { sex } = visit.patient;
  return (
    <div data-testid="bundle-applied" className="flex flex-col gap-2">
      <Callout tone={made === null ? 'info' : 'success'} title={text('appliedTitle', { name })}>
        {made === null
          ? text('appliedAt', { time: momentOn(bundle.appliedAt, visit) })
          : text('appliedText', { parts: parts.join('، ') })}
      </Callout>
      {problem === 'failed' && <Callout tone="danger">{text('undoFailed')}</Callout>}
      {made !== null && made.skipped.names.length > 0 && (
        <Callout tone="warning" title={text('skippedTitle', { names: names(made.skipped.names) })}>
          {text('skippedText', { sex, agents: agentWords(clinical, made.skipped.allergies) })}
        </Callout>
      )}
      {made !== null && made.forced.names.length > 0 && (
        <Callout tone="warning" title={text('forcedTitle', { names: names(made.forced.names) })}>
          {text('forcedText', { agents: agentWords(clinical, made.forced.allergies) })}
        </Callout>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {prescriptionId !== null && prescriptionId !== here && (
          <Link
            to="/visits/$id/prescriptions/$prescriptionId"
            params={{ id: visit.id, prescriptionId }}
            className={buttonLinkClass('secondary')}
          >
            {text('openPrescription')}
          </Link>
        )}
        <Button
          variant="ghost"
          aria-label={text('undoOf', { name })}
          loading={busy}
          disabled={!online}
          onClick={undo}
        >
          {text('undo')}
        </Button>
      </div>
    </div>
  );
}
