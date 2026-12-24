// «واتساب العيادة» at `/settings/whatsapp` (slice A-09-05; drawing `A09WhatsApp`, approved 2026-12-24;
// spec A-09 criteria 13, 14, 19, 33, 34, 46, 48, 49): the owner links the clinic's one number, sees how
// it stands, and stops, resumes or tries it. A support session sees the state alone. The page hears
// `messaging.whatsapp` signals; what the owner may do is the answer's `allowed`, nothing is guessed.
import { Button, Callout, EmptyState, MessageBubble } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { useOnline } from '../appointments/book/use-booking.ts';
import { clockTime } from '../auth/dates.ts';
import { PageDenied, PageFailed, PageLoading } from '../clinical/printing/page-parts.tsx';
import { isSupport } from '../guard.ts';
import { RealtimeProvider, useShellRealtimeToken } from '../realtime/index.ts';
import {
  useTrialState,
  useWhatsApp,
  useWhatsAppSignal,
  type WhatsAppState,
  type WhatsAppTest,
  whatsappKey,
} from './data.ts';
import { type Accepted, NewNumber, RiskText, ScanCode } from './link-flow.tsx';
import { Column, MessagingCard, MessagingFrame, mayOpen } from './parts.tsx';
import { OptInsCard, StateCard } from './state-card.tsx';
import { isolated, useMessagingText } from './text.ts';
import { TrialDialog } from './trial-dialog.tsx';
import { OtherNumberDialog, ResumeDialog, UnlinkDialog } from './whatsapp-dialogs.tsx';

type Asked = 'unlink' | 'other' | 'resume' | 'try';
type Said = { kind: 'unlinked'; moved: number } | { kind: 'resumed' };

function Heard({ tenantId, pausedUntil }: { tenantId: string; pausedUntil: string | null }) {
  useWhatsAppSignal(tenantId, pausedUntil);
  return null;
}

const SCANNING: ReadonlySet<WhatsAppState['state']> = new Set(['scanning', 'linking']);

/** True from the moment a link started here ends linked, until the page is left. */
function useJustLinked(state: WhatsAppState['state']): boolean {
  const before = useRef(state);
  const [just, setJust] = useState(false);
  useEffect(() => {
    if (state === 'linked' && SCANNING.has(before.current)) setJust(true);
    else if (state !== 'linked') setJust(false);
    before.current = state;
  }, [state]);
  return just;
}

export function WhatsAppPage() {
  const text = useMessagingText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const allowed = mayOpen(session, 'whatsapp');
  const read = useWhatsApp(tenantId, allowed);
  const fetchToken = useShellRealtimeToken();
  return (
    <MessagingFrame
      tab="whatsapp"
      title="waTitle"
      description="waText"
      offline={text('waOfflineText', {
        time: read.dataUpdatedAt === 0 ? '' : clockTime(read.dataUpdatedAt),
      })}
    >
      {allowed && (
        <RealtimeProvider key={tenantId} fetchToken={fetchToken}>
          <Heard tenantId={tenantId} pausedUntil={read.data?.pausedUntil ?? null} />
        </RealtimeProvider>
      )}
      <Column>
        {!allowed ? (
          <PageDenied title={text('waDeniedTitle')} text={text('waDeniedText')} />
        ) : read.data ? (
          <Body tenantId={tenantId} state={read.data} support={isSupport(session)} />
        ) : read.isError ? (
          <PageFailed title={text('waFailedTitle')} retry={() => void read.refetch()} />
        ) : (
          <PageLoading />
        )}
      </Column>
    </MessagingFrame>
  );
}

function NotIncluded({ children }: { children?: ReactNode }) {
  const text = useMessagingText();
  return (
    <MessagingCard title={text('waTitle')}>
      <EmptyState
        icon="phone"
        headingLevel={3}
        title={text('stateNotIncludedTitle')}
        description={text('stateNotIncludedText')}
        actions={children}
      />
    </MessagingCard>
  );
}

function Body({
  tenantId,
  state,
  support,
}: {
  tenantId: string;
  state: WhatsAppState;
  support: boolean;
}) {
  const text = useMessagingText();
  const queryClient = useQueryClient();
  const online = useOnline();
  const justLinked = useJustLinked(state.state);
  /** The risk text is open: for the first number, the same again, or another in its place. */
  const [risk, setRisk] = useState<{ replace: boolean } | null>(null);
  const [accepted, setAccepted] = useState<Accepted | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const [tried, setTried] = useState<{ trial: WhatsAppTest; at: number } | null>(null);
  const locked = !online || support;

  const put = (next: WhatsAppState) => {
    queryClient.setQueryData(whatsappKey(tenantId), next);
  };
  const reread = () => {
    void queryClient.invalidateQueries({ queryKey: whatsappKey(tenantId) });
  };
  const ask = (next: Asked) => () => {
    setSaid(null);
    setAsked(next);
  };
  const toRisk = (replace: boolean) => () => {
    setSaid(null);
    setTried(null);
    setAsked(null);
    setRisk({ replace });
  };
  const close = () => {
    setAsked(null);
  };

  if (risk !== null && !support) {
    return (
      <RiskText
        tenantId={tenantId}
        onStale={reread}
        replace={risk.replace}
        offline={!online}
        onBack={() => {
          setRisk(null);
        }}
        onStarted={(next, how) => {
          setAccepted(how);
          setRisk(null);
          put(next);
        }}
      />
    );
  }
  if (SCANNING.has(state.state)) {
    return (
      <ScanCode
        tenantId={tenantId}
        state={state}
        accepted={accepted}
        support={support}
        offline={!online}
        onState={put}
        onMoved={reread}
        onAskRisk={toRisk(accepted?.replace ?? false)}
      />
    );
  }
  const unlink = asked === 'unlink' && (
    <UnlinkDialog
      state={state}
      onClose={close}
      onStale={reread}
      onDone={(next, moved) => {
        close();
        setTried(null);
        put(next);
        setSaid({ kind: 'unlinked', moved });
      }}
    />
  );
  return (
    <>
      {said !== null && (
        <Callout
          tone="success"
          title={text(said.kind === 'unlinked' ? 'unlinkedTitle' : 'resumedTitle')}
        >
          {said.kind === 'unlinked'
            ? text('unlinkedText', { count: said.moved })
            : text('resumedText')}
        </Callout>
      )}
      {state.state === 'not_included' ? (
        <NotIncluded>
          {state.allowed.includes('unlink') && (
            <Button
              variant="secondary"
              startIcon="x-circle"
              disabled={locked}
              onClick={ask('unlink')}
            >
              {text('unlinkOpen')}
            </Button>
          )}
        </NotIncluded>
      ) : state.state === 'not_linked' ? (
        <NewNumber locked={locked} onStart={toRisk(false)} />
      ) : (
        <>
          <StateCard
            state={state}
            justLinked={justLinked}
            locked={locked}
            onLink={toRisk(false)}
            onResume={ask('resume')}
            onTry={ask('try')}
            onOther={ask('other')}
            onUnlink={ask('unlink')}
          >
            {tried !== null && (
              <Tried key={tried.trial.id} tenantId={tenantId} sent={tried.trial} at={tried.at} />
            )}
          </StateCard>
          <OptInsCard state={state} poster={!support} />
        </>
      )}
      {unlink}
      {asked === 'other' && <OtherNumberDialog state={state} onClose={close} onGo={toRisk(true)} />}
      {asked === 'resume' && (
        <ResumeDialog
          state={state}
          onClose={close}
          onStale={reread}
          onDone={(next) => {
            close();
            put(next);
            setSaid({ kind: 'resumed' });
          }}
        />
      )}
      {asked === 'try' && (
        <TrialDialog
          tenantId={tenantId}
          onClose={close}
          onStale={reread}
          onSent={(trial) => {
            close();
            setTried({ trial, at: Date.now() });
            reread();
          }}
        />
      )}
    </>
  );
}

/** The trial that left: whether it arrived is still asked for a while. */
function Tried({ tenantId, sent, at }: { tenantId: string; sent: WhatsAppTest; at: number }) {
  const text = useMessagingText();
  const trial = useTrialState(tenantId, sent) ?? sent;
  if (trial.state === 'failed') {
    return (
      <Callout tone="danger" title={text('tryFailedTitle')}>
        {text('tryFailedLater')}
      </Callout>
    );
  }
  return (
    <>
      <Callout
        tone="success"
        icon="check-circle"
        title={text(trial.state === 'delivered' ? 'tryDelivered' : 'trySent', {
          phone: isolated(trial.phoneMasked),
        })}
      >
        {text('tryAsSeen')}
      </Callout>
      <MessageBubble text={trial.text} time={clockTime(at)} />
    </>
  );
}
