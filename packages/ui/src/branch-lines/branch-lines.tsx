// Branch lines (A-13-03), as drawn on the approved home page (owner, 2026-12-26, "Shifa Screens ·
// Clinic web", A13Home): the day of each branch on one line, a button that goes to that branch. On a
// phone the name takes its own line and each figure says what it is. Where nothing may be switched the
// lines are plain rows.
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { WAITING_FRAME } from '../waiting-list/waiting-list.tsx';

export interface BranchLine {
  key: string;
  name: string;
  /** Two figures, ready to read, in the order of `heads`; or one sentence in their place. */
  figures: readonly [string, string] | string;
  /** What its own two figures are, where the lines are not of one kind; `heads.figures` is then empty. */
  labels?: readonly [string, string] | undefined;
  /** What waits there; ready to read. */
  waiting: string;
  /** Goes to the branch; without it the line is plain text. */
  onOpen?: (() => void) | undefined;
}

export interface BranchLinesProps {
  /** What the lines are, for screen readers («الفروع»). */
  'aria-label': string;
  /** The heads of the columns: the branch, the two figures and what waits. */
  heads: { name: string; figures: readonly [string, string]; waiting: string };
  /** The short name of the last figure where there are no columns («تنتظرك»). */
  waitingShort: string;
  lines: readonly BranchLine[];
  className?: string | undefined;
}

const LINE = 'flex w-full items-center gap-3 px-4 py-2';
/** The name twice as wide as each figure; on a phone alone on its line. */
const CELLS =
  'grid min-w-0 flex-1 items-center gap-3 md:grid-cols-5 max-md:grid-cols-3 max-md:gap-x-2 max-md:gap-y-1';
const NAME = 'md:col-span-2 max-md:col-span-3';
const ROW = cn(
  LINE,
  'min-h-(--shifa-size-row) border-0 bg-transparent text-start font-ui text-body leading-body text-text-default max-md:py-3',
);
const CARET = 'inline-flex w-(--shifa-size-icon-md) shrink-0 justify-center';

/** «في الانتظار: 6»; the words are under the column's head on a wide page, and still read there. */
function Part({ label, value, said = false }: { label: string; value: string; said?: boolean }) {
  return (
    <span className="tabular-nums max-md:whitespace-nowrap">
      <span
        className={cn('text-caption text-text-muted', !said && 'md:sr-only')}
      >{`${label}: `}</span>
      {value}
    </span>
  );
}

export function BranchLines({ heads, waitingShort, lines, className, ...props }: BranchLinesProps) {
  return (
    <div data-slot="branch-lines" className={cn(WAITING_FRAME, className)}>
      <div
        aria-hidden="true"
        className={cn(
          LINE,
          'bg-bg-surface-raised text-caption leading-body text-text-muted max-md:hidden',
        )}
      >
        <span className={CELLS}>
          <span className={NAME}>{heads.name}</span>
          <span>{heads.figures[0]}</span>
          <span>{heads.figures[1]}</span>
          <span>{heads.waiting}</span>
        </span>
        <span className={CARET} />
      </div>
      <ul aria-label={props['aria-label']} className="m-0 list-none p-0">
        {lines.map(({ key, name, figures, labels, waiting, onOpen }) => {
          const said = labels !== undefined;
          const [one, two] = labels ?? heads.figures;
          const inside = (
            <>
              <span className={CELLS}>
                <span className={cn(NAME, 'font-medium wrap-anywhere')}>{name}</span>
                {typeof figures === 'string' ? (
                  <span className="col-span-2 text-data leading-body text-text-muted">
                    {figures}
                  </span>
                ) : (
                  <>
                    <Part label={one} value={figures[0]} said={said} />
                    <Part label={two} value={figures[1]} said={said} />
                  </>
                )}
                <Part label={waitingShort} value={waiting} />
              </span>
              <span className={CARET}>
                {onOpen !== undefined && <Icon name="caret-forward" size="sm" />}
              </span>
            </>
          );
          return (
            <li key={key} className="border-t border-border-default max-md:first:border-t-0">
              {onOpen === undefined ? (
                <div className={ROW}>{inside}</div>
              ) : (
                <button
                  type="button"
                  className={cn(
                    ROW,
                    'cursor-pointer outline-none transition-colors duration-(--shifa-motion-duration-fast) motion-reduce:transition-none hover:bg-selection-subtle',
                    'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-border-focus',
                  )}
                  onClick={onOpen}
                >
                  {inside}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
