// The warning before a sign-out the person chose (slice A-05-16; spec A-05 criterion 23; contract
// row "Sign-out with pending changes"; drawing A05Sync): when the person's stores of this clinic
// on this browser still hold unsent changes, «خروج» asks first: «إرسال ثم الخروج» (online: each
// store's outbox is sent with the clinic's kept device; signs out only when nothing is left),
// «البقاء», or «الخروج وحذفها» (this clinic's stores are deleted whatever they hold; another
// clinic's, which this session cannot send, are kept as at any sign-out). A sign-out the person
// did not choose (the idle or 12-hour limit, a 401) never asks and keeps the stores, trimmed to
// their outbox (A-05-13); one that happens while the warning is open closes it as «البقاء».
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import type { QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { keptDevice } from './offline/device.ts';
import type { Api } from './offline/pull.ts';
import { useShell } from './providers.tsx';
import { useQueueText } from './queue/text.ts';
import { type SessionState, sessionQueryKey, useSession } from './session.ts';

/** What the person answered: sign out keeping pending changes, delete them, or stay. */
export type SignOutChoice = 'proceed' | 'discard' | 'stay';

/** Whose changes: the person and the clinic of the session that asked. */
interface Owner {
  userId: string;
  tenantId: string;
}

type Asker = (pending: number, owner: Owner) => Promise<SignOutChoice>;

// The mounted warning (one per app, at the root); none mounted: nothing asks.
let asker: Asker | null = null;

function ownerOf(queryClient: QueryClient): Owner | null {
  const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
  if (known?.kind !== 'signed-in' || !known.session.tenantId) return null;
  return { userId: known.session.userId, tenantId: known.session.tenantId };
}

/** Before a chosen sign-out: `proceed` when nothing is pending, else the person's answer. */
export async function guardSignOut(queryClient: QueryClient): Promise<SignOutChoice> {
  const owner = ownerOf(queryClient);
  if (owner === null || asker === null) return 'proceed';
  const { pendingOf } = await import('./offline/lifetime.ts');
  const pending = await pendingOf(owner.userId, owner.tenantId);
  return pending > 0 ? asker(pending, owner) : 'proceed';
}

interface Asking {
  pending: number;
  owner: Owner;
  answer: (choice: SignOutChoice) => void;
}

/** Sends the outbox of each of the person's stores of this clinic; how many changes are left. */
async function sendAll(api: Api, { userId, tenantId }: Owner): Promise<number> {
  const { storesOf, pendingOf } = await import('./offline/lifetime.ts');
  const { upload } = await import('./offline/outbox.ts');
  const { openStore, storeName } = await import('./offline/store.ts');
  const device = keptDevice({ tenantId, userId });
  if (device) {
    for (const key of await storesOf(userId, tenantId)) {
      const db = await openStore(key);
      try {
        await upload(api, db, {
          deviceId: device.deviceId,
          lockName: `shifa-outbox:${storeName(key)}`,
        });
      } finally {
        db.close();
      }
    }
  }
  return pendingOf(userId, tenantId);
}

/** The dialog; mounted once at the router's root (IdleBoundary). */
export function SignOutWarning() {
  const text = useQueueText();
  const { shell } = useShell();
  const session = useSession(shell);
  const [asking, setAsking] = useState<Asking | null>(null);

  useEffect(() => {
    const ask: Asker = (pending, owner) =>
      new Promise((resolve) => {
        setAsking({ pending, owner, answer: resolve });
      });
    asker = ask;
    return () => {
      if (asker === ask) asker = null;
    };
  }, []);

  // The session ended meanwhile (the 12-hour limit, another tab, a 401): nothing left to choose.
  const signedIn = session?.kind === 'signed-in' ? session.session : null;
  const ended = asking !== null && signedIn?.userId !== asking.owner.userId;
  useEffect(() => {
    if (!ended) return;
    asking.answer('stay');
    setAsking(null);
  }, [ended, asking]);

  const online = navigator.onLine;
  return (
    <AlertDialog
      open={asking !== null && !ended}
      onOpenChange={(open) => {
        if (open || !asking) return;
        asking.answer('stay');
        setAsking(null);
      }}
    >
      {asking && !ended && (
        <AlertDialogContent
          tone="danger"
          title={text('signOutPendingTitle', { count: asking.pending })}
          description={text('signOutPendingBody')}
        >
          <AlertDialogCancel>{text('signOutStay')}</AlertDialogCancel>
          {online && (
            <AlertDialogAction
              variant="primary"
              errorText={text('signOutSendFailed')}
              onAction={async () => {
                const left = await sendAll(shell.api, asking.owner);
                if (left > 0) throw new Error('pending');
                asking.answer('proceed');
              }}
            >
              {text('signOutSend')}
            </AlertDialogAction>
          )}
          <AlertDialogAction
            variant="danger"
            onAction={() => {
              asking.answer('discard');
            }}
          >
            {text('signOutDiscard')}
          </AlertDialogAction>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}
