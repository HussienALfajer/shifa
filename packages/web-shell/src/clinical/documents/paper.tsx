// The paper on the screen (slice A-08-06; `A08Issue`, `A08Documents`; spec A-08 criteria 21, 23): the
// very page that is printed, in a frame of its own, one page at a time inside DocumentPreview. What
// the preview shows is what the printer gets, never a second drawing of it.
import { cn, DocumentPreview, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { laidOut, type PageData, type PageImages, paperHtml } from '../../print/document-page.ts';
import { useDocumentText } from './text.ts';

/** Where each page of the laid out document starts, in its own pixels, and how long it all is. */
interface Layout {
  tops: readonly number[];
  height: number;
}

const layoutOf = (doc: Document): Layout => ({
  tops: [...doc.querySelectorAll<HTMLElement>('.paper')].map((p) => p.offsetTop),
  height: doc.documentElement.scrollHeight,
});

export interface Printable {
  page: PageData;
  images: PageImages | null;
}

interface Frame {
  label: string;
  caption: string;
  loading?: boolean;
  failed?: boolean;
  wide?: boolean;
  /** Drawn again while one types: the last paper stays until the next is laid out. */
  live?: boolean;
  /** As a printer without colours gives it. */
  blackWhite?: boolean;
}

export function PaperPreview({
  paper,
  ...frame
}: Frame & {
  /** Undefined while it is prepared. */
  paper: Printable | undefined;
}) {
  const html = useMemo(() => {
    if (paper === undefined) return undefined;
    try {
      return paperHtml(paper.page, paper.images);
    } catch {
      // A kind this client has no paper for yet.
      return null;
    }
  }, [paper]);
  return <HtmlPreview {...frame} html={html} size={paper?.page.layout.paper} />;
}

/** Any page of `@shifa/print-templates`: a document, a sample, the measuring sheet. */
export function HtmlPreview({
  html,
  size,
  label,
  caption,
  loading = false,
  failed = false,
  wide = false,
  live = false,
  blackWhite = false,
}: Frame & {
  /** Undefined while it is prepared; null when there is no paper to show. */
  html: string | null | undefined;
  size: 'a5' | 'a4' | undefined;
}) {
  const text = useDocumentText();
  const frame = useRef<HTMLIFrameElement>(null);
  const [laid, setLaid] = useState<{ html: string; layout: Layout | null } | null>(null);
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (typeof html !== 'string' || frame.current === null) return;
    const stop = new AbortController();
    laidOut(frame.current, stop.signal).then(
      (doc) => {
        if (!stop.signal.aborted) setLaid({ html, layout: layoutOf(doc) });
      },
      () => {
        if (!stop.signal.aborted) setLaid({ html, layout: null });
      },
    );
    return () => {
      stop.abort();
    };
  }, [html]);
  const own = laid?.html === html ? laid?.layout : undefined;
  // The paper before this one, while this one is laid out behind it.
  const before =
    live && own === undefined && typeof html === 'string' && laid !== null && laid.layout !== null
      ? { html: laid.html, layout: laid.layout }
      : null;
  const layout = own === undefined ? before?.layout : own;
  const pages = Math.max(1, layout?.tops.length ?? 1);
  const shown = Math.min(page, pages);
  const broken = failed || html === null || own === null;
  const placed = {
    height: layout?.height,
    transform: `translateY(${String(-(layout?.tops[shown - 1] ?? 0))}px)`,
  };
  return (
    <DocumentPreview
      label={label}
      caption={caption}
      size={size}
      blackWhite={blackWhite}
      wide={wide}
      loading={!broken && (loading || html === undefined)}
      error={
        failed
          ? true
          : broken
            ? { title: text('paperFailedTitle'), description: text('paperFailedText') }
            : false
      }
      page={shown}
      pages={pages}
      onPageChange={setPage}
    >
      {(before === null ? [html] : [before.html, html]).map(
        (of) =>
          typeof of === 'string' && (
            <iframe
              // One laid out behind the last keeps its frame when it takes its place.
              key={of}
              ref={of === html ? frame : undefined}
              title={text('paperFrame')}
              srcDoc={of}
              tabIndex={-1}
              {...(of === html
                ? { 'data-testid': 'paper', 'data-ready': own !== undefined }
                : { 'aria-hidden': true })}
              className={cn(
                'pointer-events-none absolute start-0 top-0 h-full w-full border-0',
                of === html && before !== null && 'invisible',
              )}
              // Its own length in its own pixels: DocumentPreview shows one page of it.
              style={layout && (of !== html || own !== undefined) ? placed : undefined}
            />
          ),
      )}
      {layout === undefined && (
        // Words without their fonts yet are not a paper to look at.
        <SkeletonGroup label={text('paperFrame')} className="absolute inset-0 bg-bg-surface p-6">
          <SkeletonText lines={8} />
        </SkeletonGroup>
      )}
    </DocumentPreview>
  );
}
