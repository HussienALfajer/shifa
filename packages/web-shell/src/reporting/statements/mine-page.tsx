// «كشفي» at `/reports/mine` (slice A-12-06; drawing `A12MyStatement`, approved 2026-12-24; spec A-12
// criteria 22, 50): a doctor's own approved months, and the open one while the owner shows it. No
// other doctor's can be asked for.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Card, EmptyState } from '@shifa/ui';
import { Link, Navigate } from '@tanstack/react-router';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { type Money, moneyText, monthText, timeIn } from '../format.ts';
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
import { type StatementHead, useMyStatements } from './data.ts';
import { Fact, StatementRow, Unanswered } from './parts.tsx';
import { isZero, myLook, useStatementsText } from './words.ts';

export function MyStatementsPage() {
  return (
    <ReportsPlaceGate>
      {(place) =>
        place.access.mine ? (
          <Mine place={place} />
        ) : (
          <Navigate to={firstPage(place.access)} replace />
        )
      }
    </ReportsPlaceGate>
  );
}

function Month({
  month,
  state,
  share,
  note,
}: {
  month: string;
  state: StatementHead['state'];
  share: Money;
  note?: string | undefined;
}) {
  const words = useWords();
  const text = useStatementsText();
  return (
    <StatementRow
      title={monthText(month)}
      look={myLook(state)}
      note={note}
      open={
        <Link
          to="/reports/mine/$month"
          params={{ month }}
          aria-label={`${text('openOne')} · ${monthText(month)}`}
          className={`${buttonLinkClass('secondary')} max-md:w-full`}
        >
          {text('openOne')}
        </Link>
      }
    >
      <Fact label={text('mineTotal')}>{moneyText(words, share)}</Fact>
    </StatementRow>
  );
}

function Mine({ place }: { place: ReportsPlace }) {
  const words = useWords();
  const text = useStatementsText();
  const online = useOnline();
  const read = useMyStatements(place.tenantId);
  const { data } = read;
  const time = timeIn(new Date(read.dataUpdatedAt).toISOString(), DEFAULT_TIME_ZONE);
  return (
    <ReportsFrame tab="mine" title={text('mineTitle')} text={text('mineText')} place={place}>
      {data === undefined ? (
        <Unanswered read={read} />
      ) : (
        <>
          {!online ? (
            <Offline>{text('mineOffline', { time })}</Offline>
          ) : (
            read.isError && <Late time={time} retry={() => void read.refetch()} />
          )}
          {data.items.length === 0 && data.live === null ? (
            <Room>
              <EmptyState
                icon="file-text"
                headingLevel={2}
                title={text('mineEmptyTitle')}
                description={text('mineEmptyText')}
              />
            </Room>
          ) : (
            <Card>
              <ul aria-label={text('mineTitle')} data-testid="mine" className="m-0 list-none p-0">
                {data.live !== null && (
                  <Month
                    month={data.live.month}
                    state="open"
                    share={data.live.share}
                    note={text('soFar')}
                  />
                )}
                {data.items.map((s) => (
                  <Month
                    key={s.month}
                    month={s.month}
                    state={s.state}
                    share={s.share}
                    note={
                      s.state === 'partly_paid' && !isZero(s.remaining)
                        ? text('left', { amount: moneyText(words, s.remaining) })
                        : undefined
                    }
                  />
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </ReportsFrame>
  );
}
