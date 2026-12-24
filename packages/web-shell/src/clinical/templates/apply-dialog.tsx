// «باقة» in a visit and in its prescription (slice A-08-07; drawing `A08ApplyBundle`; spec A-08 criteria
// 17, 18, 46): one's bundles and the shared ones, then what the chosen one would add, each part
// ticked. The recorded allergies stand over it all. A visit's own plan is kept as a bundle from here.
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { AlertChips } from '../alerts.tsx';
import { planOf } from './apply-model.ts';
import type { BundlePreview } from './data.ts';
import { PickBundle } from './pick-bundle.tsx';
import { PreviewParts } from './preview-parts.tsx';
import { SaveFromVisit } from './save-from-visit.tsx';
import { useTemplateText } from './text.ts';
import { type ApplyProblem, type ApplyProps, useApply } from './use-apply.ts';

function ProblemCallout({ problem }: { problem: ApplyProblem }) {
  const text = useTemplateText();
  const say = (tone: 'warning' | 'danger', title: string, body: string) => (
    <Callout data-testid="bundle-problem" tone={tone} title={title}>
      {body}
    </Callout>
  );
  switch (problem.kind) {
    case 'stale':
      return say('warning', text('staleTitle', { time: problem.time }), text('staleText'));
    case 'changed':
      return say('warning', text('bundleChangedTitle'), text('bundleChangedText'));
    case 'lost':
      return say('warning', text('applyLostTitle'), text('applyLostText'));
    case 'limit':
      return say('danger', text('applyFailedTitle'), text('applyDiagnosisLimit'));
    case 'tooLong':
      return say('danger', text('applyFailedTitle'), text('applyTooLong'));
    case 'tooMany':
      return say('danger', text('applyFailedTitle'), text('applyTooMany'));
    case 'failed':
      return say('danger', text('applyFailedTitle'), text('applyFailedText'));
  }
}

export function BundleDialog({
  tenantId,
  online,
  onClose,
  ...props
}: ApplyProps & { tenantId: string; online: boolean; onClose: () => void }) {
  const text = useTemplateText();
  const { visit } = props;
  const { bundle, opened, busy, ...on } = useApply(props);
  // The visit's plan is being kept as a bundle instead.
  const [saving, setSaving] = useState(false);
  const picking = opened.step === 'pick';
  const [title, caption] = saving
    ? [text('saveVisitTitle'), text('saveVisitText')]
    : picking || bundle === null
      ? [text('pickTitle'), text('pickText')]
      : [text('applyTitle', { name: bundle.name }), text('applyText')];
  const close = (
    <Button variant="secondary" onClick={onClose}>
      {text('close')}
    </Button>
  );

  let body: ReactNode;
  if (saving)
    body = (
      <SaveFromVisit
        visitId={visit.id}
        flush={props.flush}
        online={online}
        onSaved={onClose}
        onBack={() => {
          setSaving(false);
        }}
      />
    );
  else
    switch (opened.step) {
      case 'pick':
        body = (
          <>
            {opened.problem === 'gone' && <Callout tone="warning">{text('applyGone')}</Callout>}
            <PickBundle
              tenantId={tenantId}
              online={online}
              onPick={on.pick}
              onSave={() => {
                setSaving(true);
              }}
            />
          </>
        );
        break;
      case 'loading':
        body = (
          <SkeletonGroup label={text('applyLoading')}>
            <SkeletonText lines={6} />
          </SkeletonGroup>
        );
        break;
      case 'closed':
        body = (
          <>
            <Callout tone="danger" title={text('applyFailedTitle')}>
              {text(opened.why === 'unsaved' ? 'applyUnsaved' : 'applyFailedText')}
            </Callout>
            <DialogActions>
              {close}
              <Button variant="primary" disabled={!online} onClick={on.again}>
                {text('retry')}
              </Button>
            </DialogActions>
          </>
        );
        break;
      case 'signed':
        body = (
          <>
            <Callout tone="warning" title={text('signedTitle')}>
              {text('signedText')}
            </Callout>
            <DialogActions>{close}</DialogActions>
          </>
        );
        break;
      case 'ready':
        body = (
          <Ready
            preview={opened.preview}
            problem={opened.problem}
            online={online}
            busy={busy}
            {...on}
          />
        );
    }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent className="w-(--shifa-width-140)" title={title} description={caption}>
        <div data-testid="bundle-dialog" data-step={opened.step} className="flex flex-col gap-4">
          {!saving && visit.alerts.length > 0 && <AlertChips alerts={visit.alerts} />}
          {!saving && visit.alerts.some((a) => a.kind === 'allergy_not_recorded') && (
            <Callout tone="warning">{text('allergyAskFirst')}</Callout>
          )}
          {body}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Ready({
  preview,
  problem,
  online,
  busy,
  ticks,
  onTicks,
  other,
  apply,
}: {
  preview: BundlePreview;
  problem: ApplyProblem | null;
  online: boolean;
  busy: boolean;
} & Pick<ReturnType<typeof useApply>, 'ticks' | 'onTicks' | 'other' | 'apply'>) {
  const text = useTemplateText();
  const plan = planOf(preview, ticks);
  const count = plan.parts.filter((p) => p.on).length;
  const all = count === plan.parts.length;
  return (
    <>
      {problem !== null && <ProblemCallout problem={problem} />}
      {preview.lines.some((l) => l.safety.cause === 'list_hidden') && (
        <Callout tone="info" title={text('listHiddenTitle')}>
          {text('listHiddenText')}
        </Callout>
      )}
      <PreviewParts preview={preview} plan={plan} ticks={ticks} onTicks={onTicks} />
      <p className="m-0 text-caption leading-body text-text-muted">{text('applyKeeps')}</p>
      {/* A long bundle scrolls under them: they stay at the dialog's end, over its padding. */}
      <DialogActions className="sticky -bottom-(--shifa-inset-surface) -mx-(--shifa-inset-surface) -mb-(--shifa-inset-surface) border-t border-border-default bg-bg-surface px-(--shifa-inset-surface) py-3">
        <Button variant="ghost" disabled={busy} onClick={other}>
          {text('applyOther')}
        </Button>
        <Button
          variant="primary"
          startIcon="plus"
          loading={busy}
          disabled={!online || count === 0}
          onClick={() => apply(preview, plan)}
        >
          {all
            ? text(plan.skipped.length > 0 ? 'applyAllBut' : 'applyAll')
            : text('applyParts', { count })}
        </Button>
      </DialogActions>
    </>
  );
}
