// Writes of the price list (slice A-06-04a), for BillingServicesService inside its transaction:
// the branch prices checked and written, their history rows, and the audit row (codes only).
import {
  placeKey,
  type ServiceBranchPrice,
  type ServiceChangeKind,
  type ValidationIssueReason,
} from '@shifa/contracts';
import { auditEvent, serviceBranchPrice, servicePriceEvent, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, eq } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import type { ServiceRow } from './services-store.ts';
import { activeBranches } from './settings-store.ts';

export function invalid(path: string, reason: ValidationIssueReason) {
  return new RequestValidationError([{ path, code: 'custom', reason }]);
}

/**
 * A service name's folded key (as A-04's names), or 400 on `body.name` when it cannot be told
 * apart (only marks or a tatweel: empty) or its normal form outgrows the stored 60 characters.
 */
export function serviceNameKey(name: string): string {
  const key = placeKey(name);
  if (key.length === 0 || key.length > 60) {
    throw new RequestValidationError([{ path: 'body.name', code: 'invalid_value' }]);
  }
  return key;
}

interface Amount {
  currency: Currency;
  minor: bigint;
}

/** One history row to write. */
export interface PriceEvent {
  kind: ServiceChangeKind;
  branchId?: string;
  from?: Amount | null;
  to?: Amount | null;
}

const PRICE_MAX = 999_999_999_999_999n;

/** Branch prices as a map, checked: the clinic's active branches, once each, in `currency`. */
export async function checkedBranchPrices(
  tx: Tx,
  prices: readonly ServiceBranchPrice[],
  currency: Currency,
): Promise<Map<string, bigint>> {
  const branches = new Set((await activeBranches(tx)).map((b) => b.id));
  const out = new Map<string, bigint>();
  for (const [i, p] of prices.entries()) {
    const at = `body.branchPrices.${String(i)}`;
    if (!branches.has(p.branchId) || out.has(p.branchId)) throw invalid(`${at}.branchId`, 'branch');
    if (p.price.currency !== currency) {
      throw invalid(`${at}.price.currency`, 'branch_price_currency');
    }
    const minor = BigInt(p.price.minor);
    if (minor < 0n) {
      throw new RequestValidationError([{ path: `${at}.price.minor`, code: 'too_small' }]);
    }
    // The service price's own cap (`PriceMinor`, 15 digits), so totals stay inside a bigint.
    if (minor > PRICE_MAX) {
      throw new RequestValidationError([{ path: `${at}.price.minor`, code: 'too_big' }]);
    }
    out.set(p.branchId, minor);
  }
  return out;
}

/** The history rows of a move from `before` to `after` (a currency change touches every row). */
export function branchEvents(
  before: ReadonlyMap<string, bigint>,
  after: ReadonlyMap<string, bigint>,
  fromCurrency: Currency,
  toCurrency: Currency,
): PriceEvent[] {
  const branches = [...new Set([...before.keys(), ...after.keys()])].sort();
  return branches.flatMap((branchId) => {
    const from = before.get(branchId);
    const to = after.get(branchId);
    if (from === to && fromCurrency === toCurrency) return [];
    return [
      {
        kind: 'branch_price' as const,
        branchId,
        from: from === undefined ? null : { currency: fromCurrency, minor: from },
        to: to === undefined ? null : { currency: toCurrency, minor: to },
      },
    ];
  });
}

/** Every branch price of the service removed (before its currency moves: their key holds it). */
export async function clearBranchPrices(tx: Tx, serviceId: string): Promise<void> {
  await tx.delete(serviceBranchPrice).where(eq(serviceBranchPrice.serviceId, serviceId));
}

/** Makes the service's branch prices `after` (in the row's currency): removed ones deleted. */
export async function writeBranchPrices(
  tx: Tx,
  row: ServiceRow,
  before: ReadonlyMap<string, bigint>,
  after: ReadonlyMap<string, bigint>,
): Promise<void> {
  for (const branchId of before.keys()) {
    if (after.has(branchId)) continue;
    await tx
      .delete(serviceBranchPrice)
      .where(
        and(eq(serviceBranchPrice.serviceId, row.id), eq(serviceBranchPrice.branchId, branchId)),
      );
  }
  for (const [branchId, minor] of after) {
    if (before.get(branchId) === minor) continue;
    await tx
      .insert(serviceBranchPrice)
      .values({
        tenantId: row.tenantId,
        serviceId: row.id,
        branchId,
        currency: row.currency,
        priceMinor: minor,
      })
      .onConflictDoUpdate({
        target: [
          serviceBranchPrice.tenantId,
          serviceBranchPrice.serviceId,
          serviceBranchPrice.branchId,
        ],
        set: { priceMinor: minor },
      });
  }
}

export async function writeEvents(
  tx: Tx,
  scope: RequestScope,
  serviceId: string,
  at: Date,
  events: readonly PriceEvent[],
): Promise<void> {
  for (const e of events) {
    await tx.insert(servicePriceEvent).values({
      tenantId: scope.tenantId,
      serviceId,
      kind: e.kind,
      branchId: e.branchId ?? null,
      fromCurrency: e.from?.currency ?? null,
      fromMinor: e.from?.minor ?? null,
      toCurrency: e.to?.currency ?? null,
      toMinor: e.to?.minor ?? null,
      createdBy: scope.userId,
      createdAt: at,
    });
  }
}

export async function auditService(
  tx: Tx,
  scope: RequestScope,
  input: {
    requestId: string;
    targetId: string;
    event: 'billing.service_created' | 'billing.service_changed';
    data: Record<string, string | number | boolean | string[]>;
  },
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId: input.targetId,
    event: input.event,
    requestId: input.requestId,
    data: input.data,
  });
}
