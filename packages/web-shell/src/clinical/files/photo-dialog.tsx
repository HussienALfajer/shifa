// «إضافة صورة» (slice B-01-07; spec B-01b criterion 4; design/screens/dental-chart): an x-ray or a photo
// taken now for this visit, and the teeth it shows. It goes by the one queue every file goes by.

import type { Teeth } from '@shifa/dental-chart';
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  SegmentedControl,
} from '@shifa/ui';
import { useState } from 'react';
import { todayIn } from '../../appointments/time.ts';
import { useDentalText } from '../teeth/text.ts';
import { useClinicalText } from '../text.ts';
import { metaOf } from './attach-dialog.tsx';
import { useChosen } from './chosen.ts';
import { MAX_BYTES, sha256Of } from './formats.ts';
import { PickTiles } from './pick-tiles.tsx';
import { ChosenRow } from './rows.tsx';
import { TeethPicker } from './teeth-picker.tsx';
import { useUploads } from './uploads.tsx';

export type PhotoKind = 'film_photo' | 'photo';

export function PhotoDialog({
  patientId,
  name,
  visitId,
  zone,
  teeth,
  kind: first = 'film_photo',
  tooth = null,
  onClose,
}: {
  patientId: string;
  /** The patient's. */
  name: string;
  visitId: string;
  zone: string;
  teeth: Teeth;
  kind?: PhotoKind;
  /** The one it is taken for, chosen already. */
  tooth?: number | null;
  onClose: () => void;
}) {
  const text = useDentalText();
  const clinical = useClinicalText();
  const { queue } = useUploads();
  const chosen = useChosen(1);
  const [kind, setKind] = useState<PhotoKind>(first);
  const [picked, setPicked] = useState<readonly number[]>(tooth === null ? [] : [tooth]);
  const [busy, setBusy] = useState(false);
  const [noRoom, setNoRoom] = useState(false);
  const [one] = chosen.files;

  const send = async () => {
    if (!queue || one === undefined) return;
    setBusy(true);
    setNoRoom(false);
    try {
      const bytes = await one.blob.arrayBuffer();
      const meta = metaOf(one, await sha256Of(bytes), {
        patientId,
        patientName: name,
        type: kind,
        paperDate: todayIn(zone),
        teeth: [...picked],
        visit: { kind: 'visit', id: visitId },
        visitWords: clinical('attachVisitThis'),
      });
      await queue.add([{ meta, bytes }]);
      onClose();
    } catch {
      // The device is full, or refused its storage: nothing of it was kept.
      setNoRoom(true);
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('photoTitle')}
        description={text('photoText')}
        closeLabel={text('close')}
        className="w-(--shifa-size-command) text-start"
      >
        <SegmentedControl
          aria-label={text('photoKind')}
          items={[
            { value: 'film_photo', label: text('photoKindFilm') },
            { value: 'photo', label: text('photoKindMouth') },
          ]}
          value={kind}
          className="shrink-0 self-start"
          onValueChange={(next) => {
            setKind(next === 'photo' ? 'photo' : 'film_photo');
          }}
        />
        {one === undefined ? (
          <PickTiles
            several={false}
            text={clinical('attachText', { max: String(MAX_BYTES / 1024 / 1024) })}
            onPick={(files) => {
              chosen.add(files);
            }}
          />
        ) : (
          <>
            {one.thumbnail !== undefined && (
              <img
                src={one.thumbnail}
                alt={text(kind === 'photo' ? 'photoKindMouth' : 'photoKindFilm')}
                className="max-h-(--shifa-width-37-5) w-full rounded-control border border-border-default bg-bg-surface-raised object-contain"
              />
            )}
            <ChosenRow
              chosen={one}
              onRemove={() => {
                chosen.remove(one.id);
              }}
              onRotate={() => {
                chosen.rotate(one.id);
              }}
            />
          </>
        )}
        <TeethPicker teeth={teeth} picked={picked} onPick={setPicked} />
        {noRoom && <Callout tone="danger">{clinical('attachNoRoom')}</Callout>}
        <DialogActions className="sticky -bottom-(--shifa-inset-surface) -mt-3 -mb-(--shifa-inset-surface) bg-bg-surface pt-3 pb-(--shifa-inset-surface)">
          <DialogClose>{text('cancel')}</DialogClose>
          <Button
            variant="primary"
            loading={busy}
            disabled={queue === null || one?.state !== 'ready'}
            onClick={() => void send()}
          >
            {text('photoSend')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
