// «التاريخ المرضي» of «ملف المريض» (slice A-07-13; `A07History`; spec A-07 criteria 14, 49–51): a card
// per type, «لا حساسية معروفة», «راجعتُه اليوم», and the editors for the doctor and the assistant;
// read only for the rest and without a connection. A chip of the header leads to its item.
import {
  Badge,
  Button,
  Callout,
  EmptyState,
  SkeletonGroup,
  SkeletonText,
  useToast,
} from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { fullDate } from '../../appointments/time.ts';
import type { PatientHistory } from '../chart/data.ts';
import type { ChartRecord } from '../chart/use-chart-record.ts';
import { Nothing, Panel } from '../panel.tsx';
import { useClinicalText } from '../text.ts';
import { HistoryEditor, historyRefusal } from './editor.tsx';
import { EndDialog } from './end-dialog.tsx';
import { ItemRow } from './item-row.tsx';
import { CARDS, type HistoryCard, type HistoryItem } from './model.ts';
import { type HistoryWrites, useHistoryWrites } from './use-history-writes.ts';

/** What a chip led to: an item, or the allergies when none was ever recorded. */
export interface HistoryTarget {
  itemId: string | null;
}

type Open =
  | { kind: 'edit'; card: HistoryCard; itemId: string | null }
  | { kind: 'end'; itemId: string };

function ReviewLine({
  history,
  online,
  writes,
}: {
  history: PatientHistory;
  online: boolean;
  writes: HistoryWrites;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { reviewed } = history;
  const review = async () => {
    setBusy(true);
    const result = await writes.reviewed();
    setBusy(false);
    toast.show(
      result.kind === 'ok'
        ? { type: 'success', title: text('historyReviewedToast') }
        : { type: 'error', title: historyRefusal(text, result) },
    );
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span data-testid="history-reviewed" className="min-w-0 flex-1 text-caption text-text-muted">
        {reviewed === null
          ? text('historyNotReviewed')
          : reviewed.byName === null
            ? text('historyReviewedOn', { date: fullDate(reviewed.on) })
            : text('historyReviewedBy', { name: reviewed.byName, date: fullDate(reviewed.on) })}
      </span>
      {history.allowed.includes('mark_reviewed') && (
        <Button
          variant="secondary"
          size="sm"
          startIcon="check"
          loading={busy}
          disabled={!online}
          onClick={review}
        >
          {text('historyReview')}
        </Button>
      )}
    </div>
  );
}

function NoKnownAllergy({
  history,
  edits,
  online,
  writes,
}: {
  history: PatientHistory;
  edits: boolean;
  online: boolean;
  writes: HistoryWrites;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { noKnownAllergy } = history;
  if (noKnownAllergy !== null)
    return (
      <p className="m-0 flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
        <Badge tone="success">{text('allergiesNone')}</Badge>
        {noKnownAllergy.byName === null
          ? text('historyNoneSince', { date: fullDate(noKnownAllergy.since) })
          : text('historyNoneBy', {
              name: noKnownAllergy.byName,
              date: fullDate(noKnownAllergy.since),
            })}
      </p>
    );
  if (!edits) return <Nothing>{text('allergiesNotRecorded')}</Nothing>;
  const state = async () => {
    setBusy(true);
    const result = await writes.noKnownAllergy();
    setBusy(false);
    toast.show(
      result.kind === 'ok'
        ? { type: 'success', title: text('historyNoneToast') }
        : {
            type: 'error',
            title:
              result.kind === 'refused' && result.code === 'allergies_recorded'
                ? text('historyNoneRefused')
                : historyRefusal(text, result),
          },
    );
  };
  return (
    <div className="flex flex-col items-start gap-3">
      <Nothing>{text('historyAllergyNone')}</Nothing>
      <Button
        variant="secondary"
        size="sm"
        startIcon="check"
        loading={busy}
        disabled={!online}
        onClick={state}
      >
        {text('allergiesNone')}
      </Button>
    </div>
  );
}

export function HistoryTab({
  tenantId,
  patientId,
  sex,
  record,
  target,
}: {
  tenantId: string;
  patientId: string;
  sex: 'male' | 'female';
  record: ChartRecord;
  target: HistoryTarget | null;
}) {
  const text = useClinicalText();
  const online = useOnline();
  const { history: read, changed } = record;
  const history = read.data;
  const [open, setOpen] = useState<Open | null>(null);
  const writes = useHistoryWrites({
    tenantId,
    patientId,
    onChanged: changed,
    reread: () => void read.refetch(),
  });
  const markedItem = useRef<HTMLLIElement>(null);
  const allergies = useRef<HTMLDivElement>(null);
  const ready = history !== undefined;
  useEffect(() => {
    if (!ready || target === null) return;
    const place = target.itemId === null ? allergies.current : markedItem.current;
    place?.scrollIntoView({ block: 'center' });
    place?.focus({ preventScroll: true });
  }, [ready, target]);

  if (read.isPending)
    return (
      <SkeletonGroup label={text('historyLoading')}>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <SkeletonText lines={5} />
          <SkeletonText lines={5} />
        </div>
      </SkeletonGroup>
    );
  if (history === undefined)
    return (
      <Panel title={text('chartTabHistory')} data-testid="record-failed">
        <EmptyState
          icon="warning"
          title={text('historyLoadFailedTitle')}
          description={text('historyLoadFailedText')}
          actions={
            <Button variant="primary" loading={read.isFetching} onClick={() => void read.refetch()}>
              {text('retry')}
            </Button>
          }
        />
      </Panel>
    );

  const edits = history.allowed.includes('edit_history');
  const find = (id: string | null): HistoryItem | null =>
    history.items.find((i) => i.id === id) ?? null;
  const ending = open?.kind === 'end' ? find(open.itemId) : null;
  // A man's chart shows «الحمل» only when something was recorded there.
  const cards = CARDS.filter(
    (c) =>
      c.id !== 'pregnancy' || sex === 'female' || history.items.some((i) => i.type === 'pregnancy'),
  );

  return (
    <div data-testid="history" className="flex flex-col gap-5">
      <ReviewLine history={history} online={online} writes={writes} />
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('historyOffline')}
        </Callout>
      )}
      {read.isError && (
        <Callout
          tone="warning"
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={read.isFetching}
              onClick={() => void read.refetch()}
            >
              {text('retry')}
            </Button>
          }
        >
          {text('historyOldText')}
        </Callout>
      )}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {cards.map((card) => {
          const items = history.items.filter((i) => card.types.some((t) => t === i.type));
          const active = items.some((i) => i.ended === null);
          const isAllergy = card.id === 'allergy';
          return (
            <div
              key={card.id}
              {...(isAllergy ? { ref: allergies, tabIndex: -1 } : {})}
              className="min-w-0 rounded-card outline-none"
            >
              <Panel
                data-testid={`history-${card.id}`}
                title={text(card.title)}
                caption={text(card.caption)}
                action={
                  edits && (
                    <Button
                      variant="ghost"
                      size="sm"
                      startIcon="plus"
                      disabled={!online}
                      aria-label={text(card.add)}
                      onClick={() => {
                        setOpen({ kind: 'edit', card, itemId: null });
                      }}
                    >
                      {text('historyAdd')}
                    </Button>
                  )
                }
              >
                {isAllergy && !active && (
                  <NoKnownAllergy history={history} edits={edits} online={online} writes={writes} />
                )}
                {!isAllergy && items.length === 0 && <Nothing>{text(card.none)}</Nothing>}
                {items.length > 0 && (
                  <ul className="m-0 flex list-none flex-col p-0">
                    {items.map((item) => (
                      <ItemRow
                        key={item.id}
                        tenantId={tenantId}
                        patientId={patientId}
                        item={item}
                        online={online}
                        writes={writes}
                        marked={target?.itemId === item.id ? markedItem : null}
                        onEdit={() => {
                          setOpen({ kind: 'edit', card, itemId: item.id });
                        }}
                        onEnd={() => {
                          setOpen({ kind: 'end', itemId: item.id });
                        }}
                      />
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          );
        })}
      </div>
      {open?.kind === 'edit' && (
        <HistoryEditor
          tenantId={tenantId}
          card={open.card}
          item={find(open.itemId)}
          noKnownAllergy={history.noKnownAllergy !== null}
          writes={writes}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
      {ending !== null && (
        <EndDialog
          item={ending}
          writes={writes}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}
