// «خطط العلاج» in «ما يراه المريض» of a signed visit (slice B-02-05; spec B-02a criterion 16): every plan that
// was offered, how it stands in the patient's app, and the same sending and taking back as beside the
// plan itself. The plans are the one read of «الخطط»; without an offer nothing of them stands here.
import { Button, Callout } from '@shifa/ui';
import { useState } from 'react';
import type { Visit } from '../data.ts';
import { Panel } from '../panel.tsx';
import { type AppAsk, AppBadge, InApp } from './app-card.tsx';
import { SendDialog, WithdrawDialog } from './app-dialogs.tsx';
import { usePlanWords } from './place.ts';
import { SaidCallout } from './said.tsx';
import { usePlans } from './use-plans.ts';

export function ReleasePlans({
  tenantId,
  visit,
  online,
}: {
  tenantId: string;
  visit: Visit;
  online: boolean;
}) {
  const words = usePlanWords(visit.patient);
  const { text } = words;
  const page = usePlans(
    { tenantId, patientId: visit.patient.id, branchId: visit.branchId },
    true,
    words,
  );
  const [open, setOpen] = useState<{ what: AppAsk; planId: string } | null>(null);
  const zone = visit.timeZone;
  const { state, problem } = page;
  if (state === 'failed')
    return (
      <Panel title={text('releaseTitle')} data-testid="release-plans">
        <Callout
          tone="danger"
          title={text('plansFailedTitle')}
          action={
            <Button size="sm" onClick={() => void page.reread()}>
              {text('retry')}
            </Button>
          }
        >
          {text('plansFailedText')}
        </Callout>
      </Panel>
    );
  const offered = state === 'ready' ? page.plans.filter((p) => p.offer !== null) : [];
  if (offered.length === 0) return null;
  const asked = open && offered.find((p) => p.id === open.planId);
  const close = () => {
    setOpen(null);
  };
  return (
    <Panel title={text('releaseTitle')} data-testid="release-plans">
      {problem !== null && <SaidCallout said={problem.said} />}
      <ul className="m-0 flex list-none flex-col divide-y divide-border-default p-0">
        {offered.map((plan) => (
          <li key={plan.id} className="flex min-w-0 flex-col gap-2 py-3 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="m-0 text-body leading-heading font-semibold">{plan.name}</h3>
              <AppBadge plan={plan} text={text} />
            </div>
            <InApp
              {...{ plan, zone, text }}
              disabled={!online || page.busy !== null}
              onAsk={(what) => {
                setOpen({ what, planId: plan.id });
              }}
            />
          </li>
        ))}
      </ul>
      {asked && open.what === 'send' && (
        <SendDialog {...{ page, words, zone, online }} plan={asked} onClose={close} />
      )}
      {asked && open.what === 'withdraw' && (
        <WithdrawDialog {...{ page, words, online }} plan={asked} onClose={close} />
      )}
    </Panel>
  );
}
