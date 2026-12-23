// AttachmentThumb (slice A-07-10), as the owner approved the sheet on 2026-12-16 ("Shifa Screens ·
// Clinic web", page "Proposals", A07SheetUpload; its place is A07Gallery): one attachment of a chart
// as a card that opens it. The small picture (or a file icon for a PDF, with its pages), its type,
// its date and who added it, and in words what is unusual about it: added after signing, hidden.
// The picture's link comes from the screen, lives minutes and is never kept here; when it no longer
// loads the icon takes its place, and the card still opens.
import { useState } from 'react';
import { Badge } from '../badge/badge.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';
import { Skeleton, SkeletonGroup, SkeletonText } from '../skeleton/skeleton.tsx';

export type AttachmentKind = 'image' | 'pdf';

export interface AttachmentThumbProps {
  kind: AttachmentKind;
  /** The small picture's short-lived link; an icon without one. */
  src?: string | undefined;
  /** What it is («نتيجة مخبر»). */
  type: string;
  /** What the person who added it called it. */
  title?: string | undefined;
  /** As shown («16/12/2026»). */
  date: string;
  /** Who added it. */
  by?: string | undefined;
  /** A PDF's pages. */
  pages?: number | undefined;
  /** Added after its visit was signed. */
  addedAfterSigning?: boolean | undefined;
  /** Hidden from the chart; only the owner still sees it. */
  hidden?: boolean | undefined;
  /** The one open in the viewer. */
  selected?: boolean | undefined;
  loading?: boolean | undefined;
  onOpen?: (() => void) | undefined;
  className?: string | undefined;
}

const WORDS: Record<
  Direction,
  { loading: string; late: string; hidden: string; pages: (count: number) => string }
> = {
  rtl: {
    loading: 'جارٍ تحميل الصورة المصغّرة',
    late: 'أُضيف بعد التوقيع',
    hidden: 'مخفي',
    pages: (count) => `، عدد الصفحات ${String(count)}`,
  },
  ltr: {
    loading: 'Loading the small picture',
    late: 'Added after signing',
    hidden: 'Hidden',
    pages: (count) => `, pages: ${String(count)}`,
  },
};

const CARD = cn(
  'flex w-full min-w-0 flex-col overflow-hidden rounded-control border border-border-default bg-bg-surface p-0',
  'text-start font-ui leading-heading text-text-default',
);

export function AttachmentThumb({
  kind,
  src,
  type,
  title,
  date,
  by,
  pages,
  addedAfterSigning = false,
  hidden = false,
  selected = false,
  loading = false,
  onOpen,
  className,
}: AttachmentThumbProps) {
  const words = WORDS[useDirection()];
  // The link that failed: a new one from the screen is tried again.
  const [broken, setBroken] = useState<string | null>(null);
  if (loading)
    return (
      <SkeletonGroup label={words.loading} className={cn(CARD, 'gap-0', className)}>
        <Skeleton className="aspect-4/3 w-full rounded-none" />
        <span className="p-3">
          <SkeletonText lines={2} />
        </span>
      </SkeletonGroup>
    );
  const picture = src !== undefined && src !== broken ? src : undefined;
  return (
    <button
      type="button"
      {...(selected ? { 'aria-current': 'true' as const } : {})}
      onClick={() => {
        onOpen?.();
      }}
      className={cn(
        CARD,
        'cursor-pointer hover:border-border-strong',
        'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
        hidden && 'border-dashed border-border-strong',
        selected && 'border-2 border-border-focus bg-selection-default hover:border-border-focus',
        className,
      )}
    >
      <span className="relative flex aspect-4/3 w-full items-center justify-center bg-bg-app text-icon-muted">
        {picture === undefined ? (
          <Icon name="file-text" size="md" />
        ) : (
          <img
            src={picture}
            // Named by the words under it.
            alt=""
            referrerPolicy="no-referrer"
            onError={() => {
              setBroken(picture);
            }}
            // Out of the flow: a tall picture does not stretch its frame.
            className={cn('absolute inset-0 size-full object-cover', hidden && 'opacity-50')}
          />
        )}
        {kind === 'pdf' && (
          <span className="absolute inset-s-2 bottom-2">
            <Badge tone="neutral">
              <bdi dir="ltr">
                PDF{pages !== undefined && <span aria-hidden="true">{` · ${String(pages)}`}</span>}
              </bdi>
              {pages !== undefined && <span className="sr-only">{words.pages(pages)}</span>}
            </Badge>
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-col items-start gap-1 p-3">
        <span className="max-w-full text-data font-semibold break-words">{type}</span>
        {title !== undefined && <bdi className="max-w-full text-caption break-words">{title}</bdi>}
        <span className="max-w-full text-caption break-words text-text-muted">
          <bdi dir="ltr">{date}</bdi>
          {by !== undefined && (
            <>
              {' · '}
              <bdi>{by}</bdi>
            </>
          )}
        </span>
        {addedAfterSigning && (
          <Badge tone="outline" icon="clock">
            {words.late}
          </Badge>
        )}
        {hidden && (
          <Badge tone="outline" icon="eye-slash">
            {words.hidden}
          </Badge>
        )}
      </span>
    </button>
  );
}
