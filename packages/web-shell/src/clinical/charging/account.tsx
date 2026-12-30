// «الحساب» of a plan (slice B-02-08; design/screens/dental-plans/account, account-late, account-none):
// each currency by itself, never added to another, and the invoices it stands on.
import { Badge, Button, Callout, cn, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { dayIn, fullDate } from '../../appointments/time.ts';
import { Line, ROW, ROWS } from '../plans/ask.tsx';
import type { AnyItem } from '../plans/draft.ts';
import { minorOf, type PlanWords, SUM_ORDER } from '../plans/place.ts';
import { Box } from './box.tsx';
import {
  type AccountRead,
  hidesInvoices,
  type PlanAccount,
  type PlanInvoice,
} from './plan-account.ts';
import type { ChargingText } from './words.ts';

type AccountPart = PlanAccount['parts'][number];
interface Words {
  readonly text: ChargingText;
  readonly money: PlanWords['money'];
}
const isZero = (m: { minor: string }) => BigInt(m.minor) === 0n;

function PartCard({
  part,
  waiting,
  words: { text, money },
}: {
  part: AccountPart;
  /** Of treatments that are not done and on no invoice, in minor units. */
  waiting: bigint;
  words: Words;
}) {
  const { currency, agreed, done, invoiced, paid, left, prepaid, overdue } = part;
  const rows = [
    ['agreedSum', agreed],
    ['doneSum', done],
    ['invoicedSum', invoiced],
    ['paidSum', paid],
    ['leftSum', left],
  ] as const;
  return (
    <Box
      level={3}
      data-testid="plan-account-part"
      title={text(`in_${currency}`)}
      end={
        overdue !== null ? (
          <Badge tone="danger">{text('late')}</Badge>
        ) : !isZero(invoiced) && isZero(left) && BigInt(invoiced.minor) >= BigInt(agreed.minor) ? (
          <Badge tone="success">{text('paidAll')}</Badge>
        ) : undefined
      }
    >
      <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-5">
        {rows.map(([key, amount]) => (
          <div key={key} className={cn('min-w-0', key === 'leftSum' && 'max-md:col-span-2')}>
            <dt className="text-caption leading-body text-text-muted">{text(key)}</dt>
            <dd
              className={cn(
                'm-0 tabular-nums',
                key === 'leftSum' ? 'text-heading-sm leading-heading font-bold' : 'font-semibold',
              )}
            >
              <bdi>{money(amount)}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {overdue !== null && (
        <Line icon="warning">
          {text('lateSince', { date: fullDate(overdue.since), amount: money(overdue.amount) })}
        </Line>
      )}
      {waiting > 0n && (
        <Line icon="info">
          {text('notYetBilled', { amount: money(minorOf(currency, waiting)) })}
        </Line>
      )}
      {!isZero(prepaid) && <Line icon="info">{text('prepaid', { amount: money(prepaid) })}</Line>}
    </Box>
  );
}

function stateOf({ state, nextInstallment, balance }: PlanInvoice, { text, money }: Words): string {
  if (state === 'voided') return text('isVoided');
  if (state === 'draft') return '';
  if (isZero(balance)) return text('isPaid');
  if (nextInstallment === null) return text('leftOf', { amount: money(balance) });
  const at = { date: fullDate(nextInstallment.dueDate), amount: money(nextInstallment.amount) };
  return text(nextInstallment.state === 'overdue' ? 'lateOn' : 'nextOn', at);
}

function InvoiceRow({
  invoice,
  words,
  zone,
  onOpen,
}: {
  invoice: PlanInvoice;
  words: Words;
  zone: string;
  onOpen: (id: string) => void;
}) {
  const { text, money } = words;
  const { number, due, kind, issuedAt } = invoice;
  const amount = money(due);
  const isReduced = due.minor !== invoice.total.minor;
  const about = [
    text(`kind_${kind}`),
    ...(issuedAt === null ? [] : [fullDate(dayIn(issuedAt, zone))]),
    ...(isReduced ? [text('reduction')] : []),
  ].join('، ');
  const under = [about, stateOf(invoice, words)].filter((w) => w !== '').join(' · ');
  return (
    <li className={ROW} data-testid="plan-invoice">
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="font-semibold tabular-nums">
          {number === null ? text('draftRow', { amount }) : text('invoiceRow', { number, amount })}
        </b>
        <span className="text-caption leading-body text-text-muted">{under}</span>
      </span>
      <Button
        size="sm"
        aria-label={number === null ? text('openDraft') : text('openInvoice', { number })}
        onClick={() => {
          onOpen(invoice.id);
        }}
      >
        {text('open')}
      </Button>
    </li>
  );
}

/** Accepted, and neither done nor charged. */
const waitingOf = (items: readonly AnyItem[], currency: AccountPart['currency']): bigint =>
  items
    .filter((i) => i.state === 'accepted' && !i.charged && i.net?.currency === currency)
    .reduce((n, i) => n + BigInt(i.net?.minor ?? 0), 0n);

export function Account({
  read,
  items,
  words,
  zone,
  online,
  acts,
  onOpen,
}: {
  read: AccountRead;
  items: readonly AnyItem[];
  words: Words;
  zone: string;
  online: boolean;
  acts: {
    /** Each null: not of this member, or not of the plan now. */
    readonly agree: (() => void) | null;
    readonly pay: (() => void) | null;
    readonly stop: (() => void) | null;
  };
  onOpen: (invoiceId: string) => void;
}) {
  const { text } = words;
  const { data, isError, isFetching, refetch } = read;
  if (data === undefined)
    return isError ? (
      <Callout
        tone="danger"
        action={
          <Button size="sm" loading={isFetching} onClick={() => void refetch()}>
            {text('retry')}
          </Button>
        }
      >
        {text('planLost')}
      </Callout>
    ) : (
      <SkeletonGroup label={text('planLoading')}>
        <SkeletonText lines={6} />
      </SkeletonGroup>
    );
  const { parts, invoices, patientCredit } = data;
  const has = invoices.length > 0;
  const { agree, pay, stop } = acts;
  return (
    <div data-testid="plan-account" className="flex min-w-0 flex-col gap-4">
      {SUM_ORDER.flatMap((c) => parts.filter((p) => p.currency === c)).map((part) => (
        <PartCard
          key={part.currency}
          {...{ part, words }}
          waiting={has ? waitingOf(items, part.currency) : 0n}
        />
      ))}
      {has ? (
        <Box level={3} title={text('planInvoices')}>
          <ul className={ROWS}>
            {invoices.map((invoice) => (
              <InvoiceRow key={invoice.id} {...{ invoice, words, zone, onOpen }} />
            ))}
          </ul>
          {hidesInvoices(data) && <Line icon="info">{text('elsewhere')}</Line>}
        </Box>
      ) : (
        <Callout title={text('noInvoiceTitle')}>
          {hidesInvoices(data)
            ? text('elsewhere')
            : text(agree === null ? 'noInvoiceRead' : 'noInvoiceText')}
        </Callout>
      )}
      {!isZero(patientCredit) && (
        <Line icon="wallet-money">
          {text('patientCredit', { amount: words.money(patientCredit) })}
        </Line>
      )}
      <div className="flex flex-wrap gap-2 empty:hidden">
        {pay !== null && (
          <Button variant="primary" startIcon="wallet-money" disabled={!online} onClick={pay}>
            {text('pay')}
          </Button>
        )}
        {agree !== null && (
          <Button
            startIcon="wallet-money"
            {...(pay === null ? { variant: 'primary' as const } : {})}
            disabled={!online}
            onClick={agree}
          >
            {text('agree')}
          </Button>
        )}
        {stop !== null && (
          <Button disabled={!online} onClick={stop}>
            {text('stopOrRemove')}
          </Button>
        )}
      </div>
    </div>
  );
}
