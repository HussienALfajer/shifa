// The warning before a sign-out the person chose (slice A-05-16; spec A-05 criterion 23; contract
// row "Sign-out with pending changes"; drawing A05Sync): when the person's stores on this browser
// still hold unsent changes, «خروج» asks first: «إرسال ثم الخروج» (online: each store's outbox is
// sent with its kept device; signs out only when nothing is left), «البقاء», or «الخروج وحذفها»
// (the stores are deleted whatever they hold). A sign-out the person did not choose (the idle or
// 12-hour limit, a 401) never asks and keeps the stores, trimmed to their outbox (A-05-13).

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import type { QueryClient } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { keptDevice } from './offline/device.ts';
import type { Api } from './offline/pull.ts';
import { useShell } from './providers.tsx';
import { useQueueText } from './queue/text.ts';
import { type SessionState, sessionQueryKey } from './session.ts';

/** What the person answered: sign out keeping pending changes, delete them, or stay. */
export type SignOutChoice = 'proceed' | 'discard' | 'stay';

type Asker = (pending: number) => Promise<SignOutChoice>;

// The mounted warning (one per app, at the root); none mounted: nothing asks.
let asker: Asker | null = null;

const userOf = (queryClient: QueryClient): string | null => {
  const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
  return known?.kind === 'signed-in' ? known.session.userId : null;
};

/** Before a chosen sign-out: `proceed` when nothing is pending, else the person's answer. */
export async function guardSignOut(queryClient: QueryClient): Promise<SignOutChoice> {
  const userId = userOf(queryClient);
  if (userId === null || asker === null) return 'proceed';
  const { pendingOf } = await import('./offline/lifetime.ts');
  const pending = await pendingOf(userId);
  return pending > 0 ? asker(pending) : 'proceed';
}

interface Asking {
  pending: number;
  answer: (choice: SignOutChoice) => void;
}

/** Sends every store's outbox of the person; how many changes are still pending after it. */
async function sendAll(api: Api, userId: string): Promise<number> {
  const { storesOf, pendingOf } = await import('./offline/lifetime.ts');
  const { upload } = await import('./offline/outbox.ts');
  const { openStore, storeName } = await import('./offline/store.ts');
  for (const key of await storesOf(userId)) {
    const device = keptDevice({ tenantId: key.tenantId, userId });
    if (!device) continue;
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
  return pendingOf(userId);
}

/** The dialog; mounted once at the router's root (IdleBoundary). */
export function SignOutWarning() {
  const text = useQueueText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState<Asking | null>(null);

  useEffect(() => {
    const ask: Asker = (pending) =>
      new Promise((resolve) => {
        setAsking({ pending, answer: resolve });
      });
    asker = ask;
    return () => {
      if (asker === ask) asker = null;
    };
  }, []);

  const close = (choice: SignOutChoice) => {
    asking?.answer(choice);
    setAsking(null);
  };
  const online = navigator.onLine;

  return (
    <AlertDialog
      open={asking !== null}
      onOpenChange={(open) => {
        if (!open && asking) close('stay');
      }}
    >
      {asking && (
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
                const userId = userOf(queryClient);
                const left = userId === null ? 0 : await sendAll(shell.api, userId);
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
