// TimeButton (slice A-11a-03), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A11SheetComponents; its place is A11Doctor and A11Book): one free time, 44 px
// high. Chosen it is filled in the brand colour; taken meanwhile it is dashed and struck through.
// With `href` it is a link (a page rendered on the server), with `onClick` a button, with neither
// a time to read. No hook: it draws without scripts.
import { cn } from '../lib/cn.ts';

export interface TimeButtonProps {
  /** "HH:mm" in the branch's zone. */
  time: string;
  /** free (default), chosen, gone: taken meanwhile. */
  state?: 'free' | 'chosen' | 'gone' | undefined;
  /** What a screen reader hears instead of the time («10:30، حُجز للتو»). */
  label?: string | undefined;
  href?: string | undefined;
  onClick?: (() => void) | undefined;
  className?: string | undefined;
}

const BASE = cn(
  'inline-flex min-h-(--shifa-size-control-md) w-full items-center justify-center rounded-input border border-border-strong bg-bg-surface px-2 no-underline',
  'font-ui text-body leading-heading font-medium text-text-default tabular-nums',
);
const LIVE = cn(
  'cursor-pointer hover:bg-selection-subtle',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
);
const CHOSEN = cn('border-brand-primary bg-brand-primary text-brand-on-primary');
const GONE = cn(
  'cursor-not-allowed border-dashed border-border-default text-text-muted line-through',
);

export function TimeButton({
  time,
  state = 'free',
  label,
  href,
  onClick,
  className,
}: TimeButtonProps) {
  const chosen = state === 'chosen';
  const live = state !== 'gone' && (href !== undefined || onClick !== undefined);
  const classes = cn(
    BASE,
    live && LIVE,
    chosen && CHOSEN,
    chosen && live && 'hover:bg-brand-primary',
    state === 'gone' && GONE,
    className,
  );
  const words = <span dir="ltr">{time}</span>;
  if (live && href !== undefined) {
    return (
      <a href={href} aria-label={label} aria-current={chosen || undefined} className={classes}>
        {words}
      </a>
    );
  }
  if (onClick !== undefined) {
    return (
      <button
        type="button"
        aria-label={label}
        aria-pressed={chosen}
        disabled={!live}
        onClick={onClick}
        className={classes}
      >
        {words}
      </button>
    );
  }
  return (
    <span className={classes}>
      {label === undefined ? (
        words
      ) : (
        <>
          <span aria-hidden="true">{words}</span>
          <span className="sr-only">{label}</span>
        </>
      )}
    </span>
  );
}
