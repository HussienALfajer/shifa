// UploadRow (slice A-07-10), as the owner approved the sheet on 2026-12-16 ("Shifa Screens · Clinic
// web", page "Proposals", A07SheetUpload; its place is A07Attach): one file on its way to a chart. A
// picture or a file icon, the name left to right with its end always in sight, what will be sent
// (and what it was before it was made smaller), a bar while it moves, the state in words, and the
// actions that state allows. A cut connection keeps its place and goes on by itself. Behaviour of
// the bar from UI SDK's Progress; the state is announced once, never each percent.
import { Progress, ProgressIndicator, ProgressTrack } from '@ui-sdk/react/progress';
import { Fragment } from 'react';
import { Button } from '../button/button.tsx';
import { IconButton } from '../icon-button/icon-button.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';

export type UploadState =
  | 'ready'
  | 'uploading'
  | 'paused'
  | 'queued'
  | 'failed'
  | 'done'
  | 'rejected_size'
  | 'rejected_type';

export interface UploadRowProps {
  fileName: string;
  /** The file as chosen («4032×3024 · 6.1 MB»). */
  size?: string | undefined;
  /** What it became in the browser («2560×1920 · 1.2 MB»). */
  resized?: string | undefined;
  /** A PDF's pages; makes the row a PDF's. */
  pages?: number | undefined;
  /** 0 to 100, while uploading or paused. */
  progress?: number | undefined;
  state: UploadState;
  /** In place of the state's own words («أكبر من 20 MB»). */
  message?: string | undefined;
  /** A picture of the file (an object URL); an icon without one. */
  thumbnail?: string | undefined;
  /** Shown while `failed`. */
  onRetry?: (() => void) | undefined;
  /** Removes the file, or stops it while it uploads. */
  onRemove?: (() => void) | undefined;
  /** Turns the picture a quarter turn; shown while `ready` with a `thumbnail`. */
  onRotate?: (() => void) | undefined;
  className?: string | undefined;
}

interface Words {
  state: Record<UploadState, string>;
  /** After the state's words while it moves; seen, not announced. */
  percent: Partial<Record<UploadState, (percent: number) => string>>;
  resized: (from: string, to: string) => string;
  resizedOnly: (to: string) => string;
  pages: (count: number) => string;
  bar: (file: string) => string;
  retry: string;
  retryFile: (file: string) => string;
  remove: (file: string) => string;
  stop: (file: string) => string;
  rotate: (file: string) => string;
}

function arabicPages(count: number): string {
  if (count === 1) return 'صفحة واحدة';
  if (count === 2) return 'صفحتان';
  const lastTwo = count % 100;
  return `${String(count)} ${lastTwo >= 3 && lastTwo <= 10 ? 'صفحات' : 'صفحة'}`;
}

const WORDS: Record<Direction, Words> = {
  rtl: {
    state: {
      ready: 'جاهز',
      uploading: 'يُرفع…',
      paused: 'انقطع الاتصال · يُستأنف وحده',
      queued: 'في الطابور على هذا الجهاز',
      failed: 'ردّ الخادم بخطأ. الملف محفوظ على الجهاز.',
      done: 'رُفع',
      rejected_size: 'أكبر من الحد المسموح',
      rejected_type: 'صيغة غير مدعومة',
    },
    percent: {
      uploading: (percent) => ` ${String(percent)}%`,
      paused: (percent) => ` من ${String(percent)}%`,
    },
    resized: (from, to) => `\u2066${from}\u2069 ← صُغّرت إلى \u2066${to}\u2069`,
    resizedOnly: (to) => `صُغّرت إلى \u2066${to}\u2069`,
    pages: arabicPages,
    bar: (file) => `رفع ${file}`,
    retry: 'أعد المحاولة',
    retryFile: (file) => `أعد المحاولة: ${file}`,
    remove: (file) => `أزل الملف: ${file}`,
    stop: (file) => `أوقف الرفع: ${file}`,
    rotate: (file) => `تدوير ربع دورة: ${file}`,
  },
  ltr: {
    state: {
      ready: 'Ready',
      uploading: 'Uploading…',
      paused: 'Connection lost · goes on by itself',
      queued: 'Queued on this device',
      failed: 'The server answered with an error. The file is kept on this device.',
      done: 'Uploaded',
      rejected_size: 'Larger than the limit',
      rejected_type: 'Unsupported format',
    },
    percent: {
      uploading: (percent) => ` ${String(percent)}%`,
      paused: (percent) => ` from ${String(percent)}%`,
    },
    resized: (from, to) => `${from} → made smaller: ${to}`,
    resizedOnly: (to) => `Made smaller: ${to}`,
    pages: (count) => (count === 1 ? '1 page' : `${String(count)} pages`),
    bar: (file) => `Upload ${file}`,
    retry: 'Try again',
    retryFile: (file) => `Try again: ${file}`,
    remove: (file) => `Remove the file: ${file}`,
    stop: (file) => `Stop the upload: ${file}`,
    rotate: (file) => `Turn a quarter: ${file}`,
  },
};

const BAD: ReadonlySet<UploadState> = new Set(['failed', 'rejected_size', 'rejected_type']);
const MOVING: ReadonlySet<UploadState> = new Set(['uploading', 'paused', 'queued', 'failed']);

const RTL_LETTER = /[\u0590-\u08FF]/;

/** The end of the name stays whole («…-0412.jpg»): it is what tells two photos apart. */
function FileName({ name }: { name: string }) {
  if (RTL_LETTER.test(name)) {
    // Arabic letters join and read right to left: the name is never split inside a word, only its
    // extension stands apart.
    const dot = name.lastIndexOf('.');
    const stem = dot > 0 ? name.slice(0, dot) : name;
    return (
      <span dir="rtl" className="flex max-w-full min-w-0 self-start text-data font-semibold">
        <span className="truncate whitespace-pre">{stem}</span>
        {dot > 0 && <span className="shrink-0 whitespace-pre">{name.slice(dot)}</span>}
      </span>
    );
  }
  const tail = name.length > 16 ? 9 : 0;
  const cut = name.length - tail;
  return (
    <span dir="ltr" className="flex max-w-full min-w-0 self-start text-data font-semibold">
      <span className="truncate whitespace-pre">{name.slice(0, cut)}</span>
      {tail > 0 && <span className="shrink-0 whitespace-pre">{name.slice(cut)}</span>}
    </span>
  );
}

export function UploadRow({
  fileName,
  size,
  resized,
  pages,
  progress = 0,
  state,
  message,
  thumbnail,
  onRetry,
  onRemove,
  onRotate,
  className,
}: UploadRowProps) {
  const words = WORDS[useDirection()];
  const percent = Math.min(100, Math.max(0, Math.round(progress)));
  const bad = BAD.has(state);
  const status = message ?? words.state[state];
  const reached = message === undefined ? (words.percent[state]?.(percent) ?? '') : '';
  const weight =
    resized === undefined
      ? size
      : size === undefined
        ? words.resizedOnly(resized)
        : words.resized(size, resized);
  const about = [...(pages === undefined ? [] : ['PDF', words.pages(pages)]), weight].filter(
    (part) => part !== undefined,
  );
  return (
    <div
      role="group"
      aria-label={fileName}
      data-upload={state}
      className={cn(
        '@container flex flex-wrap items-center gap-3 rounded-control border border-border-default bg-bg-surface p-3',
        'font-ui leading-heading text-text-default',
        bad && 'border-status-danger-border',
        state === 'queued' && 'border-dashed border-border-strong',
        className,
      )}
    >
      <span className="flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-input bg-bg-surface-raised text-icon-muted">
        {thumbnail === undefined ? (
          <Icon name="file-text" size="md" />
        ) : (
          <img src={thumbnail} alt="" className="size-full object-cover" />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <FileName name={fileName} />
        {about.length > 0 && (
          <span className="text-caption text-text-muted">
            {/* Each part on its own: «PDF · 3 صفحات» must not read as «PDF 3». */}
            {about.map((part, index) => (
              <Fragment key={part}>
                {index > 0 && ' · '}
                <bdi>{part}</bdi>
              </Fragment>
            ))}
          </span>
        )}
        {MOVING.has(state) && (
          <Progress
            value={state === 'queued' ? 0 : percent}
            aria-label={words.bar(fileName)}
            className="flex"
          >
            <ProgressTrack className="h-2 w-full overflow-hidden rounded-pill bg-bg-surface-raised">
              <ProgressIndicator
                className={cn(
                  'h-full rounded-pill',
                  state === 'uploading' ? 'bg-brand-primary' : 'bg-alert-warning-solid',
                )}
              />
            </ProgressTrack>
          </Progress>
        )}
        <span
          className={cn(
            'flex items-center gap-1 text-caption tabular-nums',
            bad ? 'text-status-danger-fg' : 'text-text-muted',
            state === 'done' && 'text-status-success-fg',
          )}
        >
          {bad && <Icon name="warning" />}
          {state === 'done' && <Icon name="check-circle" />}
          {state === 'paused' && <Icon name="wifi-slash" />}
          {state === 'queued' && <Icon name="clock" />}
          <span>
            {status}
            {reached}
          </span>
        </span>
        {/* Without the percent: said once for each state, not at each step. */}
        <span role="status" className="sr-only">
          {`${fileName}: ${status}`}
        </span>
      </span>
      <span
        className={cn(
          'flex shrink-0 items-center justify-end gap-2',
          // On a phone «أعد المحاولة» goes under the message, which needs the width.
          state === 'failed' && 'basis-full @sm:basis-auto',
        )}
      >
        {state === 'failed' && onRetry !== undefined && (
          <Button size="sm" aria-label={words.retryFile(fileName)} onClick={onRetry}>
            {words.retry}
          </Button>
        )}
        {state === 'ready' && thumbnail !== undefined && onRotate !== undefined && (
          <IconButton
            icon="rotate"
            size="sm"
            variant="ghost"
            label={words.rotate(fileName)}
            onClick={onRotate}
          />
        )}
        {onRemove !== undefined && (
          <IconButton
            icon={state === 'uploading' ? 'x-circle' : 'x'}
            size="sm"
            variant="ghost"
            label={state === 'uploading' ? words.stop(fileName) : words.remove(fileName)}
            onClick={onRemove}
          />
        )}
      </span>
    </div>
  );
}
