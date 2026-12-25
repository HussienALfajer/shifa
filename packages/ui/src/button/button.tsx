// Button (slice 0.4-03), as the owner approved its sheet on 2026-11-20 ("Shifa Components
// (proposals)", page Button): four variants, three sizes, both densities, the icon on the logical
// start. Behaviour comes from UI SDK's Button (keyboard, disabled, pending); styling from tokens
// (`look.ts`).
import { Button as BaseButton } from '@ui-sdk/react/button';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { Icon, type IconName } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { SpinnerMark } from '../spinner/spinner.tsx';
import { BASE, type ButtonSize, type ButtonVariant, PRESS, SIZES, VARIANTS } from './look.ts';

export { type ButtonSize, type ButtonVariant, buttonClasses, buttonIconSize } from './look.ts';

type NativeProps = Omit<
  ComponentProps<'button'>,
  'className' | 'style' | 'children' | 'onClick' | 'type' | 'disabled'
>;

interface CommonProps extends NativeProps {
  /** primary: the one main action of a view; secondary (default); ghost: light actions inside cards and tables; danger: actions that delete or cancel. */
  variant?: ButtonVariant;
  /** sm 36, md 44 (default), lg 52 px high; 28, 32, 40 in the compact density. */
  size?: ButtonSize;
  /** An icon before the label, on the logical start (the right in Arabic). */
  startIcon?: IconName;
  /** An icon after the label, on the logical end ("Next" with a forward arrow). */
  endIcon?: IconName;
  /** Busy: keeps the label and its place, shows a spinner first, ignores presses, stays focusable. */
  loading?: boolean;
  /** Stops presses and leaves the tab order. */
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  /** Runs on a press. A returned Promise keeps the button busy until it settles (no double submit). */
  onClick?: ((event: MouseEvent<HTMLElement>) => unknown) | undefined;
  /** What screen readers hear when a press is still running after a second (Arabic by default). */
  pendingAnnouncement?: string;
  className?: string;
}

/** A button with a visible label. */
interface LabelledProps extends CommonProps {
  children: ReactNode;
}

/** An icon-only button: square, named by `aria-label`. */
interface IconOnlyProps extends CommonProps {
  children?: undefined;
  startIcon: IconName;
  'aria-label': string;
}

export type ButtonProps = LabelledProps | IconOnlyProps;

export function Button({
  variant = 'secondary',
  size = 'md',
  startIcon,
  endIcon,
  loading = false,
  disabled = false,
  type = 'button',
  onClick,
  pendingAnnouncement = 'جارٍ التنفيذ',
  className,
  children,
  ...native
}: ButtonProps) {
  const look = VARIANTS[variant];
  const box = SIZES[size];
  const iconOnly = children === undefined;
  return (
    <BaseButton
      {...native}
      type={type}
      // Loading keeps focus and its colours: disabled for presses, focusable, aria-disabled.
      disabled={disabled || loading}
      focusableWhenDisabled={loading && !disabled}
      pendingAnnouncement={pendingAnnouncement}
      aria-busy={loading || undefined}
      {...(onClick === undefined ? {} : { onClick })}
      className={(state) => {
        const inert = state.disabled && !loading;
        const busy = loading || state.pending;
        return cn(
          BASE,
          box.box,
          // After the size: tailwind-merge drops a line height that comes before a text size.
          'leading-heading',
          iconOnly && box.iconOnly,
          inert ? look.disabled : look.rest,
          inert ? 'cursor-not-allowed' : busy ? 'cursor-progress' : cn(look.live, PRESS),
          className,
        );
      }}
    >
      {(state) => (
        <>
          {loading || state.pending ? (
            <span data-slot="spinner" className="inline-flex shrink-0">
              <SpinnerMark size={box.icon} className={box.iconClass} />
            </span>
          ) : (
            startIcon !== undefined && (
              <Icon name={startIcon} size={box.icon} className={box.iconClass} />
            )
          )}
          {!iconOnly && (
            <span data-slot="label" className="min-w-0">
              {children}
            </span>
          )}
          {endIcon !== undefined && (
            <Icon name={endIcon} size={box.icon} className={box.iconClass} />
          )}
        </>
      )}
    </BaseButton>
  );
}
