// MessageBubble (slice A-09-05), as the owner approved the sheet on 2026-12-24 ("Shifa Screens ·
// Clinic web", page "Proposals", A09SheetComponents): a message as it reaches the patient, on a
// sunken pane, with its hour when it went out. The text is shown as given, line breaks kept.
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';
import { SkeletonGroup, SkeletonText } from '../skeleton/skeleton.tsx';

const LOADING = { rtl: 'جارٍ التحميل', ltr: 'Loading' } as const;

export interface MessageBubbleProps {
  /** The message, word for word. */
  text: string;
  /** Its hour («10:15»); nothing before it is sent. */
  time?: string | undefined;
  /** A line over the bubble («كما تصل إلى المريض · بيانات تجريبية»). */
  note?: string | undefined;
  /** Two grey lines while the text is read. */
  loading?: boolean | undefined;
  className?: string | undefined;
}

export function MessageBubble({
  text,
  time,
  note,
  loading = false,
  className,
}: MessageBubbleProps) {
  const dir = useDirection();
  if (loading) {
    return (
      <div
        data-slot="message-bubble"
        className={cn('rounded-control border border-border-default bg-bg-surface p-5', className)}
      >
        <SkeletonGroup label={LOADING[dir]}>
          <SkeletonText lines={2} />
        </SkeletonGroup>
      </div>
    );
  }
  return (
    <div
      data-slot="message-bubble"
      className={cn(
        'flex min-w-0 flex-col items-start gap-3 rounded-control bg-bg-surface-raised p-4 font-ui text-data text-text-default',
        className,
      )}
    >
      {note !== undefined && (
        <p className="m-0 text-caption leading-body text-text-muted">{note}</p>
      )}
      <div
        data-slot="bubble"
        className="flex w-full max-w-(--shifa-width-100) flex-col gap-1 rounded-control rounded-ss-none bg-status-success-bg px-4 py-3"
      >
        <p dir="auto" className="m-0 leading-reading break-words whitespace-pre-line">
          {text}
        </p>
        {time !== undefined && (
          <span className="self-end text-caption leading-heading text-text-muted tabular-nums">
            {time}
          </span>
        )}
      </div>
    </div>
  );
}
