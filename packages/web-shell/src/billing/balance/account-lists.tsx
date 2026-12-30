// «الفواتير المفتوحة» and «الحركات» in A-03's chart (slice A-06-11b; drawing `A06Balance`;
// criterion 45; improvement 15): the patient's open invoices oldest first (number, date, doctor,
// what is left of the total, the next installment), each opening the invoice drawer for
// `billing.charge`; and the movements newest first (time in the branch's zone, kind, number,
// amount, who), a page at a time, an invoice's number opening it for whoever charges, refunds or
// voids. Both read with `billing.view` and draw nothing on a 404.
import {
  Badge,
  Button,
  Callout,
  Card,
  CardBody,
  EmptyState,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import {
  accountAccess,
  BalanceReadError,
  type PatientMovement,
  usePatientBalance,
  usePatientMovements,
} from '../account-data.ts';
import { useBillingContext } from '../data.ts';
import { dayIn, timeIn } from '../format.ts';
import { InvoiceDrawer } from '../invoice/drawer.tsx';
import { amountText, STATE_TONE } from '../invoice/view.ts';
import { INVOICE_STATE, useBillingText } from '../text.ts';

const CELL = 'border-b border-border-default px-2 py-2 text-start';
const dayText = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

function useZone(tenantId: string): string {
  const session = useSignedIn();
  const branchId = session?.branchId ?? null;
  return (
    useBillingContext(tenantId, branchId ?? '', branchId !== null).data?.timeZone ?? 'Asia/Damascus'
  );
}

export function OpenInvoicesCard({ tenantId, patientId }: { tenantId: string; patientId: string }) {
  const text = useBillingText();
  const session = useSignedIn();
  const access = accountAccess(session);
  const query = usePatientBalance(tenantId, patientId, access.view);
  const timeZone = useZone(tenantId);
  const [open, setOpen] = useState<string | null>(null);
  if (!access.view || session === undefined) return null;
  if (query.error instanceof BalanceReadError) return null;
  const b = query.data;
  return (
    <div data-testid="open-invoices-card">
      <Card aria-labelledby="open-invoices-title">
        <CardBody className="flex flex-col gap-3">
          <h2 id="open-invoices-title" className="m-0 text-heading-sm font-semibold">
            {text('balOpenTitle')}
          </h2>
          {b === undefined ? (
            <SkeletonGroup label={text('balLoading')}>
              <SkeletonText lines={3} />
            </SkeletonGroup>
          ) : b.openInvoices.length === 0 ? (
            <EmptyState
              icon="check-circle"
              title={text(b.hasInvoices ? 'balOpenNoneTitle' : 'balNever')}
              description={text(b.hasInvoices ? 'balOpenNoneText' : 'balNeverText')}
            />
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {b.openInvoices.map((o) => (
                <li
                  key={o.id}
                  data-slot="open-invoice"
                  className="flex flex-wrap items-center gap-3 border-b border-border-default py-2 text-data"
                >
                  <span className="flex flex-1 flex-col">
                    <strong>{text('invNumbered', { number: o.number ?? '' })}</strong>
                    <span className="text-caption text-text-muted">
                      {[
                        o.issuedAt === null ? '' : dayText(dayIn(o.issuedAt, timeZone)),
                        o.doctor.name ?? '',
                        o.planName ?? '',
                      ]
                        .filter((s) => s !== '')
                        .join(' · ')}
                    </span>
                  </span>
                  <span className="tabular-nums">
                    <bdi>
                      {text('balOpenLeft', {
                        balance: amountText(text, o.balance),
                        total: amountText(text, o.total),
                      })}
                    </bdi>
                  </span>
                  <Badge tone={STATE_TONE[o.state]}>{text(INVOICE_STATE[o.state])}</Badge>
                  {access.charge && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setOpen(o.id);
                      }}
                    >
                      {text('balOpenInvoice')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
        {open !== null && (
          <InvoiceDrawer
            tenantId={tenantId}
            session={session}
            target={{ kind: 'read', invoiceId: open }}
            onClose={() => {
              setOpen(null);
              void query.refetch();
            }}
          />
        )}
      </Card>
    </div>
  );
}

const MOVE_WORD = {
  invoice: 'moveInvoice',
  receipt: 'moveReceipt',
  deposit: 'moveDeposit',
  refund: 'moveRefund',
  void: 'moveVoid',
  reduction: 'moveReduction',
  credit_applied: 'moveCredit',
} as const;

export function MovementsCard({ tenantId, patientId }: { tenantId: string; patientId: string }) {
  const text = useBillingText();
  const session = useSignedIn();
  const access = accountAccess(session);
  const balance = usePatientBalance(tenantId, patientId, access.view);
  const query = usePatientMovements(tenantId, patientId, access.view);
  const timeZone = useZone(tenantId);
  const [open, setOpen] = useState<string | null>(null);
  if (!access.view || session === undefined) return null;
  // Paid ones too: the open invoices' list does not hold them, and a refund starts from there.
  const opens = access.charge || access.refund || access.void;
  if (balance.error instanceof BalanceReadError && balance.error.status === 404) return null;
  const items: PatientMovement[] = query.data?.pages.flatMap((p) => p.items) ?? [];
  const when = (iso: string) => `${dayText(dayIn(iso, timeZone))} ${timeIn(iso, timeZone)}`;
  return (
    <div data-testid="movements-card">
      <Card aria-labelledby="movements-title">
        <CardBody className="flex flex-col gap-3">
          <div className="flex flex-col">
            <h2 id="movements-title" className="m-0 text-heading-sm font-semibold">
              {text('moveTitle')}
            </h2>
            <span className="text-caption text-text-muted">{text('moveSub')}</span>
          </div>
          {query.isPending ? (
            <SkeletonGroup label={text('balLoading')}>
              <SkeletonText lines={3} />
            </SkeletonGroup>
          ) : query.isError && items.length === 0 ? (
            // A failed read is not "no movements".
            <Callout tone="danger" data-kind="movements-failed" title={text('balFailedTitle')}>
              {text('balFailedText')}
            </Callout>
          ) : items.length === 0 ? (
            <EmptyState
              icon="file-text"
              title={text('moveNoneTitle')}
              description={text('moveNoneText')}
            />
          ) : (
            <table aria-label={text('moveTitle')} className="w-full border-collapse text-data">
              <thead>
                <tr className="text-caption text-text-muted">
                  <th className={CELL}>{text('moveColAt')}</th>
                  <th className={CELL}>{text('moveColKind')}</th>
                  <th className={CELL}>{text('moveColNumber')}</th>
                  <th className={CELL}>{text('moveColAmount')}</th>
                  <th className={CELL}>{text('moveColBy')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((m) => (
                  <tr key={`${m.ref}-${m.kind}-${m.at}`}>
                    <td className={`${CELL} tabular-nums`}>
                      <bdi>{when(m.at)}</bdi>
                    </td>
                    <td className={CELL}>{text(MOVE_WORD[m.kind])}</td>
                    <td className={`${CELL} whitespace-nowrap tabular-nums`}>
                      {opens && (m.kind === 'invoice' || m.kind === 'void') && m.number !== null ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          // Its padding goes out of the cell: the number stands under the others.
                          className="-ms-3 in-data-[density=compact]:-ms-2"
                          aria-label={text('moveOpenInvoice', { number: m.number })}
                          onClick={() => {
                            setOpen(m.ref);
                          }}
                        >
                          <bdi>{m.number}</bdi>
                        </Button>
                      ) : (
                        <bdi>{m.number ?? '—'}</bdi>
                      )}
                    </td>
                    <td className={`${CELL} tabular-nums`}>
                      <bdi>{amountText(text, m.amount)}</bdi>
                    </td>
                    <td className={CELL}>{m.byName ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {query.hasNextPage && (
            <div>
              <Button
                variant="ghost"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {text('moveMore')}
              </Button>
            </div>
          )}
        </CardBody>
        {open !== null && (
          <InvoiceDrawer
            tenantId={tenantId}
            session={session}
            target={{ kind: 'read', invoiceId: open }}
            onClose={() => {
              setOpen(null);
              void query.refetch();
            }}
          />
        )}
      </Card>
    </div>
  );
}
