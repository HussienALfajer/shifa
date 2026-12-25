// Parts without a word of their own (slices A-11a-03 and A-11a-05), so a page drawn in the browser takes
// them without the site's messages.
import { buttonClasses, buttonIconSize, cn, Icon, type IconName } from '@shifa/ui/server';
import type { ReactNode } from 'react';

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        'flex flex-col gap-4 rounded-surface border border-(--shifa-card-border) bg-(--shifa-card-bg) p-4 shadow-card sm:p-6',
        className,
      )}
    >
      {children}
    </section>
  );
}

export const H2 = 'm-0 text-heading-sm leading-heading font-semibold';
export const H1 = 'm-0 text-heading-md leading-heading font-bold';
export const TEXT_LINK = cn(
  'w-fit text-data leading-body font-medium text-brand-primary no-underline',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
);

export interface LinkButtonProps {
  href: string;
  children: ReactNode;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  wide?: boolean;
  /** Only from a page that runs in the browser. */
  onClick?: () => void;
}

/** A link that looks like a button: it works without scripts. */
export function LinkButton({
  href,
  children,
  icon,
  variant = 'secondary',
  size = 'md',
  label,
  wide = false,
  onClick,
}: LinkButtonProps) {
  return (
    <a
      href={href}
      aria-label={label}
      {...(onClick === undefined ? {} : { onClick })}
      className={cn(buttonClasses({ variant, size }), wide && 'w-full')}
    >
      {icon !== undefined && <Icon name={icon} size={buttonIconSize(size)} />}
      {children}
    </a>
  );
}

export const callHref = (phone: string): string => `tel:${phone}`;

/** Rows with an icon at their start and a line between them. */
export function Facts({ children }: { children: ReactNode }) {
  return <ul className="m-0 flex list-none flex-col p-0">{children}</ul>;
}

export function Fact({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <li className="flex gap-3 border-t border-border-default py-3 text-data leading-body first:border-t-0 first:pt-0 last:pb-0">
      <Icon name={icon} className="mt-1 text-icon-muted" />
      <span className="flex min-w-0 flex-col gap-0.5">{children}</span>
    </li>
  );
}
