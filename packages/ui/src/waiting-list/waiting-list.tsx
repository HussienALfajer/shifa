// Waiting list «ما ينتظر» (A-13-03), as the owner approved the sheet on 2026-12-26 ("Shifa Screens ·
// Clinic web", page "Proposals", A13SheetComponents): one row for each thing that waits, with its name,
// a small line, how many, and the page that lists them. A thing that waits in several branches opens in
// place and names them. Nothing waiting, or nothing to show, is a WaitingNote in the same frame.
import { type ReactNode, useId, useState } from 'react';
import { Icon, type IconName } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { OPEN_ROW, OpenRow, type Opens } from './open-row.tsx';

export interface WaitingListPlace extends Opens {
  key: string;
  name: string;
  /** How many there; ready to read. */
  count: string;
}

export interface WaitingListItem extends Opens {
  key: string;
  /** Left out where the rows are of one kind (the branches of a question). */
  icon?: IconName | undefined;
  name: string;
  /** The small line: where, and since when. */
  detail?: string | undefined;
  /** How many, ready to read; without one the row is one thing («صندوقك ما زال مفتوحًا»). */
  count?: string | undefined;
  /** Where it waits, when in more than one place: the row then opens in place. */
  places?: readonly WaitingListPlace[] | undefined;
}

export interface WaitingListProps {
  /** What the list is, for screen readers («ينتظرك»). */
  'aria-label': string;
  items: readonly WaitingListItem[];
  className?: string | undefined;
}

export const WAITING_FRAME =
  'overflow-hidden rounded-surface border border-border-default bg-bg-surface font-ui text-text-default';
const COUNT =
  'min-w-(--shifa-space-8) shrink-0 text-end text-heading-sm leading-heading font-semibold tabular-nums';

function Words({ item }: { item: WaitingListItem }) {
  return (
    <>
      {item.icon !== undefined && <Icon name={item.icon} size="md" />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium wrap-anywhere">{item.name}</span>
        {item.detail !== undefined && (
          <span className="text-caption leading-body text-text-muted wrap-anywhere tabular-nums">
            {item.detail}
          </span>
        )}
      </span>
      {item.count !== undefined && <span className={COUNT}>{item.count}</span>}
    </>
  );
}

function Spread({ item, places }: { item: WaitingListItem; places: readonly WaitingListPlace[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button
        type="button"
        data-slot="open-row"
        className={OPEN_ROW}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen((o) => !o);
        }}
      >
        <Words item={item} />
        <Icon name={open ? 'caret-up' : 'caret-down'} size="sm" />
      </button>
      <ul
        id={id}
        hidden={!open}
        aria-label={item.name}
        className="m-0 list-none border-t border-border-default bg-bg-surface-raised p-0"
      >
        {places.map(({ key, name, count, ...opens }) => (
          <li key={key}>
            <OpenRow {...opens} className="min-h-(--shifa-size-control-lg)">
              {/* Under the name of the row above, past its icon. */}
              {item.icon !== undefined && (
                <span aria-hidden="true" className="w-(--shifa-size-icon-md) shrink-0" />
              )}
              <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
              <span className={cn(COUNT, 'text-body leading-body')}>{count}</span>
              <Icon name="caret-forward" size="sm" />
            </OpenRow>
          </li>
        ))}
      </ul>
    </>
  );
}

export function WaitingList({ items, className, ...props }: WaitingListProps) {
  return (
    <ul
      aria-label={props['aria-label']}
      data-slot="waiting-list"
      className={cn('m-0 flex list-none flex-col p-0', WAITING_FRAME, className)}
    >
      {items.map((item) => (
        <li key={item.key} className="border-t border-border-default first:border-t-0">
          {item.places !== undefined && item.places.length > 0 ? (
            <Spread item={item} places={item.places} />
          ) : (
            <OpenRow href={item.href} onOpen={item.onOpen}>
              <Words item={item} />
              <Icon name="caret-forward" size="sm" />
            </OpenRow>
          )}
        </li>
      ))}
    </ul>
  );
}

export interface WaitingNoteProps {
  icon: IconName;
  /** «لا شيء ينتظرك الآن», or why there is nothing to show. */
  children: ReactNode;
  /** At most one button. */
  action?: ReactNode;
  className?: string | undefined;
}

/** One quiet line in the list's place: nothing waits, or it can not be read now. */
export function WaitingNote({ icon, children, action, className }: WaitingNoteProps) {
  return (
    <div
      data-slot="waiting-note"
      className={cn(
        'flex flex-wrap items-center gap-3 p-4 text-body leading-body text-text-muted',
        WAITING_FRAME,
        'text-text-muted',
        className,
      )}
    >
      <Icon name={icon} size="md" />
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  );
}
