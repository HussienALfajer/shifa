// How a Button looks, apart from how it behaves (slice 0.4-03; split off in A-11a-03): no React
// here, so a page rendered on the server without scripts draws the same look on a link.
import { cn } from '../lib/cn.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export const BASE = cn(
  'relative inline-flex max-w-full items-center justify-center gap-2 py-0.5',
  'rounded-control border font-ui font-medium text-center',
  'cursor-pointer select-none transition-colors duration-(--shifa-motion-duration-fast) motion-reduce:transition-none',
  // The focus ring appears at once: transition-colors would fade outline-color in from the text.
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus focus-visible:transition-none',
);

export const SIZES: Record<
  ButtonSize,
  { box: string; iconOnly: string; icon: 'sm' | 'md'; iconClass?: string }
> = {
  sm: {
    box: cn('min-h-(--shifa-size-control-sm) px-3 text-200 in-data-[density=compact]:px-2'),
    iconOnly: cn('w-(--shifa-size-control-sm) px-0'),
    icon: 'sm',
  },
  md: {
    box: cn('min-h-(--shifa-button-height) px-(--shifa-button-padding-inline) text-body'),
    iconOnly: cn('w-(--shifa-button-height) px-0'),
    icon: 'sm',
  },
  lg: {
    box: cn(
      'min-h-(--shifa-size-control-lg) px-5 text-400',
      'in-data-[density=compact]:px-4 in-data-[density=compact]:text-300',
    ),
    iconOnly: cn('w-(--shifa-size-control-lg) px-0'),
    icon: 'md',
    iconClass: cn('in-data-[density=compact]:size-(--shifa-size-icon-sm)'),
  },
};

/** Resting colours, and the hover and press colours used only while the button can be pressed. */
export const VARIANTS: Record<ButtonVariant, { rest: string; live: string; disabled: string }> = {
  primary: {
    rest: cn('border-transparent bg-(--shifa-button-primary-bg) text-(--shifa-button-primary-fg)'),
    live: cn(
      'hover:bg-(--shifa-button-primary-bg-hover) active:bg-(--shifa-button-primary-bg-pressed)',
    ),
    disabled: cn('border-border-default bg-bg-surface-raised text-text-disabled'),
  },
  secondary: {
    rest: cn('border-border-strong bg-bg-surface text-text-default'),
    live: cn('hover:bg-selection-subtle active:bg-selection-default'),
    disabled: cn('border-border-default bg-bg-surface-raised text-text-disabled'),
  },
  ghost: {
    rest: cn('border-transparent bg-transparent text-brand-primary'),
    live: cn('hover:bg-selection-subtle active:bg-selection-default'),
    disabled: cn('border-transparent bg-transparent text-text-disabled'),
  },
  danger: {
    rest: cn('border-transparent bg-status-danger-solid text-status-danger-on-solid'),
    live: cn('hover:bg-status-danger-fg active:bg-status-danger-fg'),
    disabled: cn('border-border-default bg-bg-surface-raised text-text-disabled'),
  },
};

/** The 1 px press of the sheet; none under reduced motion. */
export const PRESS = cn('active:translate-y-px motion-reduce:active:translate-y-0');

/**
 * The classes of a pressable Button at rest, for a UI SDK trigger part (dialog, popover, menu) or
 * a link that must look like a Button but keep its own behaviour. `data-disabled` gives the
 * disabled look; `data-open` the pressed look while its popup is open.
 */
export function buttonClasses({
  variant = 'secondary',
  size = 'md',
  iconOnly = false,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
} = {}): string {
  const look = VARIANTS[variant];
  const box = SIZES[size];
  return cn(
    BASE,
    box.box,
    'leading-heading',
    iconOnly && box.iconOnly,
    look.rest,
    look.live,
    PRESS,
    'data-open:bg-selection-default',
    'data-disabled:cursor-not-allowed data-disabled:border-border-default data-disabled:bg-bg-surface-raised data-disabled:text-text-disabled',
  );
}

/** The icon size of a Button size, for triggers built with `buttonClasses`. */
export const buttonIconSize = (size: ButtonSize = 'md'): 'sm' | 'md' => SIZES[size].icon;
