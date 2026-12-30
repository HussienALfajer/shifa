// The viewer's stage (slice A-07-14; drawing `A07Gallery`, states `image`, `zoom`, `pdf`, `fileErr`): a
// picture fitted or enlarged, a PDF by the browser's own reader one page at a time. The bytes live in
// this page's memory while they are shown; the link they came by is not kept (criteria 24, 55).
import { Button, EmptyState, IconButton, Skeleton, SkeletonGroup } from '@shifa/ui';
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useClinicalText } from '../text.ts';
import type { Opened } from './data.ts';
import { openOutside } from './outside.ts';
import { pdfPages } from './pdf-pages.ts';
import { useObjectUrl } from './thumb.tsx';

/** Steps of «تكبير»; null is «ملاءمة». */
const ZOOMS = [null, 130, 160, 200, 300, 400] as const;
type Zoom = (typeof ZOOMS)[number];

export type Loaded = { kind: 'loading' } | Opened;

/** Opens the file once per `id`, and again only when asked. */
export function useOpened(id: string, open: (signal: AbortSignal) => Promise<Opened>) {
  const [state, setState] = useState<{ id: string; loaded: Loaded }>({
    id,
    loaded: { kind: 'loading' },
  });
  const [turn, setTurn] = useState(0);
  const latest = useRef(open);
  latest.current = open;
  useEffect(() => {
    const stop = new AbortController();
    setState({ id, loaded: { kind: 'loading' } });
    void latest.current(stop.signal).then((loaded) => {
      if (!stop.signal.aborted) setState({ id, loaded });
    });
    return () => {
      stop.abort();
    };
    // `turn`: a new link at each press of «إعادة المحاولة».
  }, [id, turn]);
  const again = useCallback(() => {
    setTurn((n) => n + 1);
  }, []);
  return { loaded: state.id === id ? state.loaded : ({ kind: 'loading' } as const), again };
}

function FittedPicture({ url, zoom, name }: { url: string; zoom: Zoom; name: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState({ width: 0, height: 0 });
  const [room, setRoom] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const place = stage.current;
    if (!place || typeof ResizeObserver !== 'function') return;
    const measure = () => {
      setRoom({ width: place.clientWidth, height: place.clientHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(place);
    return () => {
      observer.disconnect();
    };
  }, []);
  const known = natural.width > 0 && room.width > 0;
  const fit = known ? Math.min(room.width / natural.width, room.height / natural.height, 1) : 1;
  // Enlarged it scrolls: the keyboard reaches it, and its arrows move the picture, not the list.
  const scrolls =
    zoom === null
      ? {}
      : {
          tabIndex: 0,
          role: 'region',
          'aria-label': name,
          onKeyDown: (event: KeyboardEvent) => {
            if (event.key.startsWith('Arrow')) event.stopPropagation();
          },
        };
  return (
    <div
      ref={stage}
      className="flex size-full overflow-auto -outline-offset-2 focus-visible:outline-2 focus-visible:outline-border-focus"
      data-testid="viewer-picture"
      {...scrolls}
    >
      <img
        src={url}
        alt={name}
        className={
          zoom === null ? 'm-auto max-h-full max-w-full object-contain' : 'm-auto max-w-none'
        }
        style={
          zoom === null || !known
            ? undefined
            : { width: `${String(Math.round((natural.width * fit * zoom) / 100))}px` }
        }
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          setNatural({ width: naturalWidth, height: naturalHeight });
        }}
      />
    </div>
  );
}

/** Whether this browser draws a PDF inside a page (a phone's often does not). */
const drawsPdf = () => !('pdfViewerEnabled' in navigator) || navigator.pdfViewerEnabled;

function PdfOutside({ url }: { url: string }) {
  const text = useClinicalText();
  return (
    <EmptyState
      icon="file-text"
      title={text('viewerPdfOutside')}
      description={text('viewerPdfOutsideText')}
      actions={<OpenOutside url={url} />}
    />
  );
}

function OpenOutside({ url }: { url: string }) {
  const text = useClinicalText();
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => {
        openOutside(url);
      }}
    >
      {text('viewerPdfOpen')}
    </Button>
  );
}

/**
 * A link inside a patient's PDF would take this whole tab to another site, which could draw our sign-in
 * page: while the reader is open the browser asks before leaving (security review, OD-253).
 */
function useAskBeforeLeaving(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const ask = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', ask);
    return () => {
      window.removeEventListener('beforeunload', ask);
    };
  }, [open]);
}

function useBlobPages(blob: Blob | null, pdf: boolean): number | null {
  const [pages, setPages] = useState<number | null>(null);
  useEffect(() => {
    setPages(null);
    if (blob === null || !pdf) return;
    let left = false;
    void blob.arrayBuffer().then((bytes) => {
      if (!left) setPages(pdfPages(new Uint8Array(bytes)));
    });
    return () => {
      left = true;
    };
  }, [blob, pdf]);
  return pages;
}

export function ViewerStage({
  pdf,
  pages: said,
  name,
  loaded,
  onAgain,
  steps,
}: {
  pdf: boolean;
  /** As the server counted them; null when the file does not say. */
  pages: number | null;
  name: string;
  loaded: Loaded;
  onAgain: () => void;
  /** «2 من 5», previous and next. */
  steps?: ReactNode;
}) {
  const text = useClinicalText();
  const blob = loaded.kind === 'file' ? loaded.blob : null;
  const url = useObjectUrl(blob);
  const counted = useBlobPages(blob, pdf && said === null);
  const pages = said ?? counted;
  const [zoom, setZoom] = useState<Zoom>(null);
  const [page, setPage] = useState(1);
  const stage = useRef<HTMLDivElement>(null);
  const at = ZOOMS.indexOf(zoom);
  const step = (by: number) => {
    setZoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, at + by))] ?? null);
  };
  const inside = !pdf || drawsPdf();
  const shown = url !== undefined && inside;
  useAskBeforeLeaving(pdf && shown);
  const view = `page=${String(page)}&${zoom === null ? 'view=Fit' : `zoom=${String(zoom)}`}`;
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-1 border-b border-border-default px-2 py-1">
        {steps}
        <span className="flex-1" />
        {pdf && shown && pages !== null && pages > 1 && (
          <span className="flex items-center gap-1">
            <IconButton
              icon="caret-back"
              variant="ghost"
              size="sm"
              label={text('viewerPagePrevious')}
              disabled={page <= 1}
              onClick={() => {
                setPage(page - 1);
              }}
            />
            <span className="text-caption tabular-nums text-text-muted" role="status">
              {text('viewerPage', { page: String(page), pages: String(pages) })}
            </span>
            <IconButton
              icon="caret-forward"
              variant="ghost"
              size="sm"
              label={text('viewerPageNext')}
              disabled={page >= pages}
              onClick={() => {
                setPage(page + 1);
              }}
            />
          </span>
        )}
        {shown && (
          <>
            <IconButton
              icon="minus"
              variant="ghost"
              size="sm"
              label={text('viewerZoomOut')}
              disabled={at === 0}
              onClick={() => {
                step(-1);
              }}
            />
            <span className="min-w-(--shifa-width-14) text-center text-caption tabular-nums text-text-muted">
              {zoom === null ? text('viewerFit') : `${String(zoom)}%`}
            </span>
            <IconButton
              icon="plus"
              variant="ghost"
              size="sm"
              label={text('viewerZoomIn')}
              disabled={at === ZOOMS.length - 1}
              onClick={() => {
                step(1);
              }}
            />
            {document.fullscreenEnabled && (
              <Button
                variant="ghost"
                size="sm"
                // On a phone the viewer fills the screen already.
                className="max-md:hidden"
                onClick={() => {
                  if (document.fullscreenElement) void document.exitFullscreen();
                  else void stage.current?.requestFullscreen().catch(() => undefined);
                }}
              >
                {text('viewerFull')}
              </Button>
            )}
          </>
        )}
      </div>
      <div
        ref={stage}
        className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-bg-app"
      >
        {loaded.kind === 'loading' && (
          <SkeletonGroup label={text('viewerLoading')} className="h-full w-full p-6">
            <Skeleton className="h-full w-full" />
          </SkeletonGroup>
        )}
        {loaded.kind === 'failed' && (
          <EmptyState
            icon="warning"
            title={text('viewerFailed')}
            description={text('viewerFailedText')}
            actions={
              <Button variant="primary" onClick={onAgain}>
                {text('retry')}
              </Button>
            }
          />
        )}
        {loaded.kind === 'gone' && (
          <EmptyState
            icon="eye-slash"
            title={text('viewerFailed')}
            description={text('viewerGone')}
          />
        )}
        {url !== undefined && !inside && <PdfOutside url={url} />}
        {shown &&
          (pdf ? (
            // Another page or zoom is another address of the same bytes: the reader starts there.
            <iframe
              key={view}
              title={name}
              src={`${url}#toolbar=0&navpanes=0&${view}`}
              className="size-full border-0"
            />
          ) : (
            <FittedPicture url={url} zoom={zoom} name={name} />
          ))}
      </div>
    </div>
  );
}

/** «2 من 5» with its two buttons (improvement 19). */
export function ViewerSteps({
  index,
  count,
  onStep,
}: {
  index: number;
  count: number;
  onStep: (by: number) => void;
}) {
  const text = useClinicalText();
  if (count < 2) return null;
  return (
    <span className="flex items-center gap-1">
      <IconButton
        icon="caret-back"
        variant="ghost"
        size="sm"
        label={text('viewerPrevious')}
        disabled={index <= 0}
        onClick={() => {
          onStep(-1);
        }}
      />
      <span className="text-caption tabular-nums text-text-muted" role="status">
        {text('viewerPlace', { current: String(index + 1), total: String(count) })}
      </span>
      <IconButton
        icon="caret-forward"
        variant="ghost"
        size="sm"
        label={text('viewerNext')}
        disabled={index >= count - 1}
        onClick={() => {
          onStep(1);
        }}
      />
    </span>
  );
}
