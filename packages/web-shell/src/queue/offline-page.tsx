// «العمل دون اتصال» (slice A-05-13; drawing `A05Sync` `offline` and `pending`; I12, I15; contract
// row "What works offline, pending, storage"): what this device can do offline and what needs the
// network (criterion 22), the changes waiting to be sent in the order made (time, the change in
// words, the number it acts on; no patient name), and the storage line: persistent or not, with
// the last snapshot's time. Reads the device's store only. A-05-16: «طباعة قائمة اليوم», the
// changes the server refused with «إعادة المحاولة» and «حذفها من الجهاز» behind a confirmation
// (OD-183), and «بعد المزامنة» (`after-sync.tsx`).

import type { QueueKey } from '@shifa/i18n';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  EmptyState,
} from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useSignedIn } from '../account/data.ts';
import { useWorkingBranch } from '../appointments/branch.ts';
import { wallClock } from '../appointments/time.ts';
import { BillingNeeds, BillingWorks, pendingBilling } from '../billing/offline/pending.tsx';
import { useBillingText } from '../billing/text.ts';
import { BILLING_COMMANDS } from '../offline/after-sync-billing.ts';
import { OfflineBanner } from '../offline/banner.tsx';
import { PrintDayButton } from '../offline/day-print.tsx';
import { useOffline } from '../offline/use-offline.tsx';
import { AfterSync, useReviewRows } from './after-sync.tsx';
import { Loading } from './board-parts.tsx';
import { Desk } from './desk.tsx';
import { COMMAND_WORD } from './sync-words.ts';
import { useQueueText } from './text.ts';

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
  const billingText = useBillingText();
  const navigate = useNavigate();
  const offline = useOffline();
  const review = useReviewRows();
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
      <div className="flex justify-end">
        <PrintDayButton size="md" />
      </div>
      {offline.refusedCode !== null && offline.outbox.length > 0 && <Refused />}
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="works" className="flex flex-col gap-2">
          <h2 id="works" className="m-0 text-heading-sm">
            {text('worksTitle')}
          </h2>
          <ul className="m-0 flex list-disc flex-col gap-1 ps-5 text-body">
            {WORKS.map((k) => (
              <li key={k}>{text(k)}</li>
            ))}
            {offline.billing !== null && <BillingWorks />}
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
            {offline.billing !== null && <BillingNeeds />}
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
                {(BILLING_COMMANDS.has(e.command.type)
                  ? [wallClock(e.command.deviceTime, zone), pendingBilling(billingText, e)]
                  : [
                      wallClock(e.command.deviceTime, zone),
                      text(COMMAND_WORD[e.command.type]),
                      ...(e.view.number ? [text('pendingNumber', { number: e.view.number })] : []),
                    ]
                ).join(' · ')}
              </li>
            ))}
          </ol>
        )}
      </section>
      {review && <AfterSync rows={review.rows} billing={review.billing} />}
      <section aria-labelledby="storage" className="flex flex-col gap-2">
        <h2 id="storage" className="m-0 text-heading-sm">
          {text('storageTitle')}
        </h2>
        {storedAt === null ? (
          <p className="m-0 text-data text-text-muted">{text('storageNone')}</p>
        ) : (
          <Callout
            tone={offline.persisted === true ? 'info' : 'warning'}
            data-testid="storage-line"
          >
            {text(offline.persisted === true ? 'storagePersisted' : 'storageNotPersisted', {
              time: wallClock(storedAt, zone),
            })}
          </Callout>
        )}
      </section>
      <div>{back}</div>
    </div>
  );
}

/** The changes the server refused to take: sent once more, or deleted once confirmed (OD-183). */
function Refused() {
  const text = useQueueText();
  const offline = useOffline();
  const [asking, setAsking] = useState(false);
  const count = offline.outbox.length;
  return (
    <Callout tone="warning" title={text('refusedTitle')} data-testid="refused">
      <div className="flex flex-col gap-2">
        <span>{text('refusedBody', { count })}</span>
        <span className="text-caption">{text('refusedCode', { code: offline.refusedCode })}</span>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" onClick={offline.retry}>
            {text('refusedRetry')}
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setAsking(true);
            }}
          >
            {text('refusedDelete')}
          </Button>
        </div>
      </div>
      {asking && (
        <AlertDialog open onOpenChange={setAsking}>
          <AlertDialogContent
            tone="danger"
            title={text('refusedDeleteTitle', { count })}
            description={text('refusedDeleteBody')}
          >
            <AlertDialogCancel>{text('refusedKeep')}</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onAction={async () => {
                await offline.discardRefused();
                setAsking(false);
              }}
            >
              {text('refusedDelete')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </Callout>
  );
}
