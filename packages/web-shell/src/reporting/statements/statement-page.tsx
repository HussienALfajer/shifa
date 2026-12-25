// One statement (slice A-12-06; drawings `A12Statements`, `A12MyStatement`, approved 2026-12-24; spec
// A-12 criteria 16–22, 45–50, 58): a doctor's at `/reports/statements/$memberId/$month` with what
// this reader may do next, and the reader's own at `/reports/mine/$month`, which only reads. What may
// be done comes from the server (`allowed`); the page only says why something is missing.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Button, Callout } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { InvoiceDrawer } from '../../billing/invoice/drawer.tsx';
import { useSameMember } from '../../clinical/same-member.ts';
import { holds } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import { ReadOnlyNote } from '../../support/support-banner.tsx';
import { dayIn, dayText, monthText, timeIn } from '../format.ts';
import { firstPage, Head, Late, Offline, type ReportsPlace, ReportsPlaceGate } from '../frame.tsx';
import { ApproveDialog } from './approve-dialog.tsx';
import { AdjustmentsCard, ChecksCard, LadderCard, LiveCard, PayoutsCard } from './cards.tsx';
import {
  oneKey,
  type Payout,
  readWhole,
  type Statement,
  useSettle,
  useStatement,
  type Which,
} from './data.ts';
import { LinesCard } from './lines.tsx';
import { BACK_LINK, BackIcon, StateBadge, TEXT_LINK, Unanswered } from './parts.tsx';
import { PayDialog } from './pay-dialog.tsx';
import { useStatementPrint } from './print.ts';
import { ReverseDialog } from './reverse-dialog.tsx';
import { isNegative, monthAfter, myLook, stateLook, useStatementsText } from './words.ts';

const MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;

export function StatementPage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const memberId = params['memberId'] ?? '';
  const month = params['month'] ?? '';
  return (
    <ReportsPlaceGate>
      {(place) =>
        place.access.statements && MONTH.test(month) ? (
          <One key={`${memberId}:${month}`} place={place} which={{ memberId, month }} />
        ) : (
          <Navigate to={firstPage(place.access)} replace />
        )
      }
    </ReportsPlaceGate>
  );
}

export function MyStatementPage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const month = params['month'] ?? '';
  return (
    <ReportsPlaceGate>
      {(place) =>
        place.access.mine && MONTH.test(month) ? (
          <One key={month} place={place} which={{ memberId: null, month }} />
        ) : (
          <Navigate to={firstPage(place.access)} replace />
        )
      }
    </ReportsPlaceGate>
  );
}

/** Why the next step is not here, or what to know before reading. */
function Notes({
  statement: s,
  place,
  own,
}: {
  statement: Statement;
  place: ReportsPlace;
  own: boolean;
}) {
  const text = useStatementsText();
  const { session, access } = place;
  const next = monthText(monthAfter(s.month));
  if (s.state === 'open')
    return own ? (
      <Callout tone="warning" icon="clock" title={text('mineNotFinalTitle')}>
        {text('mineNotFinalText')}
      </Callout>
    ) : (
      <Callout tone="info" icon="clock" title={text('openMonthTitle')}>
        {text('openMonthText', { day: dayText(`${monthAfter(s.month)}-01`) })}
      </Callout>
    );
  const month = s.blockedBy === null ? '' : monthText(s.blockedBy);
  return (
    <>
      {s.state === 'ready' && s.blockedBy !== null && !own && (
        <Callout
          tone="warning"
          icon="clock"
          title={text('orderTitle', { month })}
          action={
            <Link
              to="/reports/statements/$memberId/$month"
              params={{ memberId: s.memberId, month: s.blockedBy }}
              className={TEXT_LINK}
            >
              {text('orderGo', { month })}
            </Link>
          }
        >
          {text('orderText')}
        </Callout>
      )}
      {isNegative(s.ladder.total) && (
        <Callout tone="warning" title={text('negativeTitle')}>
          {text(own ? 'mineNegativeText' : 'negativeText', { month: next })}
        </Callout>
      )}
      {own && s.rules.length === 0 && (
        <Callout tone="info" title={text('mineNoRuleTitle')}>
          {text('mineNoRuleText')}
        </Callout>
      )}
      {s.state === 'ready' && !own && !access.support && !holds(session, 'commissions.approve') && (
        <Callout tone="info" title={text('ownerTitle')}>
          {text('ownerText')}
        </Callout>
      )}
      {(s.state === 'approved' || s.state === 'partly_paid') &&
        !own &&
        !access.support &&
        holds(session, 'commissions.pay') &&
        !s.allowed.includes('pay') && (
          <Callout tone="info" title={text('selfTitle')}>
            {text('selfText')}
          </Callout>
        )}
    </>
  );
}

type Doing =
  | { kind: 'approve' }
  | { kind: 'pay' }
  | { kind: 'reverse'; payout: Payout; day: string }
  | { kind: 'invoice'; id: string };

function One({ place, which }: { place: ReportsPlace; which: Which }) {
  const own = which.memberId === null;
  const { tenantId, session, access } = place;
  const text = useStatementsText();
  const online = useOnline();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const sameMember = useSameMember();
  const settle = useSettle(tenantId);
  const read = useStatement(tenantId, which);
  const print = useStatementPrint(place, which);
  const [doing, setDoing] = useState<Doing | null>(null);
  const [unprinted, setUnprinted] = useState(false);
  const { data: s } = read;
  const month = monthText(which.month);
  const close = () => {
    setDoing(null);
  };
  const readAll = async () => {
    const here = sameMember();
    try {
      const whole = await readWhole(shell.api, which);
      if (here()) queryClient.setQueryData(oneKey(tenantId, which), whole);
      return true;
    } catch {
      return false;
    }
  };
  const back = (
    <Link to={own ? '/reports/mine' : '/reports/statements'} className={BACK_LINK}>
      <BackIcon />
      {text(own ? 'mineBack' : 'back')}
    </Link>
  );
  if (s === undefined)
    return (
      <AppFrame current="reports" title="" description="">
        {back}
        <Head title={own ? month : text('title')} text={own ? text('mineTitle') : month} />
        <Unanswered read={read} gone={own ? 'mineGoneText' : 'goneText'} />
      </AppFrame>
    );
  const time = timeIn(new Date(read.dataUpdatedAt).toISOString(), DEFAULT_TIME_ZONE);
  // Offered and held back until the earlier month is approved, which the page says.
  const waits =
    s.state === 'ready' &&
    s.blockedBy !== null &&
    !own &&
    !access.support &&
    holds(session, 'commissions.approve');
  const { approval } = s;
  const signed =
    approval === null
      ? null
      : {
          name: approval.byName ?? '',
          day: dayText(dayIn(approval.at, DEFAULT_TIME_ZONE)),
        };
  return (
    <AppFrame current="reports" title="" description="">
      {back}
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-2">
          <h1 className="m-0 text-heading-md leading-heading font-semibold">
            {own ? month : s.name}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-data leading-body tabular-nums">
            {!own && <span>{month}</span>}
            <StateBadge look={own ? myLook(s.state) : stateLook(s)} />
            {signed !== null && (
              <span className="text-caption text-text-muted">
                {signed.name === ''
                  ? text('signedPlain', { day: signed.day })
                  : text('signed', signed)}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {access.support && <ReadOnlyNote />}
          {!access.support && (!own || approval !== null) && (
            <Button
              variant="secondary"
              startIcon="printer"
              disabled={!online}
              onClick={async () => {
                setUnprinted(false);
                setUnprinted(!(await print()));
              }}
            >
              {text('print')}
            </Button>
          )}
          {(waits || s.allowed.includes('approve')) && (
            <Button
              variant="primary"
              disabled={!online || waits}
              onClick={() => {
                setDoing({ kind: 'approve' });
              }}
            >
              {text('approve')}
            </Button>
          )}
          {s.allowed.includes('pay') && (
            <Button
              variant="primary"
              disabled={!online}
              onClick={() => {
                setDoing({ kind: 'pay' });
              }}
            >
              {text('pay')}
            </Button>
          )}
        </div>
      </div>
      {!online ? (
        <Offline>{text(own ? 'mineOffline' : 'offline', { time })}</Offline>
      ) : (
        read.isError && <Late time={time} retry={() => void read.refetch()} />
      )}
      {unprinted && <Callout tone="danger">{text('printFailed')}</Callout>}
      <Notes statement={s} place={place} own={own} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <LadderCard statement={s} own={own} />
          <AdjustmentsCard statement={s} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <ChecksCard
            statement={s}
            place={place}
            onInvoice={(id) => {
              setDoing({ kind: 'invoice', id });
            }}
          />
          <PayoutsCard
            statement={s}
            online={online}
            onReverse={(payout, day) => {
              setDoing({ kind: 'reverse', payout, day });
            }}
          />
          <LiveCard
            statement={s}
            online={online}
            onChanged={(on) => {
              // The switch is the doctor's, not the month's: every open month of theirs says it.
              settle({ ...s, liveForDoctor: on });
            }}
          />
        </div>
      </div>
      <LinesCard statement={s} own={own} online={online} readAll={readAll} />
      {doing?.kind === 'approve' && (
        <ApproveDialog statement={s} onSettled={settle} onClose={close} />
      )}
      {doing?.kind === 'pay' && (
        <PayDialog place={place} statement={s} onSettled={settle} onClose={close} />
      )}
      {doing?.kind === 'reverse' && (
        <ReverseDialog
          payout={doing.payout}
          day={doing.day}
          onSettled={settle}
          onStale={() => void read.refetch()}
          onClose={close}
        />
      )}
      {doing?.kind === 'invoice' && (
        <InvoiceDrawer
          tenantId={tenantId}
          session={session}
          target={{ kind: 'read', invoiceId: doing.id }}
          onClose={() => {
            close();
            // A lab cost may have been written in it.
            void read.refetch();
          }}
        />
      )}
    </AppFrame>
  );
}
