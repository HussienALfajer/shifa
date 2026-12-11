// Isolation cases of the A-06-02 billing setup: `billing_setup` holds a clinic's settings version
// and first posting (never deleted), `currency_setting` a branch's currency switches (updated in
// place, never deleted), `expense_category` the clinic's categories (archived, never deleted) and
// `billing_base_change` each base change with its reason (append-only). The same ids in both
// clinics: unique within a clinic only.
import { eq } from 'drizzle-orm';
import {
  billingBaseChange,
  billingSetup,
  currencySetting,
  expenseCategory,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';
import { parentsOf, prepareBranches } from './parents.ts';

const ACTOR = fixtureId('isolation billing actor');
const CATEGORY = fixtureId('isolation expense category');
const CHANGE = fixtureId('isolation base change');

export const billingSetupCase = defineIsolationCase({
  table: 'billing_setup',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(billingSetup).values({ tenantId, version: 3, updatedBy: ACTOR });
  },
  paths: {
    'the clinic’s setup (settings, base lock)': (tx) => tx.select().from(billingSetup),
  },
});

export const currencySettingCase = defineIsolationCase({
  table: 'currency_setting',
  prepare: prepareBranches,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(currencySetting).values({
      tenantId,
      branchId: parentsOf(tenantId).branch,
      currency: 'TRY',
      enabled: false,
      setBy: ACTOR,
    });
  },
  paths: {
    'the switches of the clinic’s branches': (tx) => tx.select().from(currencySetting),
    'the switches of one currency': (tx) =>
      tx.select().from(currencySetting).where(eq(currencySetting.currency, 'TRY')),
  },
});

export const expenseCategoryCase = defineIsolationCase({
  table: 'expense_category',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx
      .insert(expenseCategory)
      .values({ tenantId, id: CATEGORY, label: 'قرطاسية', position: 0 });
  },
  paths: {
    'the clinic’s categories in order': (tx) =>
      tx.select().from(expenseCategory).orderBy(expenseCategory.position),
    'a category by id': (tx) =>
      tx.select().from(expenseCategory).where(eq(expenseCategory.id, CATEGORY)),
  },
});

export const billingBaseChangeCase = defineIsolationCase({
  table: 'billing_base_change',
  seed: async (tx, tenantId) => {
    await tx.insert(billingBaseChange).values({
      tenantId,
      id: CHANGE,
      fromCurrency: 'USD',
      toCurrency: 'TRY',
      reason: 'العيادة تحاسب بالليرة التركية',
      changedBy: ACTOR,
    });
  },
  paths: {
    'the clinic’s base changes': (tx) => tx.select().from(billingBaseChange),
  },
});
