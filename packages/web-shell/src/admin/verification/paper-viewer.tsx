// A doctor's paper as the platform reads it (slice A-11a-03; `A11VerifyOne`, approved 2026-12-24; spec
// A-11a criteria 2, 48): an image a page, closer and turned, never a file to keep. Each page opened is
// written in the log under the reader's name, so it is asked for once and only when shown. Its bytes
// live in this page's memory and go when another is opened.
import { Button, Spinner } from '@shifa/ui';
import { useEffect, useState } from 'react';
import { Nothing, Panel } from '../../clinical/panel.tsx';
import { useShell } from '../../providers.tsx';
import { usePublicPageText } from '../../public-page/text.ts';
import { PAPER } from '../../verification/papers-card.tsx';
import { useVerificationText } from '../../verification/text.ts';
import type { ReviewPaper } from './data.ts';

const ZOOMS = [1, 1.5, 2.25, 3.5] as const;

type Shown = { kind: 'loading' } | { kind: 'open'; src: string } | { kind: 'failed' | 'gone' };

function usePage(reviewId: string, paperId: string, page: number, round: number): Shown {
  const { shell } = useShell();
  const [shown, setShown] = useState<Shown>({ kind: 'loading' });
  useEffect(() => {
    const run = new AbortController();
    let src: string | null = null;
    setShown({ kind: 'loading' });
    shell.api
      .GET('/platform/verifications/{id}/papers/{paperId}', {
        params: { path: { id: reviewId, paperId }, query: { page } },
        parseAs: 'blob',
        signal: run.signal,
      })
      .then(({ data, response }) => {
        if (run.signal.aborted) return;
        if (!response.ok || !data) {
          setShown({ kind: response.status === 404 ? 'gone' : 'failed' });
          return;
        }
        src = URL.createObjectURL(data);
        setShown({ kind: 'open', src });
      })
      .catch(() => {
        if (!run.signal.aborted) setShown({ kind: 'failed' });
      });
    return () => {
      run.abort();
      if (src !== null) URL.revokeObjectURL(src);
    };
  }, [shell, reviewId, paperId, page, round]);
  return shown;
}

/** The whole page in the box at first; then larger than it, moved by scrolling. */
function Picture({
  src,
  alt,
  zoom,
  turns,
}: {
  src: string;
  alt: string;
  zoom: number;
  turns: number;
}) {
  const [size, setSize] = useState({ width: 1, height: 1 });
  const odd = turns % 2 !== 0;
  const ratio = odd ? size.height / size.width : size.width / size.height;
  return (
    // Left to right, so the middle is reached the same way in both languages.
    <div
      dir="ltr"
      className="relative m-auto shrink-0"
      style={{
        aspectRatio: String(ratio),
        width: `calc(min(100%, var(--shifa-width-100) * ${String(ratio)}) * ${String(zoom)})`,
      }}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        // Read here, never kept: no «save image» on it (criterion 48).
        onContextMenu={(event) => {
          event.preventDefault();
        }}
        className="absolute max-w-none"
        style={{
          top: '50%',
          insetInlineStart: '50%',
          width: odd ? `${String(100 / ratio)}%` : '100%',
          transform: `translate(-50%, -50%) rotate(${String(turns * 90)}deg)`,
        }}
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          if (naturalWidth > 0 && naturalHeight > 0)
            setSize({ width: naturalWidth, height: naturalHeight });
        }}
      />
    </div>
  );
}

function OpenPaper({ reviewId, paper }: { reviewId: string; paper: ReviewPaper }) {
  const text = useVerificationText();
  const common = usePublicPageText();
  const [page, setPage] = useState(1);
  const [round, setRound] = useState(0);
  const [step, setStep] = useState(0);
  const [turns, setTurns] = useState(0);
  const shown = usePage(reviewId, paper.id, page, round);
  const title = text(PAPER[paper.kind]);
  const open = shown.kind === 'open';
  const go = (to: number) => {
    setPage(to);
    setStep(0);
  };
  return (
    <Panel title={title} caption={text('viewerText')} data-testid="paper-viewer">
      <div
        role="region"
        aria-label={text('viewerAlt', { paper: title, page })}
        aria-busy={shown.kind === 'loading'}
        // Moved with the arrows once it is larger than its box.
        tabIndex={0}
        className="flex h-(--shifa-width-100) overflow-auto rounded-control bg-bg-surface-raised focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus"
      >
        {shown.kind === 'open' ? (
          <Picture
            src={shown.src}
            alt={text('viewerAlt', { paper: title, page })}
            zoom={ZOOMS[step] ?? 1}
            turns={turns}
          />
        ) : (
          <span className="m-auto flex flex-col items-center gap-3 p-4 text-data leading-body text-text-muted">
            {shown.kind === 'loading' ? (
              <Spinner label={text('viewerLoading')} />
            ) : (
              <span role="status">
                {text(shown.kind === 'gone' ? 'viewerGone' : 'viewerFailed')}
              </span>
            )}
            {shown.kind === 'failed' && (
              <Button
                size="sm"
                onClick={() => {
                  setRound((n) => n + 1);
                }}
              >
                {common('retry')}
              </Button>
            )}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            startIcon="plus"
            disabled={!open || step === ZOOMS.length - 1}
            onClick={() => {
              setStep(step + 1);
            }}
          >
            {text('viewerIn')}
          </Button>
          <Button
            size="sm"
            startIcon="minus"
            disabled={!open || step === 0}
            onClick={() => {
              setStep(step - 1);
            }}
          >
            {text('viewerOut')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!open}
            onClick={() => {
              setTurns((turns + 1) % 4);
            }}
          >
            {text('viewerTurn')}
          </Button>
        </div>
        {paper.pages > 1 && (
          <div className="flex flex-wrap items-center gap-2 text-data leading-body tabular-nums">
            <Button
              size="sm"
              disabled={page === 1}
              aria-label={text('viewerBefore')}
              onClick={() => {
                go(page - 1);
              }}
            >
              {text('viewerBeforeShort')}
            </Button>
            <span role="status">{text('viewerPage', { page, pages: paper.pages })}</span>
            <Button
              size="sm"
              disabled={page === paper.pages}
              aria-label={text('viewerNext')}
              onClick={() => {
                go(page + 1);
              }}
            >
              {text('viewerNextShort')}
            </Button>
          </div>
        )}
      </div>
    </Panel>
  );
}

export function PaperViewer({ reviewId, paper }: { reviewId: string; paper: ReviewPaper | null }) {
  const text = useVerificationText();
  if (paper === null)
    return (
      <Panel title={text('viewerTitle')}>
        <Nothing>{`${text('viewerNone')} ${text('viewerNoneText')}`}</Nothing>
      </Panel>
    );
  return <OpenPaper key={paper.id} reviewId={reviewId} paper={paper} />;
}
