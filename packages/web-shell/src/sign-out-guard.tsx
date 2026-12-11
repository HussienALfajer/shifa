// The warning before a sign-out the person chose (slice A-05-16; spec A-05 criterion 23; contract
// row "Sign-out with pending changes"; drawing A05Sync): when the person's stores of this clinic
// on this browser still hold unsent changes, «خروج» asks first: «إرسال ثم الخروج» (online: each
// store's outbox is sent with the clinic's kept device; signs out only when nothing is left),
// «البقاء», or «الخروج وحذفها» (this clinic's stores are deleted whatever they hold; another
// clinic's, which this session cannot send, are kept as at any sign-out). A sign-out the person
// did not choose (the idle or 12-hour limit, a 401) never asks and keeps the stores, trimmed to
// their outbox (A-05-13); one that happens while the warning is open closes it as «البقاء».
// OD-185: the warning also counts the rows of «بعد المزامنة» not yet reviewed, and asks when only
// they are left («عرض النتائج»); when «إرسال ثم الخروج» leaves a conflict or a refusal to review,
// the person is not signed out and nothing is deleted: the answer is `review`, and the caller
// opens «بعد المزامنة» (`/queue/offline`). Since OD-185 the warning counts, sends and deletes the
// working branch's store only (the session's branch; the whole clinic when it has none): «بعد
// المزامنة» shows that store alone and the page drops another branch's store, so a send there
// could bring back a conflict nobody sees. Another branch's store with changes is kept at
// sign-out, trimmed, as at any sign-out, for its own branch to send.
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent } from '@shifa/ui';
import type { QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { keptDevice } from './offline/device.ts';
import type { Api } from './offline/pull.ts';
import { useShell } from './providers.tsx';
import { useQueueText } from './queue/text.ts';
import { type SessionState, sessionQueryKey, useSession } from './session.ts';

/**
 * What the person answered: sign out keeping pending changes, delete them, stay, or stay and
 * review the results of the sync (OD-185).
 */
export type SignOutChoice = 'proceed' | 'discard' | 'stay' | 'review';

/**
 * Whose changes: the person, the clinic and the working branch of the session that asked (OD-185:
 * «بعد المزامنة» shows the working branch's store only; another branch's store is kept with its
 * changes at sign-out, as at any sign-out, for its own branch to send).
 */
interface Owner {
  userId: string;
  tenantId: string;
  branchId: string | null;
}

/** What the device still holds for the person: changes not sent, rows not reviewed. */
interface Held {
  pending: number;
  unreviewed: number;
}

type Asker = (held: Held, owner: Owner) => Promise<SignOutChoice>;

// The mounted warning (one per app, at the root); none mounted: nothing asks.
let asker: Asker | null = null;

function ownerOf(queryClient: QueryClient): Owner | null {
  const known = queryClient.getQueryData<SessionState>(sessionQueryKey);
  if (known?.kind !== 'signed-in' || !known.session.tenantId) return null;
  const { userId, tenantId, branchId } = known.session;
  return { userId, tenantId, branchId: branchId ?? null };
}

/**
 * Before a chosen sign-out: `proceed` when nothing is pending and every row of «بعد المزامنة» is
 * reviewed, else the person's answer.
 */
export async function guardSignOut(queryClient: QueryClient): Promise<SignOutChoice> {
  const owner = ownerOf(queryClient);
  if (owner === null || asker === null) return 'proceed';
  const { pendingOf, unreviewedOf } = await import('./offline/lifetime.ts');
  const pending = await pendingOf(owner.userId, owner.tenantId, owner.branchId);
  // Storage refused: no row can be shown or deleted by us; the pending count decides.
  const { rows } = await unreviewedOf(owner.userId, owner.tenantId, owner.branchId).catch(() => ({
    rows: 0,
  }));
  return pending > 0 || rows > 0 ? asker({ pending, unreviewed: rows }, owner) : 'proceed';
}

interface Asking extends Held {
  owner: Owner;
  answer: (choice: SignOutChoice) => void;
}

/**
 * Sends the outbox of each of the person's stores of this clinic: how many changes are left, and
 * how many conflicts and refusals wait in «بعد المزامنة».
 */
async function sendAll(api: Api, { userId, tenantId, branchId }: Owner) {
  const { storesOf, pendingOf, unreviewedOf } = await import('./offline/lifetime.ts');
  const { upload } = await import('./offline/outbox.ts');
  const { openStore, storeName } = await import('./offline/store.ts');
  const device = keptDevice({ tenantId, userId });
  try {
    if (device) {
      for (const key of await storesOf(userId, tenantId, branchId)) {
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
  } finally {
    // Results landed through another connection (some, even when a later chunk failed): the page
    // and the banner read them again.
    const { REVIEWED } = await import('./offline/after-sync.ts');
    window.dispatchEvent(new Event(REVIEWED));
  }
  const left = await pendingOf(userId, tenantId, branchId);
  // Results that cannot be read are treated as something to review: nothing is deleted unseen.
  const { blocking } = await unreviewedOf(userId, tenantId, branchId).catch(() => ({
    blocking: 1,
  }));
  return { left, blocking };
}

/** The dialog; mounted once at the router's root (IdleBoundary). */
export function SignOutWarning() {
  const text = useQueueText();
  const { shell } = useShell();
  const session = useSession(shell);
  const [asking, setAsking] = useState<Asking | null>(null);

  useEffect(() => {
    const ask: Asker = (held, owner) =>
      new Promise((resolve) => {
        setAsking({ ...held, owner, answer: resolve });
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
          title={
            asking.pending > 0
              ? text('signOutPendingTitle', { count: asking.pending })
              : text('signOutUnreviewedTitle', { count: asking.unreviewed })
          }
          description={[
            asking.pending > 0 ? text('signOutPendingBody') : text('signOutUnreviewedBody'),
            asking.pending > 0 && asking.unreviewed > 0
              ? text('signOutUnreviewedCount', { count: asking.unreviewed })
              : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <AlertDialogCancel>{text('signOutStay')}</AlertDialogCancel>
          {asking.pending === 0 && (
            <AlertDialogAction
              variant="primary"
              onAction={() => {
                asking.answer('review');
              }}
            >
              {text('signOutReview')}
            </AlertDialogAction>
          )}
          {online && asking.pending > 0 && (
            <AlertDialogAction
              variant="primary"
              errorText={text('signOutSendFailed')}
              onAction={async () => {
                const { left, blocking } = await sendAll(shell.api, asking.owner);
                if (left > 0) throw new Error('pending');
                // A conflict or a refusal came back: show it before any sign-out (OD-185).
                asking.answer(blocking > 0 ? 'review' : 'proceed');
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
