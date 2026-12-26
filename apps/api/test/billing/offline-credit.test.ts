// Audit BIL-4 and BIL-5: an offline payment that spent the patient's credit, worked out with what
// the device saw and settled with what is really there at sync. In every case the drawer's cash and
// the change given stay as they were, and the receipt balances: tenders − change = applied + credit
// gained. No database: the upload itself is test/offline/billing-credit.test.ts.
import { computePayment, type Currency, type RateTable } from '@shifa/money';
import { describe, expect, it } from 'vitest';
import { atRealDue, withRealCredit } from '../../src/modules/billing/payments-offline.ts';

const TABLE: RateTable = {
  base: 'USD',
  rates: { SYP: { receive: '130', give: '128' }, TRY: { receive: '40', give: '39.5' } },
};
const UNITS = { SYP: 100n, TRY: 100n, USD: 100n };

/** `cash` and `asked` credit (cents) against `seen`, then `held` credit and `due` at sync. */
function settled(
  currency: Currency,
  n: { seen: bigint; cash: bigint; asked: bigint; held: bigint; due: bigint },
  change: Currency[] = [currency],
) {
  const given = computePayment({
    invoiceCurrency: currency,
    due: n.seen,
    tenders: [
      { currency, minor: n.cash },
      { currency: 'USD', minor: n.asked },
    ],
    rates: TABLE,
    enabled: ['SYP', 'TRY', 'USD'],
    cashUnits: UNITS,
    change,
    residue: 'rounding',
  });
  const real = withRealCredit(given, n.asked, n.held, TABLE, currency);
  return { given, credit: real.credit, result: atRealDue(real.result, n.due, TABLE, currency) };
}
const gained = (r: ReturnType<typeof settled>) => r.result.toCredit?.minor ?? 0n;

describe('credit spent offline, the invoice settled elsewhere meanwhile (BIL-4)', () => {
  const base = { seen: 10_000n, cash: 5_000n, asked: 5_000n, held: 5_000n };

  it.each([
    ['paid in full or voided', 0n, 0n, 10_000n],
    ['partly paid', 4_000n, 4_000n, 6_000n],
  ])('%s: the cash and the credit come back as credit', (_, due, applied, credit) => {
    const r = settled('USD', { ...base, due });
    expect(r.credit).toBe(5_000n);
    expect(r.result.applied).toBe(applied);
    // Net of the credit spent, the patient gained what was paid twice.
    expect(gained(r)).toBe(credit);
  });
});

describe('credit spent elsewhere meanwhile, change given (BIL-5)', () => {
  it('keeps the change the device gave and leaves the missing credit owed', () => {
    const r = settled('USD', {
      seen: 10_000n,
      cash: 6_000n,
      asked: 5_000n,
      held: 0n,
      due: 10_000n,
    });
    expect(r.credit).toBe(0n);
    expect(r.result.change.map((c) => c.minor)).toEqual([1_000n]);
    expect(r.result.tenders.map((t) => t.minor)).toEqual([6_000n]);
    expect(r.result.applied).toBe(5_000n);
    expect(r.result.remainder).toBe(5_000n);
  });

  it('spends what is left of it, in another currency than the base', () => {
    // 150,000 SYP due; 100,000 in cash and 500 cents (65,000 SYP) of credit, 15,000 given back.
    const r = settled('SYP', {
      seen: 150_000n,
      cash: 100_000n,
      asked: 500n,
      held: 200n,
      due: 150_000n,
    });
    expect(r.result.change).toEqual(r.given.change);
    expect(r.credit).toBe(200n);
    expect(r.result.tenders.at(-1)).toMatchObject({ minor: 200n, invoiceEquivalent: 26_000n });
    const change = r.result.change.reduce((s, c) => s + c.invoiceEquivalent, 0n);
    const rounding = r.result.rounding?.minor ?? 0n;
    expect(r.result.applied).toBe(126_000n - change - rounding);
    expect(r.result.applied + r.result.remainder).toBe(150_000n);
  });

  it('drops a credit too small for a minor unit of the invoice', () => {
    const sypBase: RateTable = {
      base: 'SYP',
      rates: { USD: { receive: '0.0077', give: '0.0076' } },
    };
    const given = computePayment({
      invoiceCurrency: 'USD',
      due: 5_000n,
      tenders: [
        { currency: 'USD', minor: 3_000n },
        { currency: 'SYP', minor: 10n },
      ],
      rates: sypBase,
      enabled: ['SYP', 'USD'],
      cashUnits: UNITS,
      change: [],
      residue: 'rounding',
    });
    const real = withRealCredit(given, 10n, 10n, sypBase, 'USD');
    expect(real.credit).toBe(0n);
    expect(real.result.tenders).toHaveLength(1);
    expect(real.result.applied).toBe(3_000n);
  });

  it('changes nothing when the credit is there', () => {
    const r = settled('USD', {
      seen: 10_000n,
      cash: 6_000n,
      asked: 5_000n,
      held: 7_000n,
      due: 10_000n,
    });
    expect(r.credit).toBe(5_000n);
    expect(r.result).toEqual(r.given);
  });
});
