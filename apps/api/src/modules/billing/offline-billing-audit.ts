// What the clinic's log keeps of offline cash (security review of the offline fixes, S4, S5):
// * `billing.offline_refused`: a billing command that saved nothing (rejected, or a conflict), with
//   its type, code, device and the cash it named per currency. The device keeps such a row about a
//   week; this one stays, of cash that moved and is recorded nowhere. Nothing reads it yet
//   (docs/backlog/billing.md);
// * `billing.rate_superseded`: a receipt or an invoice worked out with a rate no longer in force,
//   with that rate's id and the id of the one in its place.
// Ids, codes and amounts only: never a name, a number of a patient or an invoice line's text.
import type { OfflineCommandEnvelope, OfflineOutcome } from '@shifa/contracts';
import { auditEvent, type OfflineStoredResult, type Tx } from '@shifa/db';
import { type Currency, isCurrency } from '@shifa/money';
import type { RequestScope } from '../../access/index.ts';
import type { ReplacedRate } from './offline-rates.ts';

const BILLING: ReadonlySet<string> = new Set(['issue_invoice', 'pay', 'deposit', 'refund']);

/** «SYP 150000»: the cash the payload names per currency; it may be one no schema accepted. */
function amountsOf(payload: unknown): string[] {
  const { tenders, refundLines } = (payload ?? {}) as Record<string, unknown>;
  const sums = new Map<Currency, bigint>();
  const lines = [tenders, refundLines].flatMap((l): unknown[] => (Array.isArray(l) ? l : []));
  for (const line of lines) {
    const { currency, amount } = (line ?? {}) as Record<string, unknown>;
    if (typeof currency !== 'string' || !isCurrency(currency)) continue;
    if (typeof amount !== 'string' || !/^\d{1,15}$/.test(amount)) continue;
    sums.set(currency, (sums.get(currency) ?? 0n) + BigInt(amount));
  }
  return [...sums].map(([currency, minor]) => `${currency} ${minor.toString()}`);
}

/** Logs a billing command that saved nothing; any other command or answer writes no row. */
export async function auditRefused(
  tx: Tx,
  scope: RequestScope,
  input: {
    requestId: string;
    deviceId: string;
    command: OfflineCommandEnvelope;
    outcome: OfflineOutcome;
    result: OfflineStoredResult;
  },
): Promise<void> {
  const { command, outcome, result } = input;
  const code = result.rejected?.code ?? result.conflict?.code;
  if (!BILLING.has(command.type) || code === undefined) return;
  if (result.receiptId || result.invoiceId) return;
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId: command.commandId,
    event: 'billing.offline_refused',
    requestId: input.requestId,
    data: {
      type: command.type,
      outcome,
      code,
      amounts: amountsOf(command.payload),
      deviceId: input.deviceId,
    },
  });
}

/** Logs the rates a saved receipt or invoice used that another had replaced; none: no row. */
export async function auditReplacedRates(
  tx: Tx,
  scope: RequestScope,
  input: {
    requestId: string;
    targetId: string;
    type: 'issue_invoice' | 'pay' | 'deposit' | 'refund';
    replaced: readonly ReplacedRate[];
  },
): Promise<void> {
  if (input.replaced.length === 0) return;
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId: input.targetId,
    event: 'billing.rate_superseded',
    requestId: input.requestId,
    data: {
      type: input.type,
      seen: input.replaced.map((r) => r.seen),
      current: input.replaced.map((r) => r.current ?? 'none'),
    },
  });
}
