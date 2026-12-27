// «كشوف الأطباء» at `/reports/statements` (slice A-12-06; drawing `A12Statements`, approved
// 2026-12-24; spec A-12 criteria 16, 19, 22, 43): the doctors' shares of a month with what was paid,
// what is left and which statements wait. For `commissions.view`; a support session sees no payout.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Callout, Card, EmptyState, FigureTile, FigureTiles, Select } from '@shifa/ui';
import { Link, Navigate } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useKeptOverBranch } from '../../branch-change/rebuild.tsx';
import { holds } from '../../patients/data.ts';
import { todayIn } from '../../scheduling/format.ts';
import { countText, moneyText, monthText, NONE, timeIn } from '../format.ts';
import {
  firstPage,
  Late,
  Offline,
  ReportsFrame,
  type ReportsPlace,
  ReportsPlaceGate,
  Room,
  useWords,
} from '../frame.tsx';
import { type StatementHead, type StatementList, useStatements } from './data.ts';
import { Fact, StatementRow, Unanswered } from './parts.tsx';
import { StatementsViews, useStatementsView, WaitingStatements } from './waiting-list.tsx';
import { isZero, ruleText, stateLook, useStatementsText } from './words.ts';

export function StatementsPage() {
  return (
    <ReportsPlaceGate>
      {(place) =>
        place.access.statements ? (
          <Viewed place={place} />
        ) : (
          <Navigate to={firstPage(place.access)} replace />
        )
      }
    </ReportsPlaceGate>
  );
}

function Viewed({ place }: { place: ReportsPlace }) {
  const text = useStatementsText();
  const [view, onView] = useStatementsView();
  const views = <StatementsViews tenantId={place.tenantId} view={view} onView={onView} />;
  return view === 'waiting' ? (
    <ReportsFrame tab="statements" title={text('title')} text={text('waitingSub')} place={place}>
      {views}
      <WaitingStatements tenantId={place.tenantId} />
    </ReportsFrame>
  ) : (
    <Statements place={place} views={views} />
  );
}

function Tiles({ list, support }: { list: StatementList; support: boolean }) {
  const words = useWords();
  const text = useStatementsText();
  const { month, totals } = list;
  return (
    <FigureTiles>
      <FigureTile
        label={text('tileShares')}
        value={moneyText(words, totals.share)}
        captions={[monthText(month)]}
      />
      <FigureTile
        label={text('tilePaid')}
        value={totals.paid === null ? NONE : moneyText(words, totals.paid)}
        captions={[text(support ? 'tileHidden' : 'tilePaidNote')]}
      />
      <FigureTile
        label={text('tileLeft')}
        value={totals.remaining === null ? NONE : moneyText(words, totals.remaining)}
        captions={[
          support
            ? text('tileHidden')
            : isZero(totals.awaiting)
              ? text('tileApproved')
              : text('tileAwaiting', { amount: moneyText(words, totals.awaiting) }),
        ]}
      />
    </FigureTiles>
  );
}

function Doctor({ head }: { head: StatementHead }) {
  const words = useWords();
  const text = useStatementsText();
  const { name, month, state, remaining } = head;
  return (
    <StatementRow
      title={name}
      sub={ruleText(text, head.rule === null ? [] : [head.rule])}
      look={stateLook(head)}
      note={
        state === 'open'
          ? text('soFar')
          : state === 'partly_paid' && remaining !== null
            ? text('left', { amount: moneyText(words, remaining) })
            : undefined
      }
      open={
        <Link
          to="/reports/statements/$memberId/$month"
          params={{ memberId: head.memberId, month }}
          aria-label={text('openOneOf', { name, month: monthText(month) })}
          className={`${buttonLinkClass('secondary')} max-md:w-full`}
        >
          {text('openOne')}
        </Link>
      }
    >
      <Fact label={text('collected')} className="md:max-xl:hidden">
        {moneyText(words, head.collected)}
      </Fact>
      <Fact label={text('share')}>{moneyText(words, head.share)}</Fact>
    </StatementRow>
  );
}

function Statements({ place, views }: { place: ReportsPlace; views: ReactNode }) {
  const text = useStatementsText();
  const online = useOnline();
  const [month, setMonth] = useKeptOverBranch<string | null>('statements.month', null);
  const read = useStatements(place.tenantId, month);
  const { data } = read;
  const current = todayIn(DEFAULT_TIME_ZONE).slice(0, 7);
  const time = timeIn(new Date(read.dataUpdatedAt).toISOString(), DEFAULT_TIME_ZONE);
  // The months stay to choose from while another one is worked out.
  const [months, setMonths] = useState<readonly string[]>([]);
  if (data !== undefined && data.months.join() !== months.join()) setMonths(data.months);
  const chosen = month ?? data?.month ?? null;
  const offered = chosen === null || months.includes(chosen) ? months : [chosen, ...months];
  const waiting =
    data !== undefined && holds(place.session, 'commissions.approve') && !place.access.support
      ? data.items.filter((s) => s.state === 'ready').length
      : 0;
  return (
    <ReportsFrame tab="statements" title={text('title')} text={text('text')} place={place}>
      {views}
      {offered.length > 0 && (
        <Select
          className="min-w-(--shifa-width-60) self-start max-md:self-stretch"
          label={text('month')}
          value={chosen}
          disabled={!online}
          items={offered.map((value) => ({
            value,
            label:
              value === current ? text('monthOpen', { month: monthText(value) }) : monthText(value),
          }))}
          onValueChange={(value) => {
            if (value !== null) setMonth(value);
          }}
        />
      )}
      {data === undefined ? (
        <Unanswered read={read} />
      ) : (
        <>
          {!online ? (
            <Offline>{text('offline', { time })}</Offline>
          ) : (
            read.isError && <Late time={time} retry={() => void read.refetch()} />
          )}
          {data.items.length === 0 ? (
            <Room>
              <EmptyState
                icon="users"
                headingLevel={2}
                title={text('emptyTitle')}
                description={text('emptyText')}
              />
            </Room>
          ) : (
            <>
              {waiting > 0 && (
                <Callout
                  tone="info"
                  icon="file-text"
                  title={text('waitingTitle', { count: waiting, n: countText(waiting) })}
                >
                  {text('waitingText')}
                </Callout>
              )}
              <Tiles list={data} support={place.access.support} />
              <Card>
                <ul
                  aria-label={text('title')}
                  data-testid="statements"
                  className="m-0 list-none p-0"
                >
                  {data.items.map((head) => (
                    <Doctor key={head.memberId} head={head} />
                  ))}
                </ul>
              </Card>
            </>
          )}
        </>
      )}
    </ReportsFrame>
  );
}
