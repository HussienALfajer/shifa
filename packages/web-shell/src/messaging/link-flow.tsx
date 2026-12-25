// Linking the clinic's number (slice A-09-05; drawing `A09WhatsApp`, states `fresh`, `risk`, `scan`,
// `scanOld`, `linking`; spec A-09 criteria 13, 14, 33, 34): what to prepare, the risk text the owner
// accepts (its version is what the server stores), then the QR for the clinic's phone.
import type { MessagingKey } from '@shifa/i18n';
import { Badge, Button, Callout, Checkbox, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useIsPhone } from '../auth/media.ts';
import { useShell } from '../providers.tsx';
import { useCommand, useStillThisClinic, type WhatsAppState } from './data.ts';
import { LinkQr } from './link-qr.tsx';
import { Columns, MessagingCard, Points, RefusalCallout, Steps } from './parts.tsx';
import { useMessagingText } from './text.ts';

/** What the link was asked with: «رمز جديد» asks the same again. */
export interface Accepted {
  riskVersion: number;
  replace: boolean;
}

export function NewNumber({ locked, onStart }: { locked: boolean; onStart: () => void }) {
  const text = useMessagingText();
  const step = (title: MessagingKey, more: MessagingKey) => (
    <>
      <strong className="font-semibold">{text(title)}</strong> {text(more)}
    </>
  );
  return (
    <MessagingCard
      title={text('waNewTitle')}
      text={text('waNewText')}
      badge={
        <Badge tone="neutral" icon="minus">
          {text('waNewBadge')}
        </Badge>
      }
    >
      <h3 className="m-0 text-data leading-body font-semibold">{text('waPrepareTitle')}</h3>
      <Steps
        items={[
          step('waPrepareNumber', 'waPrepareNumberText'),
          step('waPreparePhone', 'waPreparePhoneText'),
          step('waPrepareApp', 'waPrepareAppText'),
        ]}
      />
      <div>
        <Button variant="primary" startIcon="phone" disabled={locked} onClick={onStart}>
          {text('waStart')}
        </Button>
      </div>
    </MessagingCard>
  );
}

const POINTS: Partial<Record<string, MessagingKey>> = {
  dedicated_number: 'riskDedicatedNumber',
  keep_online: 'riskKeepOnline',
  no_personal_use: 'riskNoPersonalUse',
};

export function RiskText({
  tenantId,
  replace,
  offline,
  onBack,
  onStale,
  onStarted,
}: {
  tenantId: string;
  replace: boolean;
  offline: boolean;
  onBack: () => void;
  /** The number was linked elsewhere meanwhile: read the state again. */
  onStale: () => void;
  onStarted: (state: WhatsAppState, accepted: Accepted) => void;
}) {
  const text = useMessagingText();
  const { shell } = useShell();
  const command = useCommand();
  const [agreed, setAgreed] = useState(false);
  const [changed, setChanged] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const risk = useQuery({
    queryKey: ['clinic', tenantId, 'messaging', 'risk'],
    queryFn: async () => {
      const { data } = await shell.api.GET('/messaging/whatsapp/risk');
      if (!data) throw new Error('GET /messaging/whatsapp/risk failed');
      return data;
    },
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    networkMode: 'always',
    // What is accepted is the text as it is now.
    staleTime: 0,
    gcTime: 0,
  });

  async function accept(riskVersion: number) {
    setRefused(null);
    const outcome = await command.send((commandId) =>
      shell.api.POST('/messaging/whatsapp/link', { body: { commandId, riskVersion, replace } }),
    );
    if (outcome.kind === 'ok') {
      onStarted(outcome.data, { riskVersion, replace });
      return;
    }
    if (outcome.code === 'risk_changed') {
      setAgreed(false);
      setChanged(true);
      await risk.refetch();
      return;
    }
    setRefused(outcome.code);
    if (outcome.code === 'already_linked') onStale();
  }

  const { data } = risk;
  return (
    <MessagingCard
      title={text('riskTitle')}
      {...(data ? { text: text('riskStep', { version: data.version }) } : {})}
    >
      {data ? (
        <>
          {changed && (
            <Callout tone="info" title={text('riskChangedTitle')}>
              {text('riskChangedText')}
            </Callout>
          )}
          {data.points.includes('may_be_banned') && (
            <Callout tone="warning" title={text('riskMayBeBannedTitle')}>
              {text('riskMayBeBannedText')}
            </Callout>
          )}
          <Points
            items={[
              ...data.points.flatMap((p) => {
                const key = POINTS[p];
                return key === undefined ? [] : [text(key)];
              }),
              text('riskIfBanned'),
              text('riskHowSent'),
            ]}
          />
          <Checkbox checked={agreed} onCheckedChange={setAgreed}>
            {text('riskAgree')}
          </Checkbox>
          <RefusalCallout code={refused} />
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="ghost" onClick={onBack}>
              {text('back')}
            </Button>
            <Button
              variant="primary"
              disabled={!agreed || offline}
              loading={command.busy}
              onClick={() => void accept(data.version)}
            >
              {text('riskAccept')}
            </Button>
          </div>
          <p className="m-0 text-caption leading-body text-text-muted">{text('riskSaved')}</p>
        </>
      ) : risk.isError ? (
        <Callout
          tone="danger"
          icon="wifi-slash"
          title={text('riskFailedTitle')}
          action={
            <Button size="sm" variant="secondary" onClick={() => void risk.refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('failedText')}
        </Callout>
      ) : (
        <SkeletonGroup label={text('loading')}>
          <SkeletonText lines={6} />
        </SkeletonGroup>
      )}
    </MessagingCard>
  );
}

export function ScanCode({
  tenantId,
  state,
  accepted,
  support,
  offline,
  onState,
  onMoved,
  onAskRisk,
}: {
  tenantId: string;
  state: WhatsAppState;
  accepted: Accepted | null;
  support: boolean;
  offline: boolean;
  onState: (state: WhatsAppState) => void;
  /** The server knows more than this page: read the state again. */
  onMoved: () => void;
  /** Another QR needs the risk text read again (this page did not show it). */
  onAskRisk: () => void;
}) {
  const text = useMessagingText();
  const { shell } = useShell();
  const phone = useIsPhone();
  const stillOurs = useStillThisClinic(tenantId);
  const again = useCommand();
  const stop = useCommand();
  // Each new code is a reading of its own.
  const [turn, setTurn] = useState(0);
  const [refused, setRefused] = useState<string | null>(null);

  async function newCode() {
    setRefused(null);
    if (accepted === null) {
      onAskRisk();
      return;
    }
    const outcome = await again.send((commandId) =>
      shell.api.POST('/messaging/whatsapp/link', { body: { commandId, ...accepted } }),
    );
    if (outcome.kind === 'ok') {
      onState(outcome.data);
      setTurn((n) => n + 1);
    } else if (outcome.code === 'risk_changed') onAskRisk();
    else {
      setRefused(outcome.code);
      if (outcome.code === 'already_linked') onMoved();
    }
  }

  async function stopLinking() {
    setRefused(null);
    const outcome = await stop.send(() =>
      shell.api.DELETE('/messaging/whatsapp/link', { body: { expectVersion: state.version } }),
    );
    if (outcome.kind === 'ok') onState(outcome.data);
    else {
      setRefused(outcome.code);
      if (outcome.code === 'stale') onMoved();
    }
  }

  if (support) {
    // The QR is the owner's alone: a support session is never even asked for it.
    return (
      <MessagingCard title={text('scanTitle')}>
        <p className="m-0 text-data leading-body">{text('scanSupport')}</p>
      </MessagingCard>
    );
  }
  return (
    <MessagingCard title={text('scanTitle')} text={text('scanStep')}>
      {phone && (
        <Callout tone="info" title={text('scanOtherDeviceTitle')}>
          {text('scanOtherDeviceText')}
        </Callout>
      )}
      <Columns even>
        <LinkQr
          key={turn}
          of="clinic"
          linking={state.state === 'linking'}
          expiredText={text('scanExpired', { minutes: 5 })}
          busy={again.busy}
          disabled={offline}
          stillOurs={stillOurs}
          onMoved={onMoved}
          onAgain={() => void newCode()}
        />
        <div className="flex min-w-0 flex-col gap-4">
          <Steps items={[text('scanStepOpen'), text('scanStepDevices'), text('scanStepScan')]} />
          <p className="m-0 text-caption leading-body text-text-muted">{text('scanFourDevices')}</p>
        </div>
      </Columns>
      <RefusalCallout code={refused} />
      <div>
        <Button
          variant="ghost"
          loading={stop.busy}
          disabled={offline}
          onClick={() => void stopLinking()}
        >
          {text('scanStop')}
        </Button>
      </div>
    </MessagingCard>
  );
}
