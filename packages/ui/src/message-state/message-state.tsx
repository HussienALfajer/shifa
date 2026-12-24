// MessageState (slice A-09-05), as the owner approved the sheet on 2026-12-24 ("Shifa Screens ·
// Clinic web", page "Proposals", A09SheetComponents): what became of one message. Sent, delivered
// and read are ticks beside their word; everything else is a badge, because it needs somebody to
// read it. The colour is never alone.
import { Badge, type BadgeTone } from '../badge/badge.tsx';
import { Icon, type IconName } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';

/** `maybe`: WhatsApp did not say; `manual` and `called`: a member did it by hand. */
export type MessageStateKind =
  | 'waiting'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'maybe'
  | 'dropped'
  | 'manual'
  | 'called';

type Ticked = 'sent' | 'delivered' | 'read';

const WORDS: Record<Direction, Record<MessageStateKind, string>> = {
  rtl: {
    waiting: 'بالانتظار',
    sent: 'أُرسلت',
    delivered: 'وصلت',
    read: 'قُرئت',
    failed: 'لم تُرسل',
    maybe: 'ربما أُرسلت',
    dropped: 'لم تعد لازمة',
    manual: 'أُرسلت يدويًا',
    called: 'أُبلغت بالهاتف',
  },
  ltr: {
    waiting: 'Waiting',
    sent: 'Sent',
    delivered: 'Delivered',
    read: 'Read',
    failed: 'Not sent',
    maybe: 'Maybe sent',
    dropped: 'No longer needed',
    manual: 'Sent by hand',
    called: 'Told by phone',
  },
};

/** The icon counts only for the neutral tone: a status tone keeps its own. */
const BADGE: Record<Exclude<MessageStateKind, Ticked>, readonly [BadgeTone, IconName]> = {
  waiting: ['neutral', 'clock'],
  failed: ['danger', 'x-circle'],
  maybe: ['warning', 'warning'],
  dropped: ['neutral', 'minus'],
  manual: ['success', 'check-circle'],
  called: ['success', 'check-circle'],
};

const isTicked = (state: MessageStateKind): state is Ticked =>
  state === 'sent' || state === 'delivered' || state === 'read';

export interface MessageStateProps {
  state: MessageStateKind;
  /** Why, in words («الرقم ليس على واتساب»), under the state. */
  reason?: string | undefined;
  /** Other words for the state. */
  label?: string | undefined;
  className?: string | undefined;
}

export function MessageState({ state, reason, label, className }: MessageStateProps) {
  const dir = useDirection();
  const words = label ?? WORDS[dir][state];
  return (
    <span
      data-slot="message-state"
      data-state={state}
      className={cn(
        'inline-flex max-w-full flex-col items-start gap-1 font-ui text-caption leading-heading text-text-default',
        className,
      )}
    >
      {isTicked(state) ? (
        <span className="inline-flex max-w-full items-center gap-2">
          <span
            data-slot="ticks"
            className={cn(
              'inline-flex shrink-0',
              state === 'read' ? 'text-status-info-fg' : 'text-text-muted',
            )}
          >
            <Icon name="check" />
            {state !== 'sent' && <Icon name="check" className="-ms-2" />}
          </span>
          <span className="min-w-0 break-words">{words}</span>
        </span>
      ) : (
        <Badge tone={BADGE[state][0]} icon={BADGE[state][1]}>
          {words}
        </Badge>
      )}
      {reason !== undefined && (
        <span className="max-w-full leading-body break-words text-text-muted">{reason}</span>
      )}
    </span>
  );
}
