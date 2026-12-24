// PaperRow (slice A-11a-03), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A11SheetComponents; its place is A11Verify): one paper of a doctor's
// verification. Not added yet, on its way, ready, refused before it was sent, returned by the
// platform with why, in review, accepted. The state is in words with its icon, and the one action
// that state allows names its paper. A picture shows what was chosen on this device.
import { Badge, type BadgeTone } from '../badge/badge.tsx';
import { Button } from '../button/button.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';
import { SpinnerMark } from '../spinner/spinner.tsx';

export type PaperState =
  | 'missing'
  | 'uploading'
  | 'ready'
  | 'rejected'
  | 'returned'
  | 'in_review'
  | 'accepted';

export interface PaperRowProps {
  /** «ترخيص المزاولة». */
  title: string;
  state: PaperState;
  /** «صورة · 1.8 م.ب», «يُرفع: 60٪ من 4.2 م.ب», or why it was refused. */
  detail?: string | undefined;
  /** What the platform wrote when it returned the paper. */
  note?: string | undefined;
  /** An object URL of the picture chosen here. */
  thumbnail?: string | undefined;
  /** Opens the file chooser; without it the row is only read. */
  onPick?: (() => void) | undefined;
  disabled?: boolean | undefined;
  className?: string | undefined;
}

interface Words {
  missing: string;
  uploading: string;
  badge: Partial<Record<PaperState, string>>;
  pick: Partial<Record<PaperState, string>>;
}

const WORDS: Record<Direction, Words> = {
  rtl: {
    missing: 'لم تُضف بعد',
    uploading: 'جارٍ الرفع',
    badge: {
      ready: 'جاهزة',
      rejected: 'لم تُرفع',
      returned: 'أُعيدت',
      in_review: 'قيد المراجعة',
      accepted: 'مقبولة',
    },
    pick: {
      missing: 'أضف',
      ready: 'بدّل',
      rejected: 'اختر غيرها',
      returned: 'أضف صورة جديدة',
    },
  },
  ltr: {
    missing: 'Not added yet',
    uploading: 'Uploading',
    badge: {
      ready: 'Ready',
      rejected: 'Not uploaded',
      returned: 'Returned',
      in_review: 'In review',
      accepted: 'Accepted',
    },
    pick: {
      missing: 'Add',
      ready: 'Change',
      rejected: 'Choose another',
      returned: 'Add a new picture',
    },
  },
};

const TONE: Partial<Record<PaperState, BadgeTone>> = {
  ready: 'success',
  rejected: 'danger',
  returned: 'warning',
  in_review: 'info',
  accepted: 'success',
};

export function PaperRow({
  title,
  state,
  detail,
  note,
  thumbnail,
  onPick,
  disabled = false,
  className,
}: PaperRowProps) {
  const words = WORDS[useDirection()];
  const badge = words.badge[state];
  const pick = words.pick[state];
  const line = detail ?? (state === 'missing' ? words.missing : undefined);
  return (
    <div
      role="group"
      aria-label={title}
      data-paper={state}
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-2 rounded-control border border-border-default bg-bg-surface px-4 py-3 font-ui text-text-default',
        state === 'missing' && 'border-dashed border-border-strong',
        state === 'returned' && 'border-status-warning-border bg-status-warning-bg',
        className,
      )}
    >
      <span className="flex size-(--shifa-width-14) shrink-0 items-center justify-center overflow-hidden rounded-input bg-bg-surface-raised text-text-muted">
        {thumbnail === undefined ? (
          <Icon name={state === 'missing' ? 'plus' : 'file-text'} size="md" />
        ) : (
          <img src={thumbnail} alt="" className="size-full object-cover" />
        )}
      </span>
      {/* Wide enough for its words before the tools take the line: on a phone they go under. */}
      <span className="flex min-w-(--shifa-width-37-5) flex-1 flex-col items-start gap-1 text-data leading-body">
        <b className="font-semibold">{title}</b>
        {line !== undefined && (
          <span
            className={cn(
              'text-caption leading-body tabular-nums',
              state === 'rejected' ? 'text-status-danger-fg' : 'text-text-muted',
              state === 'returned' && 'text-text-default',
            )}
          >
            {line}
          </span>
        )}
        {note !== undefined && <span className="break-words">{note}</span>}
      </span>
      <span className="flex flex-wrap items-center gap-2">
        {badge !== undefined && <Badge tone={TONE[state] ?? 'neutral'}>{badge}</Badge>}
        {state === 'uploading' && <SpinnerMark size="sm" />}
        {pick !== undefined && onPick !== undefined && (
          <Button
            size="sm"
            disabled={disabled}
            aria-label={`${pick}: ${title}`}
            {...(state === 'missing' ? { startIcon: 'plus' as const } : {})}
            onClick={onPick}
          >
            {pick}
          </Button>
        )}
      </span>
      {/* Heard once when the state changes, never at each percent. */}
      <span role="status" className="sr-only">
        {state === 'missing' ? '' : `${title}: ${badge ?? words.uploading}`}
      </span>
    </div>
  );
}
