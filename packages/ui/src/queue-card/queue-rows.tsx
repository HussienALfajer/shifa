// The rows of QueueCard (A-05-01, sheet A05SheetQueueCard): a waiting patient with its marks,
// expected time and menu; a booked patient with «حضر» or the undo of a no-show.
import { Badge, type BadgeTone } from '../badge/badge.tsx';
import { Button } from '../button/button.tsx';
import { cn } from '../lib/cn.ts';
import { toWesternDigits } from '../lib/digits.ts';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '../menu/menu.tsx';
import type {
  QueueBookedEntry,
  QueueMark,
  QueueRowAction,
  QueueVitals,
  QueueWaitingEntry,
} from './types.ts';
import type { QueueCardWords } from './words.ts';

const LONG_WAIT = 45;

const MARK_TONE: Record<QueueMark['kind'], BadgeTone> = {
  urgent: 'danger',
  'walk-in': 'neutral',
  'over-capacity': 'warning',
  late: 'warning',
  'no-shows': 'neutral',
  'pending-sync': 'info',
  'long-wait': 'warning',
  'no-show': 'queue-no-show',
  'cancel-requested': 'warning',
  'unclear-reply': 'info',
  'confirmed-whatsapp': 'success',
  'self-arrived': 'info',
  online: 'outline',
  similar: 'warning',
  'awaiting-approval': 'info',
};

const ROW_ACTIONS: readonly QueueRowAction[] = ['call', 'urgent', 'move', 'skip', 'ticket'];
const ROW_ICON = {
  call: 'bell',
  urgent: 'warning',
  move: 'caret-up',
  skip: 'caret-down',
  ticket: 'printer',
  'no-show': 'x-circle',
} as const satisfies Record<QueueRowAction, string>;

export const SECTION =
  'flex items-center gap-2 border-t border-border-default bg-bg-surface-raised px-4 py-2 text-caption font-semibold text-text-muted';
const ROW = cn(
  'flex min-h-(--shifa-size-row) items-center gap-3 border-t border-border-default py-2 ps-4 pe-3 first:border-t-0',
  'in-data-[density=compact]:min-h-(--shifa-size-control-md) in-data-[density=compact]:py-1',
);
const PILL =
  'inline-flex h-(--shifa-size-control-sm) w-(--shifa-size-control-md) shrink-0 items-center justify-center rounded-full text-data tabular-nums';

export const asText = (n: string | number) => toWesternDigits(String(n));

/** The marks a row shows: its own, then the long wait the card adds. */
function marksOf(entry: {
  marks?: readonly QueueMark[] | undefined;
  waitedMinutes?: number | undefined;
}) {
  const marks = [...(entry.marks ?? [])];
  const waited = entry.waitedMinutes;
  if (waited !== undefined && waited >= LONG_WAIT && !marks.some((m) => m.kind === 'long-wait')) {
    marks.push({ kind: 'long-wait', minutes: waited });
  }
  return marks;
}

function Sub({
  bits,
  marks,
  words,
}: {
  bits: readonly (string | undefined)[];
  marks: readonly QueueMark[];
  words: QueueCardWords;
}) {
  const texts = bits.filter((b): b is string => b !== undefined && b !== '');
  if (texts.length === 0 && marks.length === 0) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-text-muted">
      {texts.map((t) => (
        <span key={t}>{t}</span>
      ))}
      {marks.map((m) => (
        <Badge
          key={`${m.kind}-${words.mark(m)}`}
          tone={MARK_TONE[m.kind]}
          {...(m.kind === 'self-arrived' ? { icon: 'check' as const } : {})}
        >
          {words.mark(m)}
        </Badge>
      ))}
    </span>
  );
}

/** «العلامات الحيوية» of one patient, with «قيست العلامات» once a set is taken. */
export function VitalsPress({
  vitals,
  name,
  words,
  onPress,
}: {
  vitals: QueueVitals;
  name: string;
  words: QueueCardWords;
  onPress: () => void;
}) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        startIcon="heart-organ"
        aria-label={words.vitalsFor(name)}
        onClick={onPress}
      >
        {words.vitals}
      </Button>
      {vitals === 'taken' && (
        <Badge tone="success" icon="check">
          {words.vitalsTaken}
        </Badge>
      )}
    </span>
  );
}

export function WaitingRow({
  entry,
  first,
  words,
  actions,
  onRowAction,
  onNotHere,
  onVitals,
}: {
  onNotHere?: ((id: string) => void) | undefined;
  onVitals?: ((id: string) => void) | undefined;
  entry: QueueWaitingEntry;
  first: boolean;
  words: QueueCardWords;
  actions: boolean;
  onRowAction?: ((action: QueueRowAction, id: string) => void) | undefined;
}) {
  const marks = marksOf(entry);
  const urgent = marks.some((m) => m.kind === 'urgent');
  const n = asText(entry.number);
  const labels = words.row(n);
  return (
    <li
      data-first={first || undefined}
      data-urgent={urgent || undefined}
      className={cn(
        ROW,
        entry.vitals !== undefined && 'flex-wrap gap-y-1',
        first && 'bg-selection-subtle',
        urgent && 'border-s-4 border-s-status-danger-border ps-3',
      )}
    >
      <span
        role="img"
        data-slot="queue-number"
        aria-label={words.number(n)}
        className={cn(PILL, 'bg-queue-waiting-bg font-bold text-queue-waiting-fg')}
      >
        {n}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <strong className="truncate text-data font-semibold">{entry.name}</strong>
        <Sub bits={[entry.file, entry.type, entry.arrival]} marks={marks} words={words} />
        {actions && onNotHere !== undefined && marks.some((m) => m.kind === 'self-arrived') && (
          <Button
            variant="secondary"
            size="sm"
            className="self-start"
            aria-label={words.notHereFor(entry.name)}
            onClick={() => {
              onNotHere(entry.id);
            }}
          >
            {words.notHere}
          </Button>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {entry.eta !== undefined && (
          <span className="flex flex-col items-end text-caption text-text-muted">
            <b dir="ltr" className="text-data font-semibold text-text-default tabular-nums">
              ~{entry.eta}
            </b>
            <span>{first ? words.first : words.expected}</span>
          </span>
        )}
        {actions && (
          <Menu
            onAction={(value) => {
              onRowAction?.(value as QueueRowAction, entry.id);
            }}
          >
            <MenuTrigger
              icon="dots"
              variant="ghost"
              size="sm"
              aria-label={words.rowMenu(entry.name)}
            />
            <MenuContent title={entry.name}>
              {ROW_ACTIONS.map((a) => (
                <MenuItem key={a} value={a} icon={ROW_ICON[a]}>
                  {labels[a]}
                </MenuItem>
              ))}
              <MenuSeparator />
              <MenuItem value="no-show" icon={ROW_ICON['no-show']} danger>
                {labels['no-show']}
              </MenuItem>
            </MenuContent>
          </Menu>
        )}
      </span>
      {entry.vitals !== undefined && (
        // A line of its own under the name: beside the time and the menu a narrow card has no room.
        <span className="flex basis-full items-center gap-3">
          <span aria-hidden="true" className="w-(--shifa-size-control-md) shrink-0" />
          <VitalsPress
            vitals={entry.vitals}
            name={entry.name}
            words={words}
            onPress={() => onVitals?.(entry.id)}
          />
        </span>
      )}
    </li>
  );
}

export function BookedRow({
  entry,
  words,
  readOnly,
  onArrive,
  onUndoNoShow,
}: {
  entry: QueueBookedEntry;
  words: QueueCardWords;
  readOnly: boolean;
  onArrive?: ((id: string) => void) | undefined;
  onUndoNoShow?: ((id: string) => void) | undefined;
}) {
  const noShow = entry.noShow !== undefined;
  const marks: QueueMark[] = [...(entry.marks ?? [])];
  if (noShow && !marks.some((m) => m.kind === 'no-show')) {
    marks.push({ kind: 'no-show', auto: entry.noShow?.auto });
  }
  // The server refuses to receive someone whose booking the clinic did not accept yet.
  const asked = marks.some((m) => m.kind === 'awaiting-approval');
  return (
    <li className={ROW}>
      <span
        role="img"
        data-slot="queue-number"
        aria-label={[
          noShow ? words.noShowNumber : undefined,
          entry.number === undefined ? undefined : words.number(asText(entry.number)),
          words.apptAt(entry.time),
        ]
          .filter((part) => part !== undefined)
          .join(' · ')}
        className={cn(
          PILL,
          'font-medium',
          noShow
            ? 'bg-queue-no-show-bg text-queue-no-show-fg'
            : 'bg-queue-booked-bg text-queue-booked-fg',
        )}
      >
        {asText(entry.number ?? entry.time)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <strong className="truncate text-data font-semibold">{entry.name}</strong>
        <Sub bits={[entry.file, entry.type]} marks={marks} words={words} />
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {readOnly || asked ? (
          <b className="text-data font-semibold tabular-nums">{entry.time}</b>
        ) : noShow ? (
          <Button
            variant="ghost"
            size="sm"
            aria-label={words.undoFor(entry.name)}
            onClick={() => onUndoNoShow?.(entry.id)}
          >
            {words.undo}
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            startIcon="check"
            aria-label={words.arriveFor(entry.name)}
            onClick={() => onArrive?.(entry.id)}
          >
            {words.arrive}
          </Button>
        )}
      </span>
    </li>
  );
}
