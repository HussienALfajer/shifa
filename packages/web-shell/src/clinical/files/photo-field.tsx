// «صورة الإيصال (اختياري)» (slice A-07-14; drawing `A07Extras`, states `expEmpty` to `expFail`): the two
// tiles, then the photo's row while it is made ready and sent.
import { UploadRow } from '@shifa/ui';
import { useId } from 'react';
import { useClinicalText } from '../text.ts';
import { MAX_BYTES, megabytes, sizeText } from './formats.ts';
import { PickTiles } from './pick-tiles.tsx';
import { percentOf } from './queue-view.ts';
import { ChosenRow, failureWords } from './rows.tsx';
import type { Photo } from './use-photo.ts';

export function PhotoField({
  label,
  photo,
  disabled = false,
}: {
  label: string;
  photo: Photo;
  disabled?: boolean;
}) {
  const text = useClinicalText();
  const labelId = useId();
  const { chosen, sending } = photo;
  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-2">
      <span id={labelId} className="text-data font-semibold">
        {label}
      </span>
      {chosen === null ? (
        <PickTiles
          several={false}
          disabled={disabled}
          text={text('attachPickPhoto', { max: String(MAX_BYTES / 1024 / 1024) })}
          onPick={photo.pick}
        />
      ) : chosen.state !== 'ready' || sending.kind === 'idle' ? (
        <ChosenRow chosen={chosen} onRemove={photo.remove} onRotate={() => undefined} />
      ) : (
        <UploadRow
          fileName={chosen.name}
          pages={chosen.pages ?? undefined}
          thumbnail={chosen.thumbnail}
          size={
            sending.kind === 'sending'
              ? `${megabytes(sending.offset)} / ${sizeText(chosen.blob.size)}`
              : (chosen.resized ?? chosen.size)
          }
          progress={sending.kind === 'sent' ? 100 : percentOf(sending.offset, chosen.blob.size)}
          state={
            sending.kind === 'sent'
              ? 'done'
              : sending.kind === 'sending'
                ? 'uploading'
                : sending.kind
          }
          message={
            sending.kind === 'failed'
              ? sending.code === 'server'
                ? text('uploadServerPhoto')
                : failureWords(text, sending.code)
              : undefined
          }
          onRetry={
            sending.kind === 'paused' || (sending.kind === 'failed' && sending.code === 'server')
              ? photo.retry
              : undefined
          }
          onRemove={disabled ? undefined : photo.remove}
        />
      )}
    </div>
  );
}
