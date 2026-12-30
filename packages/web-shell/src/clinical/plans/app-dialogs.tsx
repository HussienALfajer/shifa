// Sending a plan to the patient's app, and taking it back (slice B-02-05; spec B-02a criterion 16;
// design/screens/dental-plans/send, no-account): what goes is looked at first, as the server prepares it,
// once for each opening, for that read is audited.
import { Button, Callout, SkeletonGroup, SkeletonText, useToast } from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useShell } from '../../providers.tsx';
import { ONCE } from '../chart/data.ts';
import { clinicalKey, clinicalResult } from '../data.ts';
import { Ask } from './ask.tsx';
import type { Plan } from './draft.ts';
import { PatientPlan, type PlanCopy } from './patient-plan.tsx';
import type { PlanWords } from './place.ts';
import { refusedSaid, type Said, SaidCallout } from './said.tsx';
import type { PlansPage } from './use-plans.ts';
import type { PlansText } from './words.ts';

/** The copy, or why there is none to look at. */
function usePlanCopy(tenantId: string, planId: string, text: PlansText) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'plan-copy', planId],
    queryFn: async (): Promise<{ copy: PlanCopy } | { said: Said }> => {
      const result = await clinicalResult(() =>
        shell.api.GET('/clinical/plans/{id}/release/preview', {
          params: { path: { id: planId } },
        }),
      );
      if (result.kind === 'ok') return { copy: result.value };
      if (result.kind === 'noAnswer' || result.status === 429)
        throw new Error('GET /clinical/plans/:id/release/preview failed');
      const words = refusalWords(text, result.code);
      return {
        said: words === null ? refusedSaid(text, result, () => '') : { tone: 'warning', words },
      };
    },
    ...ONCE,
  });
}

/** What became of the plan while it was looked at; null: said as any other refusal. */
function refusalWords(text: PlansText, code: string): string | null {
  switch (code) {
    case 'stale':
      return text('sendStale');
    case 'offer_changed':
      return text('sendOfferChanged');
    case 'offer_expired':
      return text('offerExpired');
    case 'plan_stopped':
      return text('refusedStopped');
    case 'patient_archived':
    case 'patient_merged':
      return text('refusedArchived');
    default:
      return null;
  }
}

interface Of {
  page: PlansPage;
  plan: Plan;
  words: PlanWords;
  online: boolean;
  onClose: () => void;
}

export function SendDialog({ page, plan, words, zone, online, onClose }: Of & { zone: string }) {
  const { text } = words;
  const toast = useToast();
  const { data, isError, isFetching, refetch } = usePlanCopy(page.of.tenantId, plan.id, text);
  const [said, setSaid] = useState<Said | null>(null);
  const copy = data !== undefined && 'copy' in data ? data.copy : null;
  const refused = data !== undefined && 'said' in data ? data.said : null;
  const hasAccount = plan.app.account !== 'none';

  const send = async () => {
    if (copy === null) return;
    setSaid(null);
    const { id, app } = plan;
    const { offerNumber } = copy;
    const body = { expectVersion: app.version, offerNumber };
    const end = await page.write({
      ...{ name: 'send', planId: id, did: '', what: [id, body] },
      ask: (api, commandId) =>
        api.PUT('/clinical/plans/{id}/release', {
          params: { path: { id } },
          body: { ...body, commandId },
        }),
      ends: ({ code }) => refusalWords(text, code),
    });
    if (end.kind === 'said') {
      setSaid(end.said);
      return;
    }
    onClose();
    if (end.kind === 'told') return;
    const isKept = end.plan.app.state === 'waiting_account';
    toast.show({ type: 'success', title: text(isKept ? 'keepDone' : 'sendDone') });
    // Offered anew since the plan was read: what was looked at, and sent, is that offer.
    if (offerNumber !== plan.offer?.number) await page.reread();
  };
  return (
    <Ask
      title={text('sendTitle')}
      about={text('sendText')}
      ok={text(hasAccount ? 'sendIt' : 'sendKeep')}
      off={!online || copy === null || isFetching}
      busy={page.busy !== null}
      onOk={() => void send()}
      no={text('offerNo')}
      onClose={onClose}
      text={text}
    >
      {!hasAccount && (
        <Callout tone="warning" title={text('sendNoAccountTitle')}>
          {text('sendNoAccountText')}
        </Callout>
      )}
      {said !== null && <SaidCallout said={said} />}
      {refused !== null && <SaidCallout said={refused} />}
      {copy !== null ? (
        <PatientPlan copy={copy} label={text('sendView')} words={words} zone={zone} />
      ) : isError && !isFetching ? (
        <Callout
          tone="danger"
          title={text('sendFailedTitle')}
          action={
            <Button size="sm" onClick={() => void refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('sendFailedText')}
        </Callout>
      ) : (
        refused === null && (
          <SkeletonGroup label={text('sendLoading')}>
            <SkeletonText lines={6} />
          </SkeletonGroup>
        )
      )}
    </Ask>
  );
}

export function WithdrawDialog({ page, plan, words: { text }, online, onClose }: Of) {
  const toast = useToast();
  const [said, setSaid] = useState<Said | null>(null);
  const withdraw = async () => {
    setSaid(null);
    const { id, app } = plan;
    const body = { expectVersion: app.version };
    const end = await page.write({
      ...{ name: 'withdraw', planId: id, did: '', what: [id, body] },
      ask: (api, commandId) =>
        api.POST('/clinical/plans/{id}/release/withdraw', {
          params: { path: { id } },
          body: { ...body, commandId },
        }),
      ends: ({ code }) => refusalWords(text, code),
    });
    if (end.kind === 'said') {
      setSaid(end.said);
      return;
    }
    if (end.kind === 'ok') toast.show({ type: 'success', title: text('withdrawDone') });
    onClose();
  };
  return (
    <Ask
      title={text('withdrawTitle')}
      about={text(plan.app.state === 'waiting_account' ? 'withdrawKept' : 'withdrawText')}
      ok={text('withdrawIt')}
      off={!online}
      danger
      busy={page.busy !== null}
      onOk={() => void withdraw()}
      onClose={onClose}
      text={text}
    >
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}
