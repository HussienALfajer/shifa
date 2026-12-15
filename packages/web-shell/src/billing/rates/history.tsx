// «السجل» of «أسعار الصرف» (slice A-06-10; drawing `A06RateAdmin`; screen contract row of
// `GET /billing/rates`; improvement 19): one scope's rates, newest first, each with its change
// from the previous one, where it applies, who entered it and the note or the large change's
// reason; append-only, «عرض المزيد» reads the next page. Times in the branch's zone.
import type { Currency } from '@shifa/money';
import { Button, Card, EmptyState, Skeleton, SkeletonGroup } from '@shifa/ui';
import type { BillingRate } from '../data.ts';
import { dayIn, formatRate, shortDay, timeIn } from '../format.ts';
import { type BillingText, CURRENCY_NAME, useBillingText } from '../text.ts';

const CELL = 'border-b border-border-default px-3 py-2 text-start align-top';

function change(text: BillingText, rate: BillingRate): string {
  if (rate.endsBranchOverride) return text('endsOverride');
  if (rate.changePct === null) return text('changeFirst');
  const pct = rate.changePct.replace(/^-/, '');
  if (/^0(\.0+)?$/.test(pct)) return text('changeNone');
  return rate.changePct.startsWith('-') ? text('changeDown', { pct }) : text('changeUp', { pct });
}

export interface HistoryView {
  rows: readonly BillingRate[];
  pending: boolean;
  failed: boolean;
  more: boolean;
  loadingMore: boolean;
  onMore: () => void;
  onRetry: () => void;
}

export function RateHistoryCard({
  view,
  currency,
  zone,
  today,
  branchName,
}: {
  view: HistoryView;
  currency: Currency;
  zone: string;
  /** The branch's today (ISO): a row of today shows its time only. */
  today: string;
  /** The name of a row's branch (null: the clinic). */
  branchName: (id: string | null) => string;
}) {
  const text = useBillingText();
  const when = (iso: string) => {
    const day = dayIn(iso, zone);
    const time = timeIn(iso, zone);
    return day === today ? time : `${shortDay(day)} ${time}`;
  };
  return (
    <section aria-labelledby="rate-history" className="flex min-w-0 flex-1 flex-col">
      <Card>
        <div className="flex flex-col gap-3 p-5">
          <div className="flex flex-col gap-1">
            <h2 id="rate-history" className="m-0 text-heading-sm leading-heading font-semibold">
              {text('historyTitle')}
            </h2>
            <p className="m-0 text-caption text-text-muted">
              {text('historySub', { currency: text(CURRENCY_NAME[currency]) })}
            </p>
          </div>
          {view.failed ? (
            <EmptyState
              icon="warning"
              title={text('adminFailedTitle')}
              description={text('adminFailedText')}
              actions={
                <Button variant="secondary" onClick={view.onRetry}>
                  {text('retry')}
                </Button>
              }
            />
          ) : view.pending ? (
            <SkeletonGroup label={text('loadingAdmin')}>
              <Skeleton className="h-16 w-full" />
            </SkeletonGroup>
          ) : view.rows.length === 0 ? (
            <EmptyState
              art="star"
              title={text('noHistoryTitle')}
              description={text('noHistoryText')}
            />
          ) : (
            <table aria-label={text('historyTable')} className="w-full border-collapse text-data">
              <thead>
                <tr className="text-caption text-text-muted">
                  <th className={CELL}>{text('colFrom')}</th>
                  <th className={CELL}>{text('colReceive')}</th>
                  <th className={CELL}>{text('colGive')}</th>
                  <th className={CELL}>{text('colChange')}</th>
                  <th className={CELL}>{text('colWhere')}</th>
                  <th className={CELL}>{text('colBy')}</th>
                  <th className={CELL}>{text('colNote')}</th>
                </tr>
              </thead>
              <tbody>
                {view.rows.map((r) => (
                  <tr key={r.id}>
                    <td className={`${CELL} tabular-nums`}>{when(r.effectiveAt)}</td>
                    <td className={`${CELL} font-semibold tabular-nums`}>
                      <bdi>{r.receive === null ? '—' : formatRate(r.receive)}</bdi>
                    </td>
                    <td className={`${CELL} tabular-nums`}>
                      <bdi>{r.give === null ? '—' : formatRate(r.give)}</bdi>
                    </td>
                    <td className={`${CELL} text-text-muted`}>{change(text, r)}</td>
                    <td className={CELL}>
                      {r.scope === 'clinic' ? text('scopeClinic') : branchName(r.branchId)}
                    </td>
                    <td className={CELL}>{r.authorName ?? '—'}</td>
                    <td className={`${CELL} text-text-muted`}>
                      {r.reason === null
                        ? (r.note ?? '')
                        : text('reasonPrefix', { reason: r.reason })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {view.more && (
            <Button variant="ghost" onClick={view.onMore} disabled={view.loadingMore}>
              {text('historyMore')}
            </Button>
          )}
        </div>
      </Card>
    </section>
  );
}
