// A question with one answer that acts and one that leaves (slice B-02-03; design/screens/dental-plans). What
// acts stays in sight while a long question scrolls; while an answer is on its way nothing closes it.
import { Button, cn, Dialog, DialogActions, DialogContent, Icon, type IconName } from '@shifa/ui';
import type { ReactNode } from 'react';

export function Ask({
  title,
  about,
  wide = false,
  ok,
  off = false,
  danger = false,
  busy = false,
  icon,
  onOk,
  no,
  noBusy = false,
  okBusy = false,
  startsOn,
  onNo,
  onClose,
  text,
  children,
}: {
  title: string;
  about?: string | undefined;
  wide?: boolean;
  /** None: only to be read. */
  ok?: string | undefined;
  off?: boolean;
  danger?: boolean;
  busy?: boolean;
  icon?: IconName | undefined;
  onOk?: () => void;
  no?: string | undefined;
  /** `no` is on its way to the server. */
  noBusy?: boolean;
  /** Whether `ok` may be offered is still being read; the rest can be answered. */
  okBusy?: boolean;
  /** `close`: what is written here is not asked first. */
  startsOn?: 'field' | 'close';
  /** What `no` does, where it is an answer too; closing is then only «×». */
  onNo?: (() => void) | undefined;
  onClose: () => void;
  text: (key: 'close' | 'cancel') => string;
  children?: ReactNode;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy && !noBusy) onClose();
      }}
    >
      <DialogContent
        title={title}
        description={about}
        closeLabel={text('close')}
        startsOn={startsOn}
        // A long question scrolls; nothing in it is pressed flat to fit, and what gets the focus stops
        // above the answers.
        className={cn(
          '*:shrink-0 scroll-pb-(--shifa-width-24)',
          wide && 'w-(--shifa-size-command)',
        )}
      >
        {children}
        <DialogActions className="sticky -mx-2 px-2 -bottom-(--shifa-inset-surface) -mt-3 -mb-(--shifa-inset-surface) bg-bg-surface pt-3 pb-(--shifa-inset-surface)">
          <Button variant="ghost" disabled={busy} loading={noBusy} onClick={onNo ?? onClose}>
            {no ?? text('cancel')}
          </Button>
          {ok !== undefined && (
            <Button
              variant={danger ? 'danger' : 'primary'}
              disabled={off || noBusy}
              loading={busy || okBusy}
              {...(icon === undefined ? {} : { startIcon: icon })}
              onClick={onOk}
            >
              {ok}
            </Button>
          )}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

/** A quiet line with its icon, under what it explains. */
export function Line({
  icon,
  good = false,
  children,
}: {
  icon: IconName;
  /** It is as it should be. */
  good?: boolean;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        'm-0 flex gap-2 text-caption leading-body',
        good ? 'text-status-success-fg' : 'text-text-muted',
      )}
    >
      <Icon name={icon} className="mt-0.5 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Names and amounts, one under the other; the last one is what comes out, or those named so. */
export function Pairs({
  rows,
}: {
  rows: readonly (readonly [name: string, value: string, isSum?: boolean])[];
}) {
  const named = rows.some(([, , isSum]) => isSum !== undefined);
  return (
    <dl className="m-0 flex flex-col gap-2">
      {rows.map(([name, value, isSum], at) => (
        <div
          key={name}
          className={cn(
            'flex justify-between gap-3',
            (named ? isSum === true : at === rows.length - 1) &&
              'border-t border-border-default pt-2 font-semibold',
          )}
        >
          <dt>{name}</dt>
          <dd className="m-0 tabular-nums">
            <bdi>{value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Rows with a line between them, in a dialog. */
export const ROWS = 'm-0 flex list-none flex-col p-0';
export const ROW =
  'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-border-default py-3 first:border-t-0';
/** Two fields beside each other where there is room. */
export const PAIR = 'grid grid-cols-1 items-start gap-4 md:grid-cols-2';
