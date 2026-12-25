// Search today's patients on the board (slice A-05-11; improvement 3; contract row «Search today's
// patients»): name words, the last phone digits or a file number, sent in a POST body after a short
// pause (never in a URL); each result with its doctor, status, masked phone and «حضر» when it may
// arrive. The text lives in component state only.
import { Badge, Button, Input } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { QUEUE_LIMITS, type QueueSearchItem, type QueueWrites } from './data.ts';
import { STATUS_WORD, useQueueText } from './text.ts';

const PAUSE_MS = 300;
/** The API's shortest name search. */
const NAME_MIN = 2;

export function QueueSearch({
  branchId,
  writes,
  onArrive,
  isBusy,
}: {
  branchId: string;
  /** `POST /queue/search`, or offline the device's store (A-05-13). */
  writes: Pick<QueueWrites, 'search'>;
  onArrive: (item: QueueSearchItem) => void;
  /** A press in flight on the item's card: its «حضر» waits (a double press arrives twice). */
  isBusy: (item: QueueSearchItem) => boolean;
}) {
  const text = useQueueText();
  const [term, setTerm] = useState('');
  const [items, setItems] = useState<QueueSearchItem[] | null>(null);
  const [short, setShort] = useState(false);
  const asked = useRef(0);

  useEffect(() => {
    const trimmed = term.trim();
    // One letter of a name is too short (the API's `too_short` speaks of phone digits here).
    if (trimmed === '' || (trimmed.length < NAME_MIN && !/\d/.test(trimmed))) {
      setItems(null);
      setShort(false);
      return;
    }
    const ask = ++asked.current;
    const timer = setTimeout(() => {
      void writes.search(branchId, trimmed).then((result) => {
        if (ask !== asked.current) return;
        if (result.kind === 'ok') {
          setShort(false);
          setItems(result.value.items);
        } else {
          setItems(null);
          setShort(result.kind === 'refused' && result.reasons.includes('too_short'));
        }
      });
    }, PAUSE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [term, branchId, writes]);

  return (
    <div data-testid="queue-search" className="flex flex-col gap-2">
      <Input
        type="search"
        label={text('searchLabel')}
        hint={short ? undefined : text('searchHint', { count: QUEUE_LIMITS.searchPhoneDigitsMin })}
        error={
          short ? text('searchShort', { count: QUEUE_LIMITS.searchPhoneDigitsMin }) : undefined
        }
        startIcon="magnifying-glass"
        dir="auto"
        autoComplete="off"
        value={term}
        onValueChange={setTerm}
      />
      {items !== null && (
        <ul
          data-testid="queue-search-results"
          aria-label={text('searchResults')}
          className="m-0 flex list-none flex-col rounded-surface border border-border-default bg-bg-surface p-0"
        >
          {items.length === 0 && (
            <li className="p-3 text-data text-text-muted">{text('searchNone')}</li>
          )}
          {items.map((item) => (
            <li
              key={item.appointmentId}
              className="flex items-center gap-3 border-t border-border-default px-3 py-2 first:border-t-0"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <strong className="truncate text-data font-semibold">
                  {item.patient.displayName}
                </strong>
                <span className="text-caption text-text-muted">
                  {[
                    text('fileNumber', { number: item.patient.fileNumber }),
                    item.doctor.name,
                    item.phoneMasked,
                  ]
                    .filter((part): part is string => part !== null && part !== '')
                    .join(' · ')}
                </span>
              </span>
              {item.actions.arrive && item.approval === null ? (
                <Button
                  variant="secondary"
                  size="sm"
                  startIcon="check"
                  loading={isBusy(item)}
                  aria-label={text('arriveFor', { name: item.patient.displayName })}
                  onClick={() => {
                    onArrive(item);
                  }}
                >
                  {text('arrive')}
                </Button>
              ) : (
                <Badge tone="neutral">{text(STATUS_WORD[item.status])}</Badge>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
