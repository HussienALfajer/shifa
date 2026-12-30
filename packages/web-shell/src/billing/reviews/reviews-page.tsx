// «حسابات تحتاج مراجعة» (slice B-02-08; spec B-02b criterion 9; design/screens/dental-plans/review,
// review-desk, review-none): a tab of «الحسابات» for who charges. Every row stays until someone ends it.
import { Button, Callout, Card, EmptyState } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { GiveBack, handedBack } from '../../clinical/charging/stop-done.tsx';
import { useChargingText } from '../../clinical/charging/words.ts';
import { usePlanWords } from '../../clinical/plans/place.ts';
import type { Said } from '../../clinical/plans/said.tsx';
import { PageDenied, PageFailed, PageLoading } from '../../clinical/printing/page-parts.tsx';
import { holds } from '../../patients/data.ts';
import { accountAccess } from '../account-data.ts';
import { useBillingContext } from '../data.ts';
import { BillingFrame, type BillingPlace } from '../frame.tsx';
import { InvoiceDrawer } from '../invoice/drawer.tsx';
import {
  type Ending,
  opensReviews,
  type ReviewDone,
  type ReviewEnded,
  type ReviewRow,
  useEnding,
  useReviews,
} from './data.ts';
import { type DialogProps, LeaveDialog, PriceDialog, ReduceDialog } from './dialogs.tsx';
import { type Act, Row } from './review-row.tsx';
import { type ReviewWords, reviewRefused, whatOf } from './words.ts';

type Notice =
  | { readonly kind: 'done'; readonly row: ReviewRow; readonly done: ReviewDone; reason: string }
  | { readonly kind: 'first'; readonly row: ReviewRow; readonly ended: ReviewEnded }
  | { readonly kind: 'gone'; readonly row: ReviewRow }
  | { readonly kind: 'refused'; readonly said: Said };

/** The words of a row are of its patient. */
function useWordsOf(row: ReviewRow | undefined): ReviewWords {
  const sex = row?.patient.sex === 'female' ? 'female' : 'male';
  return { text: useChargingText(sex), plans: usePlanWords({ sex }) };
}

function DoneNotice({
  notice: { row, done, reason },
  place,
  onOpen,
}: {
  notice: Extract<Notice, { kind: 'done' }>;
  place: BillingPlace;
  onOpen: (invoiceId: string) => void;
}) {
  const words = useWordsOf(row);
  const { text, plans } = words;
  const { money } = plans;
  const context = useBillingContext(place.tenantId, row.branchId).data;
  const { ended, invoice, reduction, receipt } = done;
  const what = whatOf(words, row);
  const cash = receipt !== null && handedBack(receipt).length > 0;
  const say = (): string => {
    if (ended.how === 'leave') return text('rvLeft', { what, reason });
    if (reduction !== null) {
      const amount = money(reduction.total);
      const said = { what, amount, number: invoice?.number ?? row.invoice?.number ?? '' };
      if (reduction.excess === null) return text('rvReduced', said);
      return text(cash ? 'rvReducedCash' : 'rvReducedCredit', said);
    }
    return row.amount
      ? text('rvAddedAmount', { what, amount: money(row.amount) })
      : text('rvAdded', { what });
  };
  return (
    <>
      <Callout
        tone="success"
        {...(invoice === null
          ? {}
          : {
              action: (
                <Button
                  size="sm"
                  onClick={() => {
                    onOpen(invoice.id);
                  }}
                >
                  {text('rvOpenInvoice')}
                </Button>
              ),
            })}
      >
        {say()}
      </Callout>
      {cash && (
        <GiveBack
          key={receipt.id}
          receipt={receipt}
          width={context?.receiptWidth ?? null}
          words={{ text, money }}
        />
      )}
    </>
  );
}

function OtherNotice({ notice }: { notice: Exclude<Notice, { kind: 'done' | 'refused' }> }) {
  const words = useWordsOf(notice.row);
  const { text } = words;
  const what = whatOf(words, notice.row);
  // Its cause was over: the work was taken back, or done again.
  if (notice.kind === 'gone' || notice.ended.how === 'gone')
    return <Callout tone="info">{text('rvGone', { what })}</Callout>;
  const { how, byName } = notice.ended;
  return (
    <Callout tone="info" icon="user">
      {text(`rvFirst_${how}`, { who: byName ?? text('rvFormerMember'), what })}
    </Callout>
  );
}

function Question({
  act,
  place,
  ...props
}: Omit<DialogProps, 'words' | 'tenantId'> & { act: Exclude<Act, 'charge'>; place: BillingPlace }) {
  const words = useWordsOf(props.row);
  const { session, tenantId } = place;
  const given = { ...props, words, tenantId };
  if (act === 'leave') return <LeaveDialog {...given} />;
  if (act === 'reduce')
    return <ReduceDialog {...given} mayRefund={accountAccess(session).refund} />;
  return <PriceDialog {...given} opensDental={holds(session, 'clinical.notes.view')} />;
}

function ReviewList({ place }: { place: BillingPlace }) {
  const { session, tenantId, access, branches } = place;
  const words = useWordsOf(undefined);
  const { text } = words;
  const branchId = session.branchId ?? null;
  const online = useOnline();
  const { data, isError, refetch } = useReviews(tenantId, branchId, !access.support);
  const { busy, end } = useEnding(tenantId, branchId);
  const [asked, setAsked] = useState<{ row: ReviewRow; act: Exclude<Act, 'charge'> } | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  // The row that was pressed is gone, and the focus with it.
  useEffect(() => {
    if (notice !== null && notice.kind !== 'refused') top.current?.focus();
  }, [notice]);
  const close = () => {
    setAsked(null);
    setSaid(null);
  };

  const finish = async (row: ReviewRow, how: Ending) => {
    setSaid(null);
    setNotice(null);
    const result = await end(row, how);
    if (result.kind === 'ok') {
      close();
      setNotice({ kind: 'done', row, done: result.value, reason: how.reason ?? '' });
      return;
    }
    if (result.kind === 'refused' && (result.code === 'ended' || result.status === 404)) {
      const ended = result.error.reviewEnded;
      close();
      setNotice(ended ? { kind: 'first', row, ended } : { kind: 'gone', row });
      return;
    }
    const why = reviewRefused(words, result);
    if (how.how === 'charge' && row.amount) setNotice({ kind: 'refused', said: why });
    else setSaid(why);
  };
  const act = (row: ReviewRow, next: Act) => {
    setNotice(null);
    if (next !== 'charge') setAsked({ row, act: next });
    else if (row.treatment.serviceId !== null && row.amount)
      void finish(row, {
        ...{ how: 'charge', serviceId: row.treatment.serviceId },
        ...{ price: row.amount.minor, currency: row.amount.currency },
      });
  };
  // As the list has it now: another device may have changed what it is worth.
  const row = asked && (data?.rows.find((r) => r.id === asked.row.id) ?? asked.row);

  let body = <PageLoading />;
  if (data === undefined) {
    if (isError) body = <PageFailed title={text('rvLost')} retry={() => void refetch()} />;
  } else if (data.rows.length === 0) {
    body = (
      <EmptyState
        icon="check-circle"
        headingLevel={2}
        title={text('rvEmpty')}
        description={text('rvEmptyText')}
      />
    );
  } else {
    body = (
      <Card className="px-4 py-0">
        <ul
          aria-label={text('rvList')}
          className="m-0 flex list-none flex-col divide-y divide-border-default p-0"
        >
          {data.rows.map((r) => (
            <Row
              key={r.id}
              row={r}
              // «كل الفروع»: whose drawer and whose list it is of.
              branch={
                branchId === null && branches.length > 1
                  ? (branches.find((b) => b.id === r.branchId)?.name ?? '')
                  : ''
              }
              words={words}
              isLocked={!online || busy !== null}
              isBusy={busy === r.id && asked === null}
              onAct={(next) => {
                act(r, next);
              }}
            />
          ))}
        </ul>
      </Card>
    );
  }

  return (
    <>
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('rvOfflineTitle')}>
          {text('rvOfflineText')}
        </Callout>
      )}
      {online && isError && data !== undefined && (
        <Callout
          tone="warning"
          title={text('rvOldTitle')}
          action={
            <Button size="sm" onClick={() => void refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('rvOldText')}
        </Callout>
      )}
      <div
        ref={top}
        role="status"
        tabIndex={-1}
        className="flex flex-col gap-3 outline-none empty:hidden"
      >
        {notice?.kind === 'done' && <DoneNotice notice={notice} place={place} onOpen={setOpened} />}
        {notice?.kind === 'refused' && (
          <Callout tone={notice.said.tone} title={notice.said.title}>
            {notice.said.words}
          </Callout>
        )}
        {(notice?.kind === 'first' || notice?.kind === 'gone') && <OtherNotice notice={notice} />}
      </div>
      {body}
      {data !== undefined && data.count > data.rows.length && data.rows.length > 0 && (
        <p className="m-0 text-caption leading-body text-text-muted">
          {text('rvShown', { shown: data.rows.length, count: data.count })}
        </p>
      )}
      {asked !== null && row !== null && (
        <Question
          key={row.id}
          act={asked.act}
          place={place}
          row={row}
          busy={busy !== null}
          said={said}
          onEnd={(how) => void finish(row, how)}
          onClose={close}
        />
      )}
      {opened !== null && (
        <InvoiceDrawer
          tenantId={tenantId}
          session={session}
          target={{ kind: 'read', invoiceId: opened }}
          onClose={() => {
            setOpened(null);
          }}
        />
      )}
    </>
  );
}

export function BillingReviewsPage() {
  const text = useChargingText();
  return (
    <BillingFrame tab="reviews" title={text('rvTitle')} subtitle={() => text('rvAbout')}>
      {(place) =>
        opensReviews(place.session) ? (
          <ReviewList place={place} />
        ) : (
          <PageDenied title={text('rvDeniedTitle')} text={text('rvDeniedText')} />
        )
      }
    </BillingFrame>
  );
}
