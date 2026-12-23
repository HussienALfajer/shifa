// A row per file, before and while it is sent (slice A-07-14; drawing `A07Attach`, `A07SheetUpload`):
// what each state says, and what can be done about it.

import type { ClinicalKey } from '@shifa/i18n';
import { UploadRow } from '@shifa/ui';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { type ClinicalText, useClinicalText } from '../text.ts';
import type { Chosen, ChosenState } from './chosen.ts';
import { MAX_BYTES, megabytes, sizeText } from './formats.ts';
import { percentOf, type QueueFileView } from './queue-view.ts';

const MAX_MB = String(MAX_BYTES / 1024 / 1024);

const REJECTED: Partial<Record<ChosenState, ClinicalKey>> = {
  tooLarge: 'attachTooLarge',
  heic: 'attachHeic',
  wrongType: 'attachWrongType',
  damaged: 'attachDamaged',
};

export function ChosenRow({
  chosen,
  onRemove,
  onRotate,
}: {
  chosen: Chosen;
  onRemove: () => void;
  onRotate: () => void;
}) {
  const text = useClinicalText();
  const said = REJECTED[chosen.state];
  return (
    <UploadRow
      fileName={chosen.name}
      size={chosen.size}
      resized={chosen.resized}
      pages={chosen.pages ?? undefined}
      state={
        said === undefined
          ? 'ready'
          : chosen.state === 'tooLarge'
            ? 'rejected_size'
            : 'rejected_type'
      }
      message={
        said !== undefined
          ? text(said, { max: MAX_MB })
          : chosen.state === 'preparing'
            ? text('attachPreparing')
            : undefined
      }
      thumbnail={chosen.thumbnail}
      onRemove={onRemove}
      onRotate={chosen.state === 'ready' ? onRotate : undefined}
    />
  );
}

/** The refusals trying again cannot change. */
const FOR_GOOD = new Set([
  'unsupported_type',
  'file_too_large',
  'unreadable',
  'paper_date_future',
  'patient_merged',
  'patient_archived',
]);

const FAILURE: Readonly<Record<string, ClinicalKey>> = {
  attachments_daily_limit: 'uploadLimit',
  unsupported_type: 'uploadRefusedType',
  file_too_large: 'uploadRefusedType',
  unreadable: 'uploadRefusedType',
  paper_date_future: 'uploadRefusedDate',
  patient_archived: 'uploadArchived',
  patient_merged: 'uploadArchived',
  forbidden: 'uploadNotAllowed',
  not_found: 'uploadNotAllowed',
};

export const failureWords = (text: ClinicalText, code: string) =>
  text(FAILURE[code] ?? 'uploadServer');

export function QueueRow({
  view,
  thumbnail,
  onRetry,
  onRemove,
}: {
  view: QueueFileView;
  thumbnail?: string | undefined;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const text = useClinicalText();
  const online = useOnline();
  const { file, state, offset, resumedFrom } = view;
  const percent = percentOf(offset, file.size);
  const failed = file.failed?.code ?? null;
  // Off the network nothing moves: what has begun is cut, the rest waits on the device.
  const cut = state === 'paused' || (!online && state === 'uploading');
  const waits = state === 'waiting';
  const message =
    failed !== null
      ? failureWords(text, failed)
      : waits
        ? text(online ? 'uploadWaiting' : 'uploadQueued')
        : state === 'uploading' && !cut && resumedFrom !== null
          ? text('uploadResumed', { from: String(percentOf(resumedFrom, file.size)) })
          : undefined;
  const size =
    state === 'uploading' && !cut
      ? `${megabytes(offset)} / ${sizeText(file.size)}`
      : sizeText(file.size);
  return (
    <UploadRow
      fileName={file.fileName}
      size={file.mime === 'application/pdf' && file.pages === null ? `PDF · ${size}` : size}
      pages={file.pages ?? undefined}
      progress={percent}
      state={
        failed !== null
          ? 'failed'
          : cut
            ? 'paused'
            : waits
              ? online
                ? 'uploading'
                : 'queued'
              : state
      }
      message={message}
      thumbnail={thumbnail}
      onRetry={failed !== null && !FOR_GOOD.has(failed) ? onRetry : undefined}
      onRemove={state === 'done' ? undefined : onRemove}
    />
  );
}
