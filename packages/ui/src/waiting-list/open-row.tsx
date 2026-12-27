// The pressed row that WaitingList and SetupSteps share (slice A-13-03): a link where the caller names
// an address (a new tab, the address in the status bar), else a button. A plain press runs `onOpen`; a
// press that asks the browser for a new tab or window is left to it.
import type { MouseEvent, ReactNode } from 'react';
import { cn } from '../lib/cn.ts';

export interface Opens {
  /** The address it opens; without one the row is a button (it does something first). */
  href?: string | undefined;
  onOpen?: (() => void) | undefined;
}

export const OPEN_ROW = cn(
  'flex min-h-(--shifa-size-row) w-full min-w-0 items-center gap-3 border-0 bg-transparent px-4 py-2',
  'cursor-pointer text-start font-ui text-body leading-body text-text-default no-underline outline-none',
  'transition-colors duration-(--shifa-motion-duration-fast) motion-reduce:transition-none hover:bg-selection-subtle',
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-border-focus',
);

const elsewhere = (event: MouseEvent) =>
  event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

export function OpenRow({
  href,
  onOpen,
  className,
  children,
}: Opens & { className?: string | undefined; children: ReactNode }) {
  const look = cn(OPEN_ROW, className);
  if (href === undefined) {
    return (
      <button type="button" data-slot="open-row" className={look} onClick={() => onOpen?.()}>
        {children}
      </button>
    );
  }
  return (
    <a
      href={href}
      data-slot="open-row"
      className={look}
      onClick={(event) => {
        if (onOpen === undefined || elsewhere(event)) return;
        event.preventDefault();
        onOpen();
      }}
    >
      {children}
    </a>
  );
}
