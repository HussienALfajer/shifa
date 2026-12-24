// «الصوت» at `/settings/voice` (slice A-10-05; drawing `A10Voice`, approved 2026-12-24; spec A-10 criteria
// 25–30, 36–39), a tab beside «الشاشات»: for `queue.setup.manage` where the clinic's plan calls by
// voice; a support session and a page offline read it; anyone else is told whose it is.
import { Button, Callout, Card, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useBranchZone } from '../../queue/setup/setup-data.ts';
import { RealtimeProvider, useQueueSignals, useShellRealtimeToken } from '../../realtime/index.ts';
import { schedulingAccess } from '../../scheduling/data.ts';
import { SchedulingFrame, type SchedulingPlace } from '../../scheduling/frame.tsx';
import { useQueueVoice, voiceKey } from '../data.ts';
import { useVoiceText } from '../text.ts';
import { VoiceForm } from './voice-form.tsx';

const TICK_MS = 30_000;

/** The time, each half minute: the day bar's line moves and a mute runs out by itself. */
function useTime(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

const Room = ({ children }: { children: ReactNode }) => (
  <Card className="p-(--shifa-card-padding)">{children}</Card>
);

export function VoicePage() {
  const text = useVoiceText();
  const session = useSignedIn();
  const fetchToken = useShellRealtimeToken();
  const unsaved = useRef(false);
  if (!session) return null;
  if (!schedulingAccess(session).queueSetup) {
    return (
      <AppFrame current="scheduling" title="" description="">
        <h1 className="m-0 text-heading-md leading-heading font-semibold">{text('title')}</h1>
        <Room>
          <EmptyState
            icon="eye-slash"
            headingLevel={2}
            title={text('deniedTitle')}
            description={text('deniedText')}
          />
        </Room>
      </AppFrame>
    );
  }
  return (
    <SchedulingFrame
      tab="voice"
      unsaved={unsaved}
      own={false}
      title={() => text('title')}
      subtitle={(place) => text('subtitle', { branch: place.branchName })}
    >
      {(place) => (
        <RealtimeProvider
          key={place.branchId}
          fetchToken={fetchToken}
          off={session.branchId === null}
        >
          <VoiceBody place={place} unsaved={unsaved} />
        </RealtimeProvider>
      )}
    </SchedulingFrame>
  );
}

function VoiceBody({ place, unsaved }: { place: SchedulingPlace; unsaved: { current: boolean } }) {
  const text = useVoiceText();
  const online = useOnline();
  const queryClient = useQueryClient();
  const now = useTime();
  const { tenantId, branchId, access } = place;
  const read = useQueueVoice(tenantId, branchId);
  const zone = useBranchZone(tenantId, branchId);
  // A change saved elsewhere, a mute from the board, a screen's sound.
  const reread = () =>
    void queryClient.invalidateQueries({ queryKey: voiceKey(tenantId, branchId) });
  useQueueSignals((signal) => {
    if (signal.kind === 'screens') reread();
  }, reread);

  let body: ReactNode;
  if (read.data?.kind === 'off') return <Navigate to="/settings/screens" replace />;
  if (read.data)
    body = (
      <VoiceForm
        tenantId={tenantId}
        branchId={branchId}
        voice={read.data.voice}
        zone={zone}
        now={now}
        onUnsaved={(held) => {
          unsaved.current = held;
        }}
        readOnly={access.readOnly || !online}
      />
    );
  else if (read.isError)
    body = (
      <Room>
        <EmptyState
          icon="warning"
          headingLevel={2}
          title={text('failedTitle')}
          description={text('failedText')}
          actions={
            <Button variant="primary" onClick={() => void read.refetch()}>
              {text('retry')}
            </Button>
          }
        />
      </Room>
    );
  else
    body = (
      <Room>
        <SkeletonGroup label={text('loading')}>
          <SkeletonText lines={8} />
        </SkeletonGroup>
      </Room>
    );
  return (
    <>
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      {body}
    </>
  );
}
