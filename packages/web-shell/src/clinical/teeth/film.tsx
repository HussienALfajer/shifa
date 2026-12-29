// A photo of a tooth, small, that opens large (slice B-01-07; spec B-01b criterion 4). It lives in the
// page's memory only; opening it is the viewer's, one audited link each time.
import { Button, Icon } from '@shifa/ui';
import { useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { type Attachment, useThumbnail } from '../files/data.ts';
import { useObjectUrl } from '../files/thumb.tsx';
import { FileViewer } from '../files/viewer.tsx';
import { FILE_WORD, useClinicalText } from '../text.ts';
import type { DentalText } from './text.ts';

/** Whose photos they are, and where they are looked at. */
export interface PhotosOf {
  readonly tenantId: string;
  readonly patientId: string;
  /** The patient's. */
  readonly name: string;
  readonly visitId: string | null;
  readonly zone: string;
  readonly online: boolean;
  /** One of them was changed or hidden: what shows them reads again. */
  readonly onChanged: () => void;
}

export function Film({
  of,
  photo,
  text,
  onOpen,
}: {
  of: PhotosOf;
  photo: Attachment;
  text: DentalText;
  onOpen: () => void;
}) {
  const words = useClinicalText();
  const pdf = photo.mime === 'application/pdf';
  const small = useThumbnail(of.tenantId, photo.id, of.online && !pdf);
  const src = useObjectUrl(small.data);
  return (
    <Button
      aria-label={text('photoOpen', {
        what: words(FILE_WORD[photo.type]),
        date: fullDate(photo.paperDate),
      })}
      className="h-(--shifa-width-24) w-(--shifa-width-37-5) shrink-0 overflow-hidden p-0"
      onClick={onOpen}
    >
      {src === undefined ? (
        <Icon name={pdf ? 'file-text' : 'eye'} size="md" />
      ) : (
        <img src={src} alt="" className="size-full object-cover" />
      )}
    </Button>
  );
}

/** The viewer over a list of photos; `open` says which one it is on. */
export function useFilmViewer(of: PhotosOf, photos: readonly Attachment[]) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [written, setWritten] = useState<Attachment | null>(null);
  const known = photos.map((p) =>
    written?.id === p.id && written.version > p.version ? written : p,
  );
  const file = known.find((p) => p.id === openId);
  return {
    open: setOpenId,
    viewer: file && (
      <FileViewer
        tenantId={of.tenantId}
        patientId={of.patientId}
        name={of.name}
        files={known}
        file={file}
        reads
        visitId={of.visitId ?? undefined}
        zone={of.zone}
        onSelect={setOpenId}
        onChanged={(next) => {
          setWritten(next);
          of.onChanged();
        }}
        onStale={of.onChanged}
        onClose={() => {
          setOpenId(null);
        }}
      />
    ),
  };
}
