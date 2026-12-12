// Isolation case of the A-06-03 exchange rates: `exchange_rate` holds a clinic's rates entered by
// hand (clinic rows without a branch, branch overrides and their ends), append-only. The same id
// in both clinics: unique within a clinic only.
import { and, desc, eq } from 'drizzle-orm';
import { exchangeRate } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';
import { parentsOf, prepareBranches } from './parents.ts';

const ACTOR = fixtureId('isolation rate author');
const RATE = fixtureId('isolation exchange rate');

export const exchangeRateCase = defineIsolationCase({
  table: 'exchange_rate',
  prepare: prepareBranches,
  seed: async (tx, tenantId) => {
    await tx.insert(exchangeRate).values({
      tenantId,
      id: RATE,
      branchId: parentsOf(tenantId).branch,
      currency: 'SYP',
      baseCurrency: 'USD',
      receive: '145.25',
      give: '144.5',
      effectiveAt: new Date('2026-12-14T07:00:00Z'),
      createdBy: ACTOR,
    });
  },
  paths: {
    'the rates of one base currency (the rate in force, next, states)': (tx) =>
      tx.select().from(exchangeRate).where(eq(exchangeRate.baseCurrency, 'USD')),
    'the history of one currency in a branch, newest first': (tx) =>
      tx
        .select()
        .from(exchangeRate)
        .where(and(eq(exchangeRate.currency, 'SYP'), eq(exchangeRate.baseCurrency, 'USD')))
        .orderBy(desc(exchangeRate.effectiveAt), desc(exchangeRate.seq)),
    'a rate by id': (tx) => tx.select().from(exchangeRate).where(eq(exchangeRate.id, RATE)),
  },
});
