// One attachment in the gallery (slice A-07-14; drawing `A07Gallery`): its small picture is asked for
// when the card comes near the screen, and lives in the page's memory only.
import { AttachmentThumb } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { teethWords, useDentalText } from '../teeth/text.ts';
import { FILE_WORD, useClinicalText } from '../text.ts';
import { type Attachment, useThumbnail } from './data.ts';
import { HIDE_WORD } from './hide-dialog.tsx';

/** An address in this page's memory for the blob, given back when it goes. */
export function useObjectUrl(blob: Blob | null | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return;
    const made = URL.createObjectURL(blob);
    setUrl(made);
    return () => {
      URL.revokeObjectURL(made);
      setUrl(undefined);
    };
  }, [blob]);
  return url;
}

function useNear() {
  const place = useRef<HTMLLIElement>(null);
  const [near, setNear] = useState(typeof IntersectionObserver !== 'function');
  useEffect(() => {
    const card = place.current;
    if (near || card === null) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setNear(true);
      },
      { rootMargin: '200px' },
    );
    observer.observe(card);
    return () => {
      observer.disconnect();
    };
  }, [near]);
  return { place, near };
}

export function GalleryThumb({
  tenantId,
  file,
  reads,
  online,
  selected,
  onOpen,
}: {
  tenantId: string;
  file: Attachment;
  /** The member reads the record; without it a file shows its name alone. */
  reads: boolean;
  online: boolean;
  selected: boolean;
  onOpen: () => void;
}) {
  const text = useClinicalText();
  const dental = useDentalText();
  const { place, near } = useNear();
  const pdf = file.mime === 'application/pdf';
  const small = useThumbnail(tenantId, file.id, near && reads && online && !pdf);
  const src = useObjectUrl(online ? small.data : null);
  return (
    <li ref={place} className="flex min-w-0">
      <AttachmentThumb
        kind={pdf ? 'pdf' : 'image'}
        src={src}
        type={text(FILE_WORD[file.type])}
        title={
          file.hidden !== null
            ? `«${text(HIDE_WORD[file.hidden.reason])}»`
            : reads
              ? file.teeth.length > 0
                ? teethWords(dental, file.teeth)
                : undefined
              : (file.fileName ?? undefined)
        }
        date={fullDate(file.paperDate)}
        by={file.uploadedBy.name}
        pages={file.pages ?? undefined}
        addedAfterSigning={file.afterSigning}
        hidden={file.hidden !== null}
        selected={selected}
        onOpen={onOpen}
      />
    </li>
  );
}
