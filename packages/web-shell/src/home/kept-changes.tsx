// What reception wrote on this device without a connection, sent from the home page too (audit of A-13):
// the page says that the changes go when the connection is back, and its figures are the server's, which
// do not know them yet. The desk's own sync runs only while something waits: it asks every minute
// and is no refresh of this page (spec A-13 criterion 4); the idle timer of the tab signs out all the same.
import { Button, PageBanner } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { OfflineBanner } from '../offline/banner.tsx';
import { type DeviceState, keptDevice } from '../offline/device.ts';
import { pendingOf, unreviewedOf } from '../offline/lifetime.ts';
import { useOffline } from '../offline/use-offline.tsx';
import { Desk, isReceptionDesk } from '../queue/desk.tsx';
import { useQueueText } from '../queue/text.ts';
import type { SessionView } from '../session.ts';

type Kept =
  | { kind: 'nothing' }
  | { kind: 'sending' }
  /** Refused by the server, waiting for the device to be registered again, or sent and to be looked at. */
  | { kind: 'refused' | 'unregistered' | 'review'; count: number };

type End = 'sent' | 'refused' | 'unregistered';

/** Says once how it ended. */
function Sending({
  device,
  onEnd,
}: {
  device: DeviceState;
  onEnd: (how: End, left: number) => void;
}) {
  const { status, outbox, storedAt } = useOffline();
  const [since] = useState(() => Date.now());
  const end = useRef(onEnd);
  end.current = onEnd;
  const ended = useRef(false);
  const left = outbox.length;
  // Another tab may have sent them first: a sync of this page has ended, and nothing is left.
  const nothingLeft = left === 0 && storedAt !== null && storedAt >= since;
  const unregistered = device.kept === null && device.asking === null;
  const how: End | null = unregistered
    ? 'unregistered'
    : status === 'refused'
      ? 'refused'
      : status === 'synced' || nothingLeft
        ? 'sent'
        : null;
  useEffect(() => {
    if (how === null || ended.current) return;
    ended.current = true;
    end.current(how, left);
  }, [how, left]);
  // The dialog that asks for the device says it, while it is open.
  return device.kept === null ? null : <OfflineBanner />;
}

const SAID = {
  refused: { tone: 'warning', title: 'refusedTitle', body: 'refusedBody', go: 'offlineDetails' },
  unregistered: {
    tone: 'warning',
    title: 'mismatchTitle',
    body: 'mismatchBody',
    go: 'offlineDetails',
  },
  review: { tone: 'info', title: 'afterTitle', body: 'afterToReview', go: 'afterReview' },
} as const;

export function KeptChanges({ session, onSent }: { session: SessionView; onSent: () => void }) {
  const text = useQueueText();
  const navigate = useNavigate();
  const { userId, permissions } = session;
  const tenantId = session.tenantId ?? '';
  const branchId = session.branchId ?? null;
  const desk =
    branchId !== null && isReceptionDesk(session) && permissions.includes('queue.offline');
  const [kept, setKept] = useState<Kept>({ kind: 'nothing' });
  useEffect(() => {
    if (!desk) return undefined;
    let left = false;
    void pendingOf(userId, tenantId, branchId).then((count) => {
      if (left || count === 0) return;
      const known = keptDevice({ tenantId, userId }) !== null;
      setKept(known ? { kind: 'sending' } : { kind: 'unregistered', count });
    });
    return () => {
      left = true;
    };
  }, [desk, userId, tenantId, branchId]);
  if (!desk || kept.kind === 'nothing') return null;
  if (kept.kind === 'sending')
    return (
      <Desk session={session} branchId={branchId} askAtOnce={false}>
        {(device) => (
          <Sending
            device={device}
            onEnd={(how, count) => {
              if (how !== 'sent') {
                setKept({ kind: how, count });
                return;
              }
              onSent();
              void unreviewedOf(userId, tenantId, branchId)
                .then(({ rows }) => rows)
                .catch(() => 0)
                .then((rows) => {
                  setKept(rows > 0 ? { kind: 'review', count: rows } : { kind: 'nothing' });
                });
            }}
          />
        )}
      </Desk>
    );
  const said = SAID[kept.kind];
  return (
    <PageBanner
      tone={said.tone}
      title={text(said.title)}
      action={
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            void navigate({ to: '/queue/offline' });
          }}
        >
          {text(said.go)}
        </Button>
      }
    >
      {text(said.body, { count: kept.count })}
    </PageBanner>
  );
}
