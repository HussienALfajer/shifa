// ToggleChip (slice A-08-06), as drawn on the approved prescription screen (owner, 2026-12-23,
// A08Prescription and A08SheetComponents): a small rounded choice among a few ready ones («3 مرات»,
// «بعد الطعام», a reason for going on), or a quick add of something of one's own (a favourite drug,
// gold). With `pressed` it is a toggle that says its state; without it, a plain button. It is 36 px
// high under a mouse and 44 px under a finger.
import { Button as BaseButton } from '@ui-sdk/react/button';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';

export interface ToggleChipProps {
  children: ReactNode;
  /** Makes it a toggle; a set of chips has at most one pressed when only one may hold. */
  pressed?: boolean | undefined;
  /** default, or mine: something of one's own, gold as «عباراتي». */
  tone?: 'default' | 'mine' | undefined;
  /** Before the words («+»). */
  icon?: IconName | undefined;
  disabled?: boolean | undefined;
  /** When the words alone do not say what it does («أضف Paracetamol 500 mg»). */
  'aria-label'?: string | undefined;
  onClick: () => void;
  className?: string | undefined;
}

export function ToggleChip({
  children,
  pressed,
  tone = 'default',
  icon,
  disabled = false,
  'aria-label': label,
  onClick,
  className,
}: ToggleChipProps) {
  return (
    <BaseButton
      type="button"
      disabled={disabled}
      {...(pressed === undefined ? {} : { 'aria-pressed': pressed })}
      {...(label === undefined ? {} : { 'aria-label': label })}
      onClick={() => {
        onClick();
      }}
      className={cn(
        'inline-flex min-h-(--shifa-size-control-sm) max-w-full cursor-pointer items-center gap-1 rounded-pill border px-3 py-0.5',
        'pointer-coarse:min-h-(--shifa-size-control-md)',
        'text-start font-ui text-200 leading-heading text-text-default',
        'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
        tone === 'mine'
          ? 'border-brand-accent bg-brand-accent-soft hover:border-border-strong'
          : 'border-border-strong bg-bg-surface hover:bg-selection-subtle',
        pressed === true &&
          'border-brand-primary bg-selection-strong font-semibold hover:bg-selection-strong',
        'disabled:cursor-not-allowed disabled:border-border-default disabled:bg-bg-surface-raised disabled:text-text-disabled',
        className,
      )}
    >
      {icon !== undefined && <Icon name={icon} className="shrink-0" />}
      <span className="min-w-0 break-words">{children}</span>
    </BaseButton>
  );
}
