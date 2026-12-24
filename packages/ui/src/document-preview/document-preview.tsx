// DocumentPreview (slice A-08-06), as the owner approved the sheet on 2026-12-23 ("Shifa Screens ·
// Clinic web", page "Proposals", A08SheetComponents): a printed document as it will come out of the
// printer, made smaller to the width it has. The paper itself is the caller's (`children`, the
// template that prints it, in millimetres), so what is seen is what is printed; this is its frame:
// the words over it, the page being looked at, black and white, a skeleton of the paper's own size
// while it is prepared, and a failure that says what still works. The paper is always light, in
// either theme, because paper is white.
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '../button/button.tsx';
import { EmptyState } from '../empty-state/empty-state.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';
import { SkeletonGroup, SkeletonText } from '../skeleton/skeleton.tsx';

export type PaperSize = 'a5' | 'a4';

export interface DocumentPreviewProps {
  /** The name read for the paper («وصفة ريم…» stays out of it: «معاينة الوصفة»). */
  label: string;
  /** Over the paper; «كما ستُطبع» when left out, «أبيض وأسود» with `blackWhite`. */
  caption?: string | undefined;
  /** a5 (default) or a4: the paper's real size, which `children` fill. */
  size?: PaperSize | undefined;
  /** The page being looked at, from 1. */
  page?: number | undefined;
  pages?: number | undefined;
  onPageChange?: ((page: number) => void) | undefined;
  /** As a black printer gives it. */
  blackWhite?: boolean | undefined;
  /** Being prepared: a skeleton that holds the paper's place. */
  loading?: boolean | undefined;
  /** It could not be prepared; words in place of the usual ones. */
  error?: boolean | { title: string; description: string } | undefined;
  /** Up to 560 px instead of 360: the paper is what the page is for, as in the document viewer. */
  wide?: boolean | undefined;
  /** The paper, in millimetres. */
  children?: ReactNode;
  className?: string | undefined;
}

const WORDS: Record<
  Direction,
  {
    caption: string;
    blackWhite: string;
    loading: string;
    error: { title: string; description: string };
    pages: string;
    previous: string;
    next: string;
    page: (page: number, pages: number) => string;
  }
> = {
  rtl: {
    caption: 'كما ستُطبع',
    blackWhite: 'أبيض وأسود',
    loading: 'جارٍ تجهيز المعاينة',
    error: { title: 'تعذّرت المعاينة', description: 'تستطيع الإصدار، والورقة تُجهَّز بعده.' },
    pages: 'صفحات المعاينة',
    previous: 'السابقة',
    next: 'التالية',
    page: (page, pages) => `صفحة ${String(page)} من ${String(pages)}`,
  },
  ltr: {
    caption: 'As it will be printed',
    blackWhite: 'Black and white',
    loading: 'Preparing the preview',
    error: {
      title: 'No preview',
      description: 'You can still issue it; the paper is prepared after that.',
    },
    pages: 'Preview pages',
    previous: 'Previous',
    next: 'Next',
    page: (page, pages) => `Page ${String(page)} of ${String(pages)}`,
  },
};

const PAPER: Record<PaperSize, string> = { a5: 'paper-a5', a4: 'paper-a4' };

/** The paper at its real size, scaled to the width of the frame. */
function Paper({
  label,
  size,
  blackWhite,
  children,
}: {
  label: string;
  size: PaperSize;
  blackWhite: boolean;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement | null>(null);
  const paper = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const box = frame.current;
    const sheet = paper.current;
    if (box === null || sheet === null) return undefined;
    const fit = () => {
      if (sheet.offsetWidth > 0) setScale(box.clientWidth / sheet.offsetWidth);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    watch.observe(sheet);
    return () => {
      watch.disconnect();
    };
  }, []);
  return (
    <div
      ref={frame}
      role="group"
      aria-label={label}
      data-slot="preview-paper"
      className={cn(
        // Ink on white in both themes, as Receipt.
        'relative w-full overflow-hidden bg-scan-bg text-scan-fg shadow-dropdown aspect-paper',
        blackWhite && 'paper-black-white',
      )}
    >
      <div
        ref={paper}
        className={cn('absolute start-0 top-0', PAPER[size])}
        style={{ transform: `scale(${String(scale)})` }}
      >
        {children}
      </div>
    </div>
  );
}

export function DocumentPreview({
  label,
  caption,
  size = 'a5',
  page = 1,
  pages = 1,
  onPageChange,
  blackWhite = false,
  loading = false,
  error = false,
  wide = false,
  children,
  className,
}: DocumentPreviewProps) {
  const words = WORDS[useDirection()];
  const failed = error === false ? null : error === true ? words.error : error;
  return (
    <div
      data-slot="document-preview"
      className={cn(
        'flex w-full flex-col items-center gap-2 rounded-control bg-bg-surface-raised p-4 font-ui text-text-default',
        className,
      )}
    >
      <span className="text-caption leading-heading text-text-muted">
        {caption ?? (blackWhite ? words.blackWhite : words.caption)}
      </span>
      <div
        className={cn('w-full', wide ? 'max-w-(--shifa-width-140)' : 'max-w-(--shifa-width-90)')}
      >
        {failed !== null ? (
          <div role="alert">
            <EmptyState icon="warning" title={failed.title} description={failed.description} />
          </div>
        ) : loading ? (
          <SkeletonGroup label={words.loading} className="block">
            <span className="flex w-full flex-col bg-bg-surface p-6 aspect-paper">
              <SkeletonText lines={8} />
            </span>
          </SkeletonGroup>
        ) : (
          <Paper label={label} size={size} blackWhite={blackWhite}>
            {children}
          </Paper>
        )}
      </div>
      {pages > 1 && failed === null && !loading && (
        <div role="group" aria-label={words.pages} className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={page <= 1}
            onClick={() => {
              onPageChange?.(page - 1);
            }}
          >
            {words.previous}
          </Button>
          <span role="status" className="text-data leading-heading tabular-nums">
            {words.page(page, pages)}
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={page >= pages}
            onClick={() => {
              onPageChange?.(page + 1);
            }}
          >
            {words.next}
          </Button>
        </div>
      )}
    </div>
  );
}
