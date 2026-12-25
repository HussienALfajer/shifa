// «التقارير» at `/reports` (slice A-12-05; drawing `A12Home`, approved 2026-12-24; spec A-12 criteria
// 43, 44, 48, 55): the reports the reader may open with one figure each, of this month or the last
// one, and what needs attention. The period and the currency chosen here open the reports too.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Button, EmptyState, Select } from '@shifa/ui';
import { Navigate } from '@tanstack/react-router';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { addDays, todayIn } from '../../scheduling/format.ts';
import { type ReportsHome, useReportsHome } from '../data.ts';
import {
  type Filters,
  LAST_MONTH_UNTIL,
  openingPeriod,
  type PeriodKind,
  useFilters,
} from '../filters.ts';
import { dayText, isNothing, timeIn } from '../format.ts';
import {
  Failed,
  firstPage,
  Late,
  Loading,
  Offline,
  ReportsFrame,
  type ReportsPlace,
  ReportsPlaceGate,
  Room,
} from '../frame.tsx';
import { CurrencySelect } from '../report/currency-select.tsx';
import { useReportingText } from '../text.ts';
import { AttentionStrip, CardSections, StatementCards } from './cards.tsx';

export function ReportsHomePage() {
  return (
    <ReportsPlaceGate>
      {(place) =>
        place.access.reports ? (
          <Home place={place} />
        ) : (
          // The statements alone: their page is this member's first one.
          <Navigate to={firstPage(place.access)} replace />
        )
      }
    </ReportsPlaceGate>
  );
}

/** Whose figures these are, in words. */
function useReach({ session, access, branches }: ReportsPlace): string {
  const text = useReportingText();
  if (access.support) return text('subSupport');
  if (session.roles.length > 0 && session.roles.every((r) => r.role === 'doctor'))
    return text('subOwn');
  const names = (of: readonly { name: string }[]) => of.map((b) => b.name).join('، ');
  const [first, second] = branches;
  if (!first) return '';
  if (session.roles.some((r) => r.branchId === null))
    return second
      ? text('subAll', { branches: names(branches) })
      : text('subSolo', { branch: first.name });
  const mine = branches.filter((b) => session.roles.some((r) => r.branchId === b.id));
  return text('subSome', { branches: names(mine.length > 0 ? mine : branches) });
}

const monthBefore = (day: string): string => addDays(`${day.slice(0, 7)}-01`, -1).slice(0, 7);

/**
 * Nothing this month, the month before or now: a clinic that has not begun. Another month says
 * nothing of a clinic that began in this one.
 */
const isFresh = ({ month, cards, attention }: ReportsHome, today: string): boolean =>
  today.startsWith(month) &&
  attention.length === 0 &&
  cards.length > 0 &&
  cards.every(
    ({ figure }) => figure !== null && isNothing(figure.value) && isNothing(figure.previous),
  );

function Home({ place }: { place: ReportsPlace }) {
  const text = useReportingText();
  const online = useOnline();
  const { filters, change } = useFilters(place.owner);
  const today = todayIn(DEFAULT_TIME_ZONE);
  const reach = useReach(place);
  const whole = filters.period === 'month' || filters.period === 'last_month';
  const shown = whole ? filters.period : openingPeriod(today);
  const month = shown === 'last_month' ? monthBefore(today) : today.slice(0, 7);
  const home = useReportsHome(
    place.tenantId,
    { month, ...(filters.currency === null ? {} : { currency: filters.currency }) },
    true,
  );
  const { data } = home;
  const again = () => void home.refetch();
  return (
    <ReportsFrame tab="home" title={text('title')} text={reach} place={place}>
      {data === undefined ? (
        home.isError ? (
          <Failed
            title={text('homeErrorTitle')}
            description={text('homeErrorText')}
            retry={again}
          />
        ) : !online ? (
          <Offline>{text('offlineEmpty')}</Offline>
        ) : (
          <Loading />
        )
      ) : (
        <>
          {!online ? (
            <Offline>
              {text('homeOffline', { time: timeIn(data.generatedAt, data.timeZone) })}
            </Offline>
          ) : (
            home.isError && <Late time={timeIn(data.generatedAt, data.timeZone)} retry={again} />
          )}
          {data.cards.length === 0 ? (
            <>
              <Room>
                <EmptyState
                  icon="eye-slash"
                  headingLevel={2}
                  title={text('homeNoneTitle')}
                  description={text('homeNoneText')}
                />
              </Room>
              <StatementCards waiting={data.statements?.waiting ?? null} mine={place.access.mine} />
            </>
          ) : (
            <Figures
              place={place}
              home={data}
              filters={filters}
              change={change}
              period={shown ?? 'month'}
              today={today}
              online={online}
            />
          )}
        </>
      )}
    </ReportsFrame>
  );
}

function Figures({
  place,
  home,
  filters,
  change,
  period,
  today,
  online,
}: {
  place: ReportsPlace;
  home: ReportsHome;
  filters: Filters;
  change: (part: Partial<Filters>) => void;
  period: PeriodKind;
  today: string;
  online: boolean;
}) {
  const text = useReportingText();
  const { month } = home;
  const from = `${month}-01`;
  const last = addDays(`${addDays(from, 31).slice(0, 7)}-01`, -1);
  const to = month === today.slice(0, 7) ? today : last;
  const span = (a: string, b: string) => `${dayText(a)} – ${dayText(b)}`;
  // Another period is kept for the reports: said here, where the figures are a month's.
  const kept =
    filters.period === 'today'
      ? text('periodToday')
      : filters.period === 'custom' && filters.from !== null && filters.to !== null
        ? span(filters.from, filters.to)
        : null;
  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-end gap-3">
          <Select
            className="min-w-(--shifa-width-37-5) max-md:flex-1"
            label={text('period')}
            value={period}
            disabled={!online}
            items={[
              { value: 'month', label: text('periodMonth') },
              { value: 'last_month', label: text('periodLastMonth') },
            ]}
            onValueChange={(value) => {
              if (value === 'month' || value === 'last_month') change({ period: value });
            }}
          />
          {home.cards.some((c) => c.figure?.value.money) && (
            <CurrencySelect
              place={place}
              value={filters.currency ?? home.currency}
              disabled={!online}
              onChange={(currency) => {
                change({ currency });
              }}
            />
          )}
        </div>
        <p className="m-0 text-caption leading-body text-text-muted tabular-nums">
          {text('homePeriod', {
            from: dayText(from),
            to: dayText(to),
            day: String(LAST_MONTH_UNTIL),
          })}
        </p>
        {kept !== null && (
          <div className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted tabular-nums">
            {text('homeKept', { period: kept })}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                change({ period });
              }}
            >
              {text('homeUseThis')}
            </Button>
          </div>
        )}
      </div>
      {isFresh(home, today) ? (
        <Room>
          <EmptyState
            icon="chart"
            headingLevel={2}
            title={text('homeFreshTitle')}
            description={text('homeFreshText')}
          />
        </Room>
      ) : (
        <>
          <AttentionStrip items={home.attention} today={today} change={change} />
          <CardSections cards={home.cards} />
        </>
      )}
      <StatementCards waiting={home.statements?.waiting ?? null} mine={place.access.mine} />
    </>
  );
}
