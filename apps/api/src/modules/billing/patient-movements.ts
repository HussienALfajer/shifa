// The patient's billing movements (spec A-06 criterion 45; A-06-01 improvement 15; slice A-06-07;
// contract row «الحركات»): invoices issued, receipts, deposits, refunds, voids, reductions and credit spent,
// newest first, `MOVEMENTS_PAGE` at a time. The order is (time, rank, id, kind) descending and the cursor
// is the last item's key, so a page never repeats or skips a movement written meanwhile. A
// patient's movements are few (one clinic's visits), so they are gathered and ordered here.
import { MOVEMENTS_PAGE, type PatientMovements } from '@shifa/contracts';
import {
  invoice,
  invoiceReduction,
  patientCreditEntry,
  receipt,
  receiptLine,
  type Tx,
} from '@shifa/db';
import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { memberNames, money, numberText, userNames } from './invoices-store.ts';
import type { PatientReach } from './patient-reach.ts';
import { receiptNumber } from './receipts-store.ts';

type PatientMovement = PatientMovements['items'][number];

interface Row extends PatientMovement {
  byUser?: string | null;
  byMember?: string | null;
}

type Key = [at: string, rank: string, ref: string, kind: string];

/**
 * At one instant an invoice is issued before it is paid and voided last, so the rank orders kinds
 * that share a time; the id then the kind settle the rest.
 */
const RANK: Readonly<Record<PatientMovement['kind'], string>> = {
  invoice: '0',
  receipt: '1',
  deposit: '1',
  credit_applied: '1',
  refund: '2',
  reduction: '3',
  void: '3',
};

const keyOf = (m: PatientMovement): Key => [m.at, RANK[m.kind], m.ref, m.kind];

/** -1 when `a` comes before `b` (newer first). */
function compare(a: Key, b: Key): number {
  for (let i = 0; i < 4; i += 1) {
    const x = a[i] ?? '';
    const y = b[i] ?? '';
    if (x !== y) return x > y ? -1 : 1;
  }
  return 0;
}

const badCursor = () =>
  new RequestValidationError([{ path: 'query.cursor', code: 'invalid_format' }]);

function encode(key: Key): string {
  return Buffer.from(JSON.stringify(key)).toString('base64url');
}

function decode(cursor: string): Key {
  let value: unknown;
  try {
    value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    throw badCursor();
  }
  if (
    !Array.isArray(value) ||
    value.length !== 4 ||
    !value.every((v): v is string => typeof v === 'string')
  ) {
    throw badCursor();
  }
  return [value[0], value[1], value[2], value[3]] as Key;
}

async function invoiceRows(tx: Tx, reach: PatientReach): Promise<Row[]> {
  const rows = await tx
    .select()
    .from(invoice)
    .where(
      and(
        inArray(invoice.patientId, reach.ids),
        inArray(invoice.branchId, reach.branches),
        isNotNull(invoice.issuedAt),
      ),
    );
  return rows.flatMap((r): Row[] => {
    const base = {
      number: numberText(r),
      amount: money(r.currency, r.totalMinor),
      ref: r.id,
      byName: null,
    };
    const out: Row[] = [];
    if (r.issuedAt) {
      out.push({ ...base, at: r.issuedAt.toISOString(), kind: 'invoice', byUser: r.issuedBy });
    }
    if (r.voidedAt) {
      out.push({ ...base, at: r.voidedAt.toISOString(), kind: 'void', byUser: r.voidedBy });
    }
    return out;
  });
}

async function reductionRows(tx: Tx, reach: PatientReach): Promise<Row[]> {
  const rows = await tx
    .select({ reduction: invoiceReduction, of: invoice })
    .from(invoiceReduction)
    .innerJoin(invoice, eq(invoice.id, invoiceReduction.invoiceId))
    .where(and(inArray(invoice.patientId, reach.ids), inArray(invoice.branchId, reach.branches)));
  return rows.map(({ reduction: r, of }) => ({
    ...{ at: r.createdAt.toISOString(), kind: 'reduction', number: numberText(of) },
    ...{ amount: money(of.currency, r.amountMinor), byName: null, ref: of.id, byUser: r.createdBy },
  }));
}

async function receiptRows(tx: Tx, reach: PatientReach): Promise<Row[]> {
  const rows = await tx
    .select({
      receipt,
      // Cash in less cash out in base; credit spent is its own movement.
      net: sql<string>`coalesce(sum(case when ${receiptLine.credit} then 0
        when ${receiptLine.direction} = 'in' then ${receiptLine.baseEquivalentMinor}
        else -${receiptLine.baseEquivalentMinor} end), 0)`,
    })
    .from(receipt)
    .leftJoin(receiptLine, eq(receiptLine.receiptId, receipt.id))
    .where(and(inArray(receipt.patientId, reach.ids), inArray(receipt.branchId, reach.branches)))
    .groupBy(receipt.tenantId, receipt.id);
  return rows.map(({ receipt: r, net }) => {
    const amount = BigInt(net);
    return {
      at: r.createdAt.toISOString(),
      kind: r.kind === 'payment' ? 'receipt' : r.kind,
      number: receiptNumber(r),
      amount: money(r.baseCurrency, amount < 0n ? -amount : amount),
      byName: null,
      ref: r.id,
      byMember: r.cashierMemberId,
    };
  });
}

async function creditSpent(tx: Tx, reach: PatientReach): Promise<Row[]> {
  const rows = await tx
    .select()
    .from(patientCreditEntry)
    .where(
      and(
        inArray(patientCreditEntry.patientId, reach.ids),
        inArray(patientCreditEntry.branchId, reach.branches),
        eq(patientCreditEntry.source, 'applied'),
      ),
    );
  return rows.flatMap((r): Row[] => {
    const ref = r.receiptId ?? r.invoiceId;
    if (!ref) return [];
    return [
      {
        at: r.createdAt.toISOString(),
        kind: 'credit_applied',
        number: null,
        amount: money(r.baseCurrency, -r.amountMinor),
        byName: null,
        ref,
        byUser: r.createdBy,
      },
    ];
  });
}

/** One page of the movements after `cursor` (none: the newest). */
export async function movementsPage(
  tx: Tx,
  reach: PatientReach,
  cursor: string | undefined,
): Promise<PatientMovements> {
  const after = cursor === undefined ? null : decode(cursor);
  const all = [
    ...(await invoiceRows(tx, reach)),
    ...(await reductionRows(tx, reach)),
    ...(await receiptRows(tx, reach)),
    ...(await creditSpent(tx, reach)),
  ].sort((a, b) => compare(keyOf(a), keyOf(b)));
  const rest = after === null ? all : all.filter((m) => compare(keyOf(m), after) > 0);
  const page = rest.slice(0, MOVEMENTS_PAGE);
  const users = await userNames(
    tx,
    page.map((m) => m.byUser ?? null),
  );
  const members = await memberNames(
    tx,
    page.flatMap((m) => (m.byMember ? [m.byMember] : [])),
  );
  const last = page.at(-1);
  return {
    items: page.map(({ byUser, byMember, ...m }) => ({
      ...m,
      byName: (byUser ? users.get(byUser) : byMember ? members.get(byMember) : undefined) ?? null,
    })),
    nextCursor: rest.length > MOVEMENTS_PAGE && last ? encode(keyOf(last)) : null,
  };
}
