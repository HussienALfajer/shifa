// One item of the history (slice A-07-13; `A07History`; spec A-07 criteria 14, 46, 50): what it says,
// who recorded it and when, what the patient said and nobody confirmed marked apart, what was
// changed («سجل التعديل», read when asked) and what ended with its reason. Never a deletion.
import {
  Badge,
  Button,
  cn,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  SkeletonText,
  useToast,
} from '@shifa/ui';
import { type RefObject, useState } from 'react';
import { DEFAULT_ZONE } from '../../appointments/book/use-booking.ts';
import { fullDate, wallClock } from '../../appointments/time.ts';
import { useIsPhone } from '../../auth/media.ts';
import { type ClinicalText, dateOn, useClinicalText } from '../text.ts';
import { historyRefusal } from './editor.tsx';
import { flagMatters, type HistoryItem, readItem } from './model.ts';
import { type HistoryWrites, useRevisions } from './use-history-writes.ts';

const by = (text: ClinicalText, name: string | null) => name ?? text('historyFormer');

function Revisions({
  tenantId,
  patientId,
  item,
}: {
  tenantId: string;
  patientId: string;
  item: HistoryItem;
}) {
  const text = useClinicalText();
  const read = useRevisions(tenantId, patientId, item);
  if (read.isPending) return <SkeletonText lines={2} />;
  if (read.data === undefined)
    return (
      <p className="m-0 flex flex-wrap items-center gap-3 text-data">
        {text('historyRevisionsFailed')}
        <Button variant="secondary" size="sm" onClick={() => void read.refetch()}>
          {text('retry')}
        </Button>
      </p>
    );
  return (
    <ol
      data-testid="history-revisions"
      aria-label={text('historyRevisions')}
      className="m-0 flex list-none flex-col gap-2 rounded-control border border-border-default bg-bg-surface-raised p-3"
    >
      {read.data.revisions.map((revision, i) => {
        const said = readItem(text, item.type, revision);
        const words = [
          said.name,
          ...said.detail,
          ...(revision.flagged && flagMatters({ type: item.type, ...revision })
            ? [text('historyFlagged')]
            : []),
        ].join(' · ');
        return (
          <li key={revision.at} className="flex flex-col gap-1 text-data leading-body">
            <span className="break-words">
              {i === 0 ? (
                <>
                  <b className="font-semibold">{text('historyNow')}</b> {words}
                </>
              ) : (
                <>
                  <span className="sr-only">{text('historyBefore')} </span>
                  <s className="text-text-muted">{words}</s>
                </>
              )}
            </span>
            <span className="text-caption text-text-muted">
              {by(text, revision.byName)} {dateOn(revision.at, DEFAULT_ZONE)}{' '}
              {wallClock(revision.at, DEFAULT_ZONE)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Badges({ item }: { item: HistoryItem }) {
  const text = useClinicalText();
  return (
    <>
      {item.ended !== null && (
        <Badge tone="neutral" icon="x-circle">
          {text('historyGone')}
        </Badge>
      )}
      {item.ended === null && item.severity === 'severe' && (
        <Badge tone="outline" icon="warning">
          {text('severitySevere')}
        </Badge>
      )}
      {item.ended === null && item.flagged && flagMatters(item) && (
        <Badge tone="outline" icon="bell">
          {text('historyFlagged')}
        </Badge>
      )}
      {item.type === 'family' && <Badge tone="neutral">{text('historyFamily')}</Badge>}
      {item.type === 'social' && <Badge tone="neutral">{text('historySocial')}</Badge>}
      {item.source === 'self_reported' && (
        <Badge tone="outline" icon="user">
          {text('historySelfReported')}
        </Badge>
      )}
    </>
  );
}

/** Who recorded it, confirmed it, how often it was changed, and its other source. */
function useMeta(item: HistoryItem): string[] {
  const text = useClinicalText();
  const day = (at: string) => dateOn(at, DEFAULT_ZONE);
  const { ended, confirmed } = item;
  return [
    ...(ended === null
      ? []
      : [
          text('historyGoneSince', { date: fullDate(ended.on), reason: ended.reason }),
          text('historyGoneBy', { name: by(text, ended.byName) }),
        ]),
    // Only what the patient said is ever confirmed.
    item.source === 'self_reported' || confirmed !== null
      ? text('historySaid', { date: day(item.recordedAt) })
      : text('historyRecorded', {
          name: by(text, item.recordedByName),
          date: day(item.recordedAt),
        }),
    ...(confirmed === null
      ? []
      : [
          text('historyConfirmedBy', {
            name: by(text, confirmed.byName),
            date: day(confirmed.at),
          }),
        ]),
    ...(item.revisions === 0 ? [] : [text('historyChangedTimes', { count: item.revisions })]),
    ...item.alsoFrom.map((from) =>
      from.fileNumber === null
        ? text('historyAlso', { date: day(from.recordedAt) })
        : text('historyAlsoFile', {
            number: String(from.fileNumber),
            date: day(from.recordedAt),
          }),
    ),
  ];
}

export function ItemRow({
  tenantId,
  patientId,
  item,
  online,
  writes,
  marked,
  onEdit,
  onEnd,
}: {
  tenantId: string;
  patientId: string;
  item: HistoryItem;
  online: boolean;
  writes: HistoryWrites;
  /** Set on the item a chip led to. */
  marked: RefObject<HTMLLIElement | null> | null;
  onEdit: () => void;
  onEnd: () => void;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const phone = useIsPhone();
  const meta = useMeta(item);
  const [showing, setShowing] = useState(false);
  const [busy, setBusy] = useState(false);
  // A severe allergy that stands says so in its badge.
  const severe = item.ended === null && item.severity === 'severe';
  const { name, detail } = readItem(text, item.type, severe ? { ...item, severity: null } : item);
  const may = (action: string) => item.allowed.some((a) => a === action);
  const edits = may('edit_history');
  const said = item.source === 'self_reported';

  const run = async (write: () => ReturnType<HistoryWrites['confirm']>, done: string) => {
    setBusy(true);
    const result = await write();
    setBusy(false);
    if (result.kind === 'ok') toast.show({ type: 'success', title: done });
    else
      toast.show({
        type: 'error',
        title:
          result.kind === 'refused' && result.status === 409
            ? text('historyRowStale')
            : historyRefusal(text, result),
      });
  };
  const act = (value: string) => {
    if (value === 'edit') onEdit();
    if (value === 'end') onEnd();
    if (value === 'revisions') setShowing(!showing);
    if (value === 'flag')
      void run(
        () => writes.change(item, { flagged: !item.flagged }),
        text(item.flagged ? 'historyUnflaggedToast' : 'historyFlaggedToast', { name }),
      );
  };

  return (
    <li
      ref={marked}
      data-testid="history-item"
      data-item={item.id}
      tabIndex={marked === null ? undefined : -1}
      className={cn(
        'flex flex-col gap-2 border-t border-border-default py-3 first:border-t-0 last:pb-0',
        'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
      )}
    >
      <div
        className={cn(
          'flex flex-wrap items-start gap-x-3 gap-y-2',
          said &&
            item.ended === null &&
            'border-0 border-s-2 border-dashed border-s-border-strong ps-3',
        )}
      >
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col gap-1">
          <p
            className={cn(
              'm-0 text-data leading-body break-words',
              item.ended !== null && 'text-text-muted',
            )}
          >
            <bdi className="font-semibold whitespace-pre-wrap">{name}</bdi>
            {detail.map((part) => (
              <span key={part}>
                {' · '}
                <bdi>{part}</bdi>
              </span>
            ))}
          </p>
          <div className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
            <Badges item={item} />
            <span className="break-words">{meta.join(' · ')}</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {may('confirm_self_reported') && (
            <Button
              variant="secondary"
              size="sm"
              startIcon="check"
              loading={busy}
              disabled={!online}
              aria-label={text('historyConfirmOf', { name })}
              onClick={() =>
                run(() => writes.confirm(item), text('historyConfirmedToast', { name }))
              }
            >
              {text('historyConfirm')}
            </Button>
          )}
          {(edits || may('end_history') || item.revisions > 0) && (
            <Menu presentation={phone ? 'sheet' : 'popover'} onAction={act}>
              <MenuTrigger
                icon="dots"
                variant="ghost"
                aria-label={text('historyMenu', { name })}
                disabled={busy}
              />
              <MenuContent title={name} closeLabel={text('close')}>
                {edits && (
                  <MenuItem value="edit" icon="pencil" disabled={!online}>
                    {text('historyEdit')}
                  </MenuItem>
                )}
                {edits && flagMatters(item) && (
                  <MenuItem value="flag" icon="bell" disabled={!online}>
                    {text(item.flagged ? 'historyUnflagIt' : 'historyFlagIt')}
                  </MenuItem>
                )}
                {item.revisions > 0 && (
                  <MenuItem value="revisions" icon="clock">
                    {text(showing ? 'historyRevisionsHide' : 'historyRevisions')}
                  </MenuItem>
                )}
                {may('end_history') && <MenuSeparator />}
                {may('end_history') && (
                  <MenuItem value="end" icon="x-circle" disabled={!online}>
                    {text('historyEndIt')}
                  </MenuItem>
                )}
              </MenuContent>
            </Menu>
          )}
        </div>
      </div>
      {showing && item.revisions > 0 && (
        <Revisions tenantId={tenantId} patientId={patientId} item={item} />
      )}
    </li>
  );
}
