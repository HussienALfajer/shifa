// «صندوقي» (slice A-06-12; drawing `A06Drawer` as redrawn and approved 2026-12-15; spec A-06
// criteria 22–24, 46; OD-196, OD-197, OD-220, OD-221; gaps 30, 31, 41; improvements 16, 17): the
// cashier's own session in the branch. None: open one with the float of the last close. Open (or
// sent back for a recount, or left open past its day): a card per currency, blind (counts of sales
// and refunds only), the movements, an expense, a safe deposit, a float adjustment and the blind
// count. Awaiting approval and closed: the result per currency, the Z report. A member without
// `billing.cash.session` (a doctor, a support session) is told why. Online only (criterion 27).
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { type Currency, isCurrency } from '@shifa/money';
import { Badge, Button, Callout, Card, EmptyState, Skeleton, SkeletonGroup } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Desk } from '../../queue/desk.tsx';
import { longDate, todayIn } from '../../scheduling/format.ts';
import { useBillingContext, useMySession } from '../data.ts';
import { useDeviceBilling } from '../device.ts';
import { timeIn } from '../format.ts';
import { BillingFrame, type BillingPlace } from '../frame.tsx';
import { amountText, roundingSide } from '../invoice/view.ts';
import { useBillingPrint, type ZWidth } from '../print/use-print.tsx';
import { SESSION_STATE, useBillingText } from '../text.ts';
import { CurrencyCards, LateNote } from './cards.tsx';
import { type CashDialog, CashDialogs } from './cash-dialogs.tsx';
import { CountDialog } from './count-dialog.tsx';
import { type Session, settleDrawer } from './drawer-data.ts';
import { Moves } from './moves.tsx';
import { OpenDialog } from './open-dialog.tsx';

type Dialog = 'open' | 'count' | CashDialog | null;

export function BillingDrawerPage() {
  const text = useBillingText();
  return (
    <BillingFrame
      tab="drawer"
      title={text('drawerTitle')}
      subtitle={(place) => <DrawerSubtitle place={place} />}
    >
      {(place) => (
        // The reception desk (A-06-13): offline the page keeps the last read and says what waits.
        <Desk session={place.session} branchId={place.branchId} askAtOnce={false}>
          {() => <DrawerBody key={place.branchId} place={place} />}
        </Desk>
      )}
    </BillingFrame>
  );
}

const counted = (s: Session) => s.state === 'awaiting_approval' || s.state === 'closed';

function DrawerSubtitle({ place }: { place: BillingPlace }) {
  const text = useBillingText();
  const cash = place.access.cash;
  const zone =
    useBillingContext(place.tenantId, place.branchId, cash).data?.timeZone ?? DEFAULT_TIME_ZONE;
  const s = useMySession(place.tenantId, place.branchId, cash).data?.session ?? null;
  const branch = place.branchName;
  if (s === null) return text('drawerSub', { branch });
  const name = s.member.name ?? '';
  const from = timeIn(s.openedAt, zone);
  if (s.state === 'closed' && s.closedAt !== null) {
    const to = timeIn(s.closedAt, zone);
    return s.approval?.byName
      ? text('drawerSubApproved', { name, branch, from, to, by: s.approval.byName })
      : text('drawerSubClosed', { name, branch, from, to });
  }
  if (s.state === 'awaiting_approval' && s.countedAt !== null) {
    return text('drawerSubCounted', { name, branch, time: timeIn(s.countedAt, zone) });
  }
  return text('drawerSubOpen', { name, branch, time: from });
}

function DrawerBody({ place }: { place: BillingPlace }) {
  const text = useBillingText();
  const queryClient = useQueryClient();
  const cash = place.access.cash;
  const context = useBillingContext(place.tenantId, place.branchId, cash);
  const mine = useMySession(place.tenantId, place.branchId, cash);
  const offline = useDeviceBilling().active;
  const [dialog, setDialog] = useState<Dialog>(null);
  const prints = useBillingPrint();
  const [printFailed, setPrintFailed] = useState(false);
  const printZ = async (sessionId: string, width: ZWidth) => {
    setPrintFailed(false);
    setPrintFailed(!(await prints.z(sessionId, width)));
  };
  if (!cash) {
    return (
      <Card>
        <EmptyState
          headingLevel={2}
          icon="eye-slash"
          size="page"
          title={text('drawerNoKeyTitle')}
          description={text('drawerNoKeyText')}
        />
      </Card>
    );
  }
  if ((mine.isError || context.isError) && !(offline && mine.data && context.data)) {
    return (
      <Card>
        <EmptyState
          headingLevel={2}
          icon="warning"
          title={text('drawerFailedTitle')}
          description={text('drawerFailedText')}
          actions={
            <Button
              variant="secondary"
              onClick={() => {
                void mine.refetch();
                void context.refetch();
              }}
            >
              {text('retry')}
            </Button>
          }
        />
      </Card>
    );
  }
  if (!mine.data || !context.data) {
    return (
      <SkeletonGroup label={text('loadingDrawer')}>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </SkeletonGroup>
    );
  }
  const ctx = context.data;
  const zone = ctx.timeZone;
  const currencies = ctx.enabled.filter((c): c is Currency => isCurrency(c));
  const session = mine.data.session;
  const settle = () => settleDrawer(queryClient, place.tenantId);
  const done = () => {
    setDialog(null);
    void settle();
  };
  const closedOne = session?.state === 'closed' ? session : null;
  const last = closedOne
    ? closedOne.perCurrency.flatMap((c) => (c.counted ? [c.counted] : []))
    : (mine.data.lastClose?.counted ?? []);
  const today = todayIn(zone);

  const header = (
    <div className="flex flex-wrap items-center gap-3">
      <Badge
        tone={
          session === null || session.state === 'closed'
            ? 'neutral'
            : session.state === 'open'
              ? 'success'
              : 'warning'
        }
      >
        {text(session === null ? 'sessionClosed' : SESSION_STATE[session.state])}
      </Badge>
      <span className="flex-1" />
      {(session === null || session.state === 'closed') && (
        <>
          {closedOne && (
            <>
              <Button
                variant="ghost"
                startIcon="printer"
                onClick={() => void printZ(closedOne.id, 'a4')}
              >
                {text('drawerPrintZA4')}
              </Button>
              <Button
                variant="secondary"
                startIcon="printer"
                onClick={() => void printZ(closedOne.id, '80')}
              >
                {text('drawerPrintZ')}
              </Button>
            </>
          )}
          <Button
            variant="primary"
            disabled={offline}
            onClick={() => {
              setDialog('open');
            }}
          >
            {text(closedOne ? 'drawerOpenNew' : 'drawerOpenMine')}
          </Button>
        </>
      )}
      {session?.state === 'awaiting_approval' && (
        <Button variant="ghost" startIcon="printer" onClick={() => void printZ(session.id, '80')}>
          {text('drawerPrintCount')}
        </Button>
      )}
      {session !== null && !counted(session) && (
        <>
          {/* The API takes movements on an open drawer only (409 `session_not_open`). */}
          {session.state === 'open' && (
            <>
              <Button
                variant="ghost"
                disabled={offline}
                onClick={() => {
                  setDialog('expense');
                }}
              >
                {text('drawerExpense')}
              </Button>
              <Button
                variant="ghost"
                disabled={offline}
                onClick={() => {
                  setDialog('safe');
                }}
              >
                {text('drawerSafe')}
              </Button>
              <Button
                variant="ghost"
                disabled={offline}
                onClick={() => {
                  setDialog('adjust');
                }}
              >
                {text('drawerAdjust')}
              </Button>
            </>
          )}
          <Button
            variant="primary"
            disabled={offline}
            onClick={() => {
              setDialog('count');
            }}
          >
            {text('drawerClose')}
          </Button>
        </>
      )}
    </div>
  );

  return (
    <>
      {header}
      {offline && (
        <Callout tone="warning" data-kind="drawer-offline" title={text('drawerOfflineTitle')}>
          {text('drawerOfflineText')}
        </Callout>
      )}
      {printFailed && (
        <Callout tone="danger" data-kind="print-failed">
          {text('printFailed')}
        </Callout>
      )}
      {session === null ? (
        <Card>
          <EmptyState
            headingLevel={2}
            icon="archive"
            size="page"
            title={text('drawerNoneTitle')}
            description={text('drawerNoneText')}
          />
        </Card>
      ) : (
        <>
          {session.state === 'awaiting_approval' && (
            <Callout tone="info" title={text('drawerAwaitingTitle')}>
              {text('drawerAwaitingText')}
            </Callout>
          )}
          {counted(session) && (
            <LateNote
              list={session.perCurrency}
              words={session.state === 'closed' ? 'lateNoteClosed' : 'lateNoteAwaiting'}
            />
          )}
          <section aria-labelledby="drawer-cards" className="flex flex-col gap-3">
            <h2 id="drawer-cards" className="m-0 text-heading-sm font-semibold">
              {text(
                session.state === 'closed'
                  ? 'drawerCardsClosed'
                  : counted(session)
                    ? 'drawerCardsCount'
                    : 'drawerCardsToday',
              )}
            </h2>
            <CurrencyCards list={session.perCurrency} />
            <p className="m-0 text-caption text-text-muted">
              {counted(session) && session.nonCash
                ? text('drawerNonCash', {
                    amount: amountText(text, session.nonCash),
                    rounding: amountText(text, session.roundingTotal),
                    side: roundingSide(session.roundingTotal),
                  })
                : text('drawerBlindNote', {
                    rounding: amountText(text, session.roundingTotal),
                    side: roundingSide(session.roundingTotal),
                  })}
            </p>
          </section>
          <Moves
            moves={mine.data.movements}
            blind={!counted(session)}
            closed={session.state === 'closed'}
            offline={offline}
            zone={zone}
            categories={ctx.expenseCategories}
            onChanged={() => {
              void settle();
            }}
          />
        </>
      )}
      {dialog === 'open' && (
        <OpenDialog
          branchId={place.branchId}
          branchName={place.branchName}
          day={longDate(today, today)}
          currencies={currencies}
          last={last}
          onOpened={done}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
      {dialog === 'count' && session !== null && (
        <CountDialog
          sessionId={session.id}
          context={ctx}
          currencies={session.perCurrency.flatMap((c) =>
            isCurrency(c.currency) ? [c.currency] : [],
          )}
          onCounted={() => void settle()}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
      {(dialog === 'expense' || dialog === 'safe' || dialog === 'adjust') && session !== null && (
        <CashDialogs
          kind={dialog}
          sessionId={session.id}
          cashierName={session.member.name ?? ''}
          currencies={currencies}
          categories={ctx.expenseCategories}
          onSaved={done}
          onChanged={() => {
            void settle();
          }}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
    </>
  );
}
