// «حساب الزيارة» beside the teeth (slice B-02-08; design/screens/dental-plans/today, today-issued,
// today-assistant): what the visit puts on the patient's account, each currency by itself, and which of
// it was added now. Only shown: it is changed by what is done on the teeth, or on the note.
import type { Currency } from '@shifa/money';
import { Badge, Button, Callout, cn, SkeletonGroup, SkeletonText } from '@shifa/ui';
import type { WireMoney } from '../../billing/format.ts';
import type { Invoice } from '../../billing/invoice-data.ts';
import type { Visit } from '../data.ts';
import { Panel } from '../panel.tsx';
import { Line, ROW, ROWS } from '../plans/ask.tsx';
import { minorOf, SUM_ORDER, usePlanWords } from '../plans/place.ts';
import type { TeethView } from '../teeth/teeth-view.ts';
import { withTeeth } from './line-name.ts';
import { reducedOf } from './reduced.ts';
import { useVisitMoney } from './visit-money.tsx';
import { useChargingText } from './words.ts';

/** One badge for each invoice that was issued; one for all that were not. */
function States({ invoices }: { invoices: readonly Invoice[] }) {
  const text = useChargingText();
  const issued = invoices.filter((i) => i.state !== 'draft');
  if (invoices.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-2">
      {issued.map((i) => (
        <Badge key={i.id} tone={i.state === 'voided' ? 'neutral' : 'info'}>
          {text(i.state === 'voided' ? 'invoiceVoided' : 'invoiceIssued', {
            number: i.number ?? '',
          })}
        </Badge>
      ))}
      {issued.length < invoices.length && <Badge>{text('notIssued')}</Badge>}
    </span>
  );
}

const GONE = 'text-text-muted line-through';
const leftOf = (total: WireMoney, less: bigint): WireMoney => ({
  ...total,
  minor: String(BigInt(total.minor) - less),
});

function sumsOf(invoices: readonly Invoice[]): WireMoney[] {
  const live = invoices.filter((i) => i.state !== 'voided');
  return SUM_ORDER.flatMap((currency) => {
    const here = live.filter((i) => i.currency === currency);
    if (here.length === 0) return [];
    return [
      minorOf(
        currency,
        here.reduce((n, i) => n + BigInt(i.due.minor), 0n),
      ),
    ];
  });
}

export function VisitAccount({ visit, view }: { visit: Visit; view: TeethView }) {
  const text = useChargingText(visit.patient.sex);
  const words = usePlanWords();
  const { money } = words;
  const { sees, invoices, isReading, isLost, retry } = useVisitMoney();
  const added = new Set(
    [...view.charged.values()].flatMap((c) =>
      c.charges.flatMap((one) => (one.how === 'added' ? [one.lineId] : [])),
    ),
  );
  /** Undone, or done as something else, after its invoice was issued. */
  const waiting = new Set(
    [...view.charged.values()].flatMap((c) =>
      c.charges.flatMap((one) => (one.how === 'waits_for_review' ? [one.lineId] : [])),
    ),
  );
  const { services } = visit;
  if (!sees)
    return (
      <Panel title={text('visitAccount')} data-testid="visit-account">
        <p className="m-0 text-caption leading-body text-text-muted">{text('accountHidden')}</p>
      </Panel>
    );
  const own = [...new Set(services.map((s) => s.invoiceId))].flatMap(
    (id) => invoices.get(id) ?? [],
  );
  // One that was not read would make a smaller sum of the others.
  const isWhole = services.every((s) => invoices.has(s.invoiceId));
  const sums = isWhole ? sumsOf(own) : [];
  const lines = new Map(own.flatMap((i) => i.lines.map((l) => [l.id, { line: l, invoice: i }])));
  // An issued one beside a draft: each line says which it is on.
  const isMixed = new Set(own.map((i) => i.state === 'draft')).size > 1;
  const reduced = new Map(own.flatMap((i) => [...reducedOf(i)]));
  return (
    <Panel
      title={text('visitAccount')}
      action={<States invoices={own} />}
      data-testid="visit-account"
    >
      {services.length === 0 && (
        <p className="m-0 text-caption leading-body text-text-muted">{text('accountEmpty')}</p>
      )}
      {services.length > 0 && isReading && own.length === 0 && (
        <SkeletonGroup label={text('accountLoading')}>
          <SkeletonText lines={2} />
        </SkeletonGroup>
      )}
      {isLost && (
        <Callout
          tone="warning"
          action={
            <Button size="sm" onClick={retry}>
              {text('retry')}
            </Button>
          }
        >
          {text('accountLost')}
        </Callout>
      )}
      {services.length > 0 && !(isReading && own.length === 0) && (
        <ul className={ROWS}>
          {services.map((s) => {
            const at = lines.get(s.invoiceLineId);
            const isWaiting = waiting.has(s.invoiceLineId);
            const isNew = added.has(s.invoiceLineId) && !isWaiting;
            const isIssued = at !== undefined && at.invoice.state !== 'draft';
            const out = reduced.get(s.invoiceLineId);
            const isGone = out?.isWhole === true;
            const under = [
              ...(out === undefined ? [] : [text(isGone ? 'lineOut' : 'lineLess', out)]),
              ...(s.quantity > 1 ? [text('units', { count: s.quantity })] : []),
              ...(isMixed && isIssued
                ? [text('lineOn', { number: at.invoice.number ?? '' })]
                : isNew
                  ? [text(isIssued ? 'lineIssued' : 'lineNew')]
                  : isMixed && at !== undefined
                    ? [text('lineDraft')]
                    : []),
              ...(isWaiting ? [text('lineWaits')] : []),
            ];
            return (
              <li
                key={s.invoiceLineId}
                className={cn(
                  ROW,
                  'flex-nowrap',
                  isNew && '-mx-2 rounded-control bg-status-success-bg px-2',
                )}
                data-new={isNew ? 'true' : undefined}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className={cn('font-semibold', isGone && GONE)}>
                    {withTeeth(words, { name: s.name, teeth: at?.line.teeth ?? [] })}
                  </b>
                  {under.length > 0 && (
                    <small className="text-caption leading-body text-text-muted">
                      {under.join(' · ')}
                    </small>
                  )}
                </span>
                {at !== undefined && (
                  <bdi className={cn('shrink-0 tabular-nums', isGone && GONE)}>
                    {money(
                      isGone || out === undefined ? at.line.total : leftOf(at.line.total, out.less),
                    )}
                  </bdi>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {sums.length > 0 && (
        <dl className="m-0 flex flex-wrap gap-x-8 gap-y-3 border-t border-border-default pt-3">
          {sums.map((sum) => (
            <div key={sum.currency}>
              <dt className="text-caption leading-body text-text-muted">
                {text(`in_${sum.currency as Currency}`)}
              </dt>
              <dd className="m-0 text-heading-sm leading-heading font-semibold tabular-nums">
                <bdi>{money(sum)}</bdi>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {sums.length > 1 && <Line icon="info">{text('invoiceEach')}</Line>}
    </Panel>
  );
}
