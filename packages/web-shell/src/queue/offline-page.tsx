// «العمل دون اتصال» (slice A-05-13; drawing `A05Sync` `offline` and `pending`; I12, I15; contract
// row "What works offline, pending, storage"): what this device can do offline and what needs the
// network (criterion 22), the changes waiting to be sent in the order made (time, the change in
// words, the number it acts on; no patient name), and the storage line: persistent or not, with
// the last snapshot's time. Reads the device's store only. «بعد المزامنة» joins it in A-05-16.

import type { QueueKey } from '@shifa/i18n';
import { Button, Callout, EmptyState } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { AppFrame } from '../account/app-frame.tsx';
import { useSignedIn } from '../account/data.ts';
import { useWorkingBranch } from '../appointments/branch.ts';
import { wallClock } from '../appointments/time.ts';
import { OfflineBanner } from '../offline/banner.tsx';
import type { OfflineCommand } from '../offline/store.ts';
import { useOffline } from '../offline/use-offline.tsx';
import { Loading } from './board-parts.tsx';
import { Desk } from './desk.tsx';
import { useQueueText } from './text.ts';

const COMMAND_WORD = {
  register_patient: 'cmdRegisterPatient',
  add_walk_in: 'cmdAddWalkIn',
  arrive: 'cmdArrive',
  no_show: 'cmdNoShow',
  undo_no_show: 'cmdUndoNoShow',
  next: 'cmdNext',
  recall: 'cmdRecall',
  call: 'cmdCall',
  back_to_waiting: 'cmdBackToWaiting',
  reopen: 'cmdReopen',
  emergency: 'cmdEmergency',
  move: 'cmdMove',
  delay: 'cmdDelay',
  clear_delay: 'cmdClearDelay',
  room: 'cmdRoom',
} as const satisfies Record<OfflineCommand['type'], QueueKey>;

const WORKS: readonly QueueKey[] = [
  'worksRegister',
  'worksWalkIn',
  'worksArrival',
  'worksNext',
  'worksOrder',
  'worksDelay',
  'worksScreen',
];
const NEEDS: readonly QueueKey[] = ['needsBooking', 'needsSettings', 'needsReprint'];

export function QueueOfflinePage() {
  const text = useQueueText();
  const session = useSignedIn();
  const branchId = useWorkingBranch();
  return (
    <AppFrame
      current="queue"
      title={text('syncPageTitle')}
      description={text('syncPageDescription')}
    >
      {session && branchId !== null ? (
        <Desk session={session} branchId={branchId} askAtOnce={false}>
          {() => <OfflineBody />}
        </Desk>
      ) : (
        <Loading />
      )}
    </AppFrame>
  );
}

function OfflineBody() {
  const text = useQueueText();
  const navigate = useNavigate();
  const offline = useOffline();
  const back = (
    <Button
      variant="secondary"
      startIcon="caret-forward"
      onClick={() => {
        void navigate({ to: '/queue' });
      }}
    >
      {text('syncBack')}
    </Button>
  );
  if (!offline.enabled) {
    return (
      <EmptyState
        icon="info"
        title={text('syncPageTitle')}
        description={text('offlineNotOffered')}
        headingLevel={2}
        actions={back}
      />
    );
  }
  const zone = offline.local?.day.timeZone ?? 'UTC';
  const storedAt = offline.storedAt;
  return (
    <div data-testid="queue-offline" className="flex flex-col gap-4">
      <OfflineBanner />
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="works" className="flex flex-col gap-2">
          <h2 id="works" className="m-0 text-heading-sm">
            {text('worksTitle')}
          </h2>
          <ul className="m-0 flex list-disc flex-col gap-1 ps-5 text-body">
            {WORKS.map((k) => (
              <li key={k}>{text(k)}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="needs" className="flex flex-col gap-2">
          <h2 id="needs" className="m-0 text-heading-sm">
            {text('needsTitle')}
          </h2>
          <ul className="m-0 flex list-disc flex-col gap-1 ps-5 text-body text-text-muted">
            {NEEDS.map((k) => (
              <li key={k}>{text(k)}</li>
            ))}
          </ul>
        </section>
      </div>
      <section aria-labelledby="pending" className="flex flex-col gap-2">
        <h2 id="pending" className="m-0 text-heading-sm">
          {text('pendingTitle', { count: offline.outbox.length })}
        </h2>
        {offline.outbox.length === 0 ? (
          <p className="m-0 text-data text-text-muted">{text('pendingNone')}</p>
        ) : (
          <ol data-testid="pending-list" className="m-0 flex flex-col gap-1 ps-5 text-data">
            {offline.outbox.map((e) => (
              <li key={e.seq}>
                {[
                  wallClock(e.command.deviceTime, zone),
                  text(COMMAND_WORD[e.command.type]),
                  ...(e.view.number ? [text('pendingNumber', { number: e.view.number })] : []),
                ].join(' · ')}
              </li>
            ))}
          </ol>
        )}
      </section>
      <section aria-labelledby="storage" className="flex flex-col gap-2">
        <h2 id="storage" className="m-0 text-heading-sm">
          {text('storageTitle')}
        </h2>
        {storedAt === null ? (
          <p className="m-0 text-data text-text-muted">{text('storageNone')}</p>
        ) : (
          <Callout
            tone={offline.persisted === false ? 'warning' : 'info'}
            data-testid="storage-line"
          >
            {text(offline.persisted === false ? 'storageNotPersisted' : 'storagePersisted', {
              time: wallClock(storedAt, zone),
            })}
          </Callout>
        )}
      </section>
      <div>{back}</div>
    </div>
  );
}
