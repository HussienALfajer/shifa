// Figure tile (A-12-05), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A12SheetComponents): one figure of a report with its name, how it moved
// since the period before and what it was. The arrow carries no judgement, so it has no colour:
// more expenses are not «good». A tile that opens its rows is a button; one that has none is plain
// text. Every word comes from the screen: a tile works nothing out.
import type { ReactNode } from 'react';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';

export type FigureTrend = 'up' | 'down' | 'none';

export interface FigureTileProps {
  /** The figure's name: «التحصيل». */
  label: string;
  /** The figure as it is read: «6,917.95 دولار». */
  value: ReactNode;
  /** The move since the period before («أعلى بـ 39.5 بالمئة»); its arrow, or none. */
  change?: { trend: FigureTrend; text: string } | undefined;
  /** Small lines under it: the period before, the amounts in their own currencies. */
  captions?: readonly string[] | undefined;
  /** Opens the rows behind the figure; without it the tile is not a control. */
  onOpen?: (() => void) | undefined;
  className?: string | undefined;
}

const BOX =
  'flex min-w-0 flex-col items-start gap-1 rounded-surface border border-border-default bg-bg-surface p-4 text-start font-ui text-text-default max-md:p-3';
const PRESSED =
  'cursor-pointer transition-colors duration-(--shifa-motion-duration-fast) motion-reduce:transition-none hover:border-border-strong hover:bg-selection-subtle outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus';

export function FigureTile({
  label,
  value,
  change,
  captions = [],
  onOpen,
  className,
}: FigureTileProps) {
  const inside = (
    <>
      <span className="text-data leading-body text-text-muted">{label}</span>
      <span
        data-slot="figure-value"
        className="max-w-full wrap-break-word text-600 leading-heading font-semibold tabular-nums max-md:text-body max-md:leading-heading max-md:font-bold"
      >
        {value}
      </span>
      {change !== undefined && (
        <span
          data-slot="figure-change"
          className="inline-flex items-center gap-1 text-caption leading-body font-medium"
        >
          {change.trend !== 'none' && (
            <Icon name={change.trend === 'up' ? 'caret-up' : 'caret-down'} />
          )}
          {change.text}
        </span>
      )}
      {captions.map((text) => (
        <span key={text} className="text-caption leading-body text-text-muted tabular-nums">
          {text}
        </span>
      ))}
    </>
  );
  if (onOpen === undefined) {
    return (
      <div data-slot="figure-tile" className={cn(BOX, className)}>
        {inside}
      </div>
    );
  }
  return (
    <button
      type="button"
      data-slot="figure-tile"
      onClick={onOpen}
      className={cn(BOX, PRESSED, className)}
    >
      {inside}
    </button>
  );
}

/** Tiles side by side, as many as fit; two on a phone's line. */
export function FigureTiles({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      data-slot="figure-tiles"
      className={cn(
        'flex flex-wrap gap-4 *:min-w-(--shifa-width-60) *:flex-1 max-md:grid max-md:grid-cols-2 max-md:gap-3 max-md:*:min-w-0',
        className,
      )}
    >
      {children}
    </div>
  );
}
