// The warning before a sign-out the member chose while what they wrote or attached has not reached
// the server (slice A-07-16; spec A-07 criterion 58; drawing `A07Extras`; gap 27, improvement 23):
// send it and leave by itself, stay, leave it here closed with the member's own key (without a
// connection, or when it could not all be sent), or delete it after a second question that names it.
// The queue's own changes have their own warning (`../../sign-out-guard.tsx`), asked after this one.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Icon,
} from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { clearUploads, type QueueOwner } from '../files/queue-store.ts';
import type { UploadQueue } from '../files/upload-queue.ts';
import { useUploads } from '../files/uploads.tsx';
import { useDentalText } from '../teeth/text.ts';
import { useClinicalText } from '../text.ts';
import type { ClinicalDevice } from './device.ts';
import { countOf, type Left, linesOf, lostOf, sentShare } from './left.ts';
import { useDevice } from './provider.tsx';
import { KEEP_DAYS } from './store.ts';

/** A sending without an answer or a step forward for this long is given up. */
const STALLED_MS = 30_000;
const LOOK_MS = 200;

export type ClinicalAnswer =
  /** All of it is on the server, or stays here for the member's next session. */
  | 'leave'
  /** They want it deleted: `deleteLeft`, once nothing else keeps them here. */
  | 'delete'
  | 'stay';

/** Deletes all that waits here, typed or attached. */
export async function deleteLeft(device: ClinicalDevice | null, owner: QueueOwner): Promise<void> {
  await device?.clear();
  await clearUploads(owner);
}

/** What of this member's has not reached the server from this device. */
export function leftOf(device: ClinicalDevice | null, uploads: UploadQueue | null): Left {
  return {
    notes: device?.notes() ?? [],
    writes: device?.writes() ?? [],
    files: uploads?.view().files.filter((f) => f.state !== 'done') ?? [],
  };
}

/** Everything still to go stays closed on this device when the page is left. */
export async function keepable(
  device: ClinicalDevice | null,
  uploads: UploadQueue | null,
  ms: number,
): Promise<boolean> {
  const notes = (await device?.settle(ms)) ?? true;
  const { files } = leftOf(null, uploads);
  return notes && (files.length === 0 || uploads?.view().durable === true);
}

/** Waits for the files to join their charts; false when one stopped, or nothing moves. */
async function sendFiles(uploads: UploadQueue, signal: AbortSignal): Promise<boolean> {
  for (const { file } of uploads.view().files)
    if (file.failed !== null) await uploads.retry(file.id);
  uploads.wake();
  let seen = '';
  let moved = Date.now();
  for (;;) {
    const { files } = leftOf(null, uploads);
    if (files.length === 0) return true;
    if (files.every((f) => f.state === 'failed')) return false;
    const now = files.map((f) => `${f.file.id}:${String(f.offset)}`).join(' ');
    if (now !== seen) moved = Date.now();
    seen = now;
    if (signal.aborted || !navigator.onLine || Date.now() - moved > STALLED_MS) return false;
    await new Promise((resolve) => setTimeout(resolve, LOOK_MS));
  }
}

export function ClinicalSignOut({
  keeps,
  onAnswer,
}: {
  /** What is left would stay on this device (`keepable`). */
  keeps: boolean;
  onAnswer: (answer: ClinicalAnswer) => void;
}) {
  const text = useClinicalText();
  const dental = useDentalText();
  const online = useOnline();
  const { device } = useDevice();
  const { queue } = useUploads();
  const [deleting, setDeleting] = useState(false);
  /** How many waited when the sending began; null while nothing is being sent. */
  const [sending, setSending] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const stop = useRef(new AbortController());
  useEffect(() => {
    const live = new AbortController();
    stop.current = live;
    return () => {
      live.abort();
    };
  }, []);
  const left = leftOf(device, queue);
  const lines = linesOf(text, dental, left);

  const send = async () => {
    const { signal } = stop.current;
    setFailed(false);
    setSending(countOf(left));
    const all = await Promise.all([
      device?.sendAll(STALLED_MS) ?? true,
      queue ? sendFiles(queue, signal) : true,
    ]).catch(() => [false]);
    // They stayed, or the session ended, meanwhile: it goes on by itself.
    if (signal.aborted) return;
    setSending(null);
    if (all.every(Boolean)) onAnswer('leave');
    else setFailed(true);
  };

  const share = sending === null ? 0 : sentShare(sending, left);
  return (
    <>
      <AlertDialog
        open={!deleting}
        onOpenChange={(open) => {
          if (!open) onAnswer('stay');
        }}
      >
        <AlertDialogContent
          title={text(online ? 'signOutTitle' : 'signOutOfflineTitle')}
          description={text(online || !keeps ? 'signOutText' : 'signOutOfflineText')}
        >
          <div className="flex basis-full flex-col gap-3" data-testid="sign-out-left">
            <dl className="m-0 flex flex-col">
              {lines.map((line) => (
                <div
                  key={line.key}
                  className="flex flex-wrap justify-between gap-x-3 border-t border-border-default py-2 first:border-t-0"
                >
                  <dt className="text-data text-text-muted">{line.what}</dt>
                  <dd className="m-0 flex min-w-0 flex-col items-end text-end">
                    <strong className="text-data leading-body">{line.whose}</strong>
                    <bdi className="text-caption leading-body text-text-muted tabular-nums">
                      {line.detail}
                    </bdi>
                  </dd>
                </div>
              ))}
            </dl>
            {sending !== null && (
              <div className="flex flex-col gap-1">
                <div
                  role="progressbar"
                  aria-label={text('signOutSendingLabel')}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={share}
                  className="h-(--shifa-space-2) overflow-hidden rounded-pill bg-bg-surface-raised"
                >
                  <span
                    className="block h-full rounded-pill bg-brand-primary"
                    style={{ width: `${String(share)}%` }}
                  />
                </div>
                <span role="status" className="text-caption leading-body text-text-muted">
                  {text('signOutSending')}
                </span>
              </div>
            )}
            {failed && (
              <p
                role="alert"
                className="m-0 flex items-start gap-1 text-data leading-body text-status-danger-fg"
              >
                <Icon name="warning" />
                <span>{text('signOutLeft')}</span>
              </p>
            )}
            {keeps && (
              <p className="m-0 text-caption leading-body text-text-muted">
                {text('signOutNote', { days: String(KEEP_DAYS) })}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            startIcon="trash"
            className="me-auto"
            disabled={sending !== null}
            onClick={() => {
              setDeleting(true);
            }}
          >
            {text('signOutDelete')}
          </Button>
          <AlertDialogCancel>{text('signOutStay')}</AlertDialogCancel>
          {keeps && (!online || failed) && (
            <Button
              variant="secondary"
              startIcon="sign-out"
              disabled={sending !== null}
              onClick={() => {
                onAnswer('leave');
              }}
            >
              {text('signOutKeep')}
            </Button>
          )}
          <Button
            variant="primary"
            disabled={!online}
            loading={sending !== null}
            onClick={() => void send()}
          >
            {text('signOutSend')}
          </Button>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent
          title={text('signOutDeleteTitle')}
          description={text('signOutDeleteText', { lost: lostOf(text, left) })}
        >
          <AlertDialogCancel>{text('back')}</AlertDialogCancel>
          <AlertDialogAction
            onAction={() => {
              onAnswer('delete');
            }}
          >
            {text('signOutDeleteConfirm')}
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
