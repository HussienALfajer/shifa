// «الحساب» in A-03's chart (slice A-06-11b; drawing `A06Balance` states `owes`, `overdue`,
// `credit`, `both`, `clear`, `never`, `doctor`, `loading`, `error`; criterion 45; gaps 27–29;
// improvement 14): what the patient owes per currency with today's equivalents and the rates' time,
// the credit with when it was taken, the approximate total «للاطلاع», the plan's next or overdue
// installment, and for `billing.charge` «دفع الكل، الأقدم أولًا» (the newest open invoice, paid
// with this branch's earlier ones, oldest first), «دفع القسط المتأخر» and «عربون أو رصيد» (a
// deposit with no invoice). A doctor reads it for own patients only (the server answers 404
// otherwise, and nothing is drawn); a failure says so and leaves the rest of the chart working.
import {
  Badge,
  Button,
  Callout,
  Card,
  CardBody,
  Icon,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import {
  accountAccess,
  BalanceReadError,
  type PatientBalance,
  usePatientBalance,
} from '../account-data.ts';
import { useBillingContext } from '../data.ts';
import { timeIn } from '../format.ts';
import { InvoiceDrawer, type InvoiceTarget } from '../invoice/drawer.tsx';
import { amountText } from '../invoice/view.ts';
import { PayDialog } from '../pay/dialog.tsx';
import { CURRENCY_DEFINITE, useBillingText } from '../text.ts';

const dayText = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

export function BalanceCard({ tenantId, patientId }: { tenantId: string; patientId: string }) {
  const text = useBillingText();
  const session = useSignedIn();
  const access = accountAccess(session);
  const query = usePatientBalance(tenantId, patientId, access.view);
  const branchId = session?.branchId ?? null;
  const ctx = useBillingContext(tenantId, branchId ?? '', access.view && branchId !== null).data;
  const [target, setTarget] = useState<InvoiceTarget | null>(null);
  const [deposit, setDeposit] = useState(false);
  if (!access.view || session === undefined) return null;
  if (query.error instanceof BalanceReadError && query.error.status === 404) return null;
  const timeZone = ctx?.timeZone ?? 'Asia/Damascus';
  const b = query.data;
  const state = b === undefined ? null : stateOf(b);
  const badge = state === null ? null : BADGE[state];
  const ratesAt = b?.owes[0]?.equivalents.ratesAt ?? b?.credit.equivalents.ratesAt ?? null;
  // Offline (A-06-13, `A06Balance` `offline`): the read got no answer; the last one stays, with its
  // time, and paying waits for the connection (the chart is no reception desk).
  const stale = query.isError && b !== undefined && !(query.error instanceof BalanceReadError);
  const canPay = access.charge && ctx?.session?.state === 'open' && !stale;

  return (
    <div data-testid="balance-card">
      <Card aria-labelledby="balance-title">
        <CardBody className="flex flex-col gap-3">
          <div className="flex items-start gap-2">
            <div className="flex flex-1 flex-col">
              <h2 id="balance-title" className="m-0 text-heading-sm font-semibold">
                {text('balTitle')}
              </h2>
              {stale ? (
                <span className="text-caption text-text-muted">
                  {text('asOfOffline', {
                    time: timeIn(new Date(query.dataUpdatedAt).toISOString(), timeZone),
                  })}
                </span>
              ) : (
                ratesAt !== null && (
                  <span className="text-caption text-text-muted">
                    {text('balRatesAt', { time: timeIn(ratesAt, timeZone) })}
                  </span>
                )
              )}
            </div>
            {badge !== null && <Badge tone={badge[1]}>{text(badge[0])}</Badge>}
          </div>
          {query.isPending ? (
            <SkeletonGroup label={text('balLoading')}>
              <SkeletonText lines={4} />
            </SkeletonGroup>
          ) : b === undefined ? (
            <Callout tone="danger" data-kind="balance-failed" title={text('balFailedTitle')}>
              {text('balFailedText')}
            </Callout>
          ) : (
            <>
              {stale && (
                <Callout
                  tone="info"
                  data-kind="balance-offline"
                  title={text('balOfflineTitle', {
                    time: timeIn(new Date(query.dataUpdatedAt).toISOString(), timeZone),
                  })}
                >
                  {text('balOfflineText')}
                </Callout>
              )}
              <Figures b={b} />
              {access.charge && (
                <div className="flex flex-wrap items-center gap-2">
                  {b.nextInstallment?.state === 'overdue' ? (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={!canPay}
                      onClick={() => {
                        const id = b.nextInstallment?.invoiceId;
                        if (id !== undefined) setTarget({ kind: 'read', invoiceId: id, pay: true });
                      }}
                    >
                      {text('planPayLate')}
                    </Button>
                  ) : (
                    b.openInvoices.length > 0 && (
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={!canPay}
                        onClick={() => {
                          const newest = b.openInvoices.at(-1);
                          if (newest) setTarget({ kind: 'read', invoiceId: newest.id, pay: true });
                        }}
                      >
                        {text('balPayAll')}
                      </Button>
                    )
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!canPay}
                    onClick={() => {
                      setDeposit(true);
                    }}
                  >
                    {text('balDeposit')}
                  </Button>
                  {!canPay && (
                    <span className="text-caption text-text-muted">
                      {text('invOpenDrawerFirst')}
                    </span>
                  )}
                </div>
              )}
            </>
          )}
        </CardBody>
        {target !== null && (
          <InvoiceDrawer
            tenantId={tenantId}
            session={session}
            target={target}
            onClose={() => {
              setTarget(null);
              void query.refetch();
            }}
          />
        )}
        {deposit && ctx !== undefined && (
          <PayDialog
            tenantId={tenantId}
            session={session}
            inv={null}
            ctx={ctx}
            mode="deposit"
            patientId={patientId}
            onClose={() => {
              setDeposit(false);
              void query.refetch();
            }}
          />
        )}
      </Card>
    </div>
  );
}

type BalanceState = 'owes' | 'overdue' | 'credit' | 'clear';

const BADGE = {
  owes: ['balBadgeOwes', 'warning'],
  overdue: ['planBadgeOverdue', 'warning'],
  credit: ['balBadgeCredit', 'success'],
  clear: ['balBadgeClear', 'neutral'],
} as const;

function stateOf(b: PatientBalance): BalanceState {
  if (b.nextInstallment?.state === 'overdue') return 'overdue';
  if (b.owes.length > 0) return 'owes';
  if (b.credit.amount.minor !== '0') return 'credit';
  return 'clear';
}

function Figures({ b }: { b: PatientBalance }) {
  const text = useBillingText();
  const eq = (items: readonly { currency: string; minor: string }[]) =>
    items.length === 0
      ? ''
      : text('balEquivalent', { amounts: items.map((m) => amountText(text, m)).join(' · ') });
  const credit = b.credit.amount.minor !== '0';
  const next = b.nextInstallment;
  return (
    <>
      {next?.state === 'overdue' && (
        <Callout
          tone="warning"
          title={text('balLateTitle', { late: text('planLateDays', { count: next.overdueDays }) })}
        >
          {text('balLateText', {
            amount: amountText(text, next.amount),
            date: dayText(next.dueDate),
          })}
        </Callout>
      )}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {b.owes.map((o) => (
          <li key={o.amount.currency} className="flex flex-col">
            <span className="text-caption text-text-muted">
              {text('balOwesIn', {
                currency: text(CURRENCY_DEFINITE[o.amount.currency]),
              })}
            </span>
            <b className="text-heading-sm tabular-nums">
              <bdi>{amountText(text, o.amount)}</bdi>
            </b>
            <span className="text-caption text-text-muted">{eq(o.equivalents.items)}</span>
          </li>
        ))}
        {credit && (
          <li className="flex flex-col text-status-success-fg">
            <span className="text-caption">{text('balCredit')}</span>
            <b className="text-heading-sm tabular-nums">
              <bdi>{amountText(text, b.credit.amount)}</bdi>
            </b>
            <span className="text-caption text-text-muted">
              {[
                b.credit.since === null
                  ? ''
                  : text('balCreditSince', { date: dayText(b.credit.since.slice(0, 10)) }),
                eq(b.credit.equivalents.items),
              ]
                .filter((s) => s !== '')
                .join(' · ')}
            </span>
          </li>
        )}
      </ul>
      {b.owes.length === 0 && !credit && (
        <p className="m-0 flex items-center gap-2 text-data">
          <Icon name="check-circle" />
          {text(b.hasInvoices ? 'balClear' : 'balNever')}
        </p>
      )}
      {b.approxTotalBase !== null && b.owes.length > 0 && (
        <p className="m-0 text-data">
          {text('balApprox', { amount: amountText(text, b.approxTotalBase) })}
          <span className="ms-2 text-caption text-text-muted">
            {text(credit ? 'balApproxAfterCredit' : 'balApproxNote')}
          </span>
        </p>
      )}
      {next !== null && next.state !== 'overdue' && (
        <p className="m-0 flex justify-between gap-3 text-data">
          <span className="text-text-muted">{text('balNext')}</span>
          <b className="tabular-nums">
            <bdi>{`${dayText(next.dueDate)} · ${amountText(text, next.amount)}`}</bdi>
          </b>
        </p>
      )}
    </>
  );
}
