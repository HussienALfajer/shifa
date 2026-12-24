// CallConfirm (slice A-10-04), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A10SheetComponents; on its screens A10QueueCard and A10MyQueue): no screen
// said that the call was heard. It names the cause and what to do, with the recall beside it, or
// under the words on a narrow card. It is drawn only for a call that nobody confirmed.
import { useId } from 'react';
import { Button } from '../button/button.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';

const WORDS = {
  rtl: { title: 'لم يؤكَّد سماع النداء' },
  ltr: { title: 'The call was not confirmed heard' },
} as const;

export interface CallConfirmProps {
  /**
   * The cause and the remedy («شاشة الصالة غير متصلة. نادِ المريض بنفسك.»). Never a running count:
   * a screen reader would say the notice again at every change.
   */
  text: string;
  /** The words by default («لم يؤكَّد سماع النداء»). */
  title?: string | undefined;
  /** «إعادة نداء 13»; without it only the words are drawn (somebody who only reads). */
  recall?:
    | { label: string; onClick: () => unknown; disabled?: boolean | undefined; loading?: boolean }
    | undefined;
  /** `below` puts the button under the words, for a narrow card. */
  actionPlace?: 'beside' | 'below' | undefined;
  /** sm 36 px (default), md 44 px on touch screens. */
  actionSize?: 'sm' | 'md' | undefined;
  className?: string | undefined;
}

export function CallConfirm({
  text,
  title,
  recall,
  actionPlace = 'beside',
  actionSize = 'sm',
  className,
}: CallConfirmProps) {
  const words = WORDS[useDirection()];
  const titleId = useId();
  return (
    <div
      role="status"
      aria-labelledby={titleId}
      data-slot="call-confirm"
      className={cn(
        'flex min-w-0 items-center gap-3 rounded-input border border-status-warning-border bg-status-warning-bg p-3 font-ui text-data text-text-default',
        className,
      )}
    >
      <Icon name="volume-cross" size="md" className="text-status-warning-fg" />
      <div
        className={cn(
          'flex min-w-0 flex-1 gap-x-3 gap-y-2',
          actionPlace === 'below' ? 'flex-col items-start' : 'flex-wrap items-center',
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <strong id={titleId} className="font-semibold">
            {title ?? words.title}
          </strong>
          <span className="break-words">{text}</span>
        </div>
        {recall !== undefined && (
          <Button
            variant="secondary"
            size={actionSize}
            startIcon="bell"
            disabled={recall.disabled ?? false}
            loading={recall.loading ?? false}
            onClick={recall.onClick}
          >
            {recall.label}
          </Button>
        )}
      </div>
    </div>
  );
}
