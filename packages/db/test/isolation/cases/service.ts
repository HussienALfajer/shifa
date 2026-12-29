// Isolation cases of the A-06-04a price list: `service` (the clinic's services), its branch
// prices and its price history. The same ids in both clinics: unique within a clinic only. Each
// child table's case writes its service (and branch) in prepare().
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { service, serviceBranchPrice, servicePriceEvent } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import type { PrepareContext } from '../define.ts';
import { defineIsolationCase } from '../define.ts';
import { parentsOf, prepareBranches } from './parents.ts';

const ACTOR = fixtureId('isolation service author');
export const SERVICE = fixtureId('isolation service');
const EVENT = fixtureId('isolation service price event');

export const serviceRow = (tenantId: string) => ({
  tenantId,
  id: SERVICE,
  name: 'كشف تجريبي',
  nameKey: 'كشف تجريبي',
  code: 'ISO-1',
  currency: 'SYP' as const,
  priceMinor: 150000n,
  createdBy: ACTOR,
  updatedBy: ACTOR,
});

async function prepareService(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(service).values(serviceRow(tenantId)));
  }
}

export const serviceCase = defineIsolationCase({
  table: 'service',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(service).values(serviceRow(tenantId));
  },
  paths: {
    'the list, by name': (tx) => tx.select().from(service).orderBy(asc(service.name)),
    'the active ones (a branch’s list)': (tx) =>
      tx.select().from(service).where(eq(service.active, true)),
    'a service by id': (tx) => tx.select().from(service).where(eq(service.id, SERVICE)),
    'by folded name or code (unique checks)': (tx) =>
      tx
        .select()
        .from(service)
        .where(and(eq(service.nameKey, 'كشف تجريبي'), eq(service.code, 'ISO-1'))),
  },
});

export const serviceBranchPriceCase = defineIsolationCase({
  table: 'service_branch_price',
  prepare: prepareService,
  seed: async (tx, tenantId) => {
    await tx.insert(serviceBranchPrice).values({
      tenantId,
      serviceId: SERVICE,
      branchId: parentsOf(tenantId).branch,
      currency: 'SYP',
      priceMinor: 175000n,
    });
  },
  paths: {
    'the prices of some services': (tx) =>
      tx
        .select()
        .from(serviceBranchPrice)
        .where(inArray(serviceBranchPrice.serviceId, [SERVICE])),
    'one branch’s prices': (tx) =>
      tx.select().from(serviceBranchPrice).where(eq(serviceBranchPrice.serviceId, SERVICE)),
  },
});

export const servicePriceEventCase = defineIsolationCase({
  table: 'service_price_event',
  prepare: prepareService,
  seed: async (tx, tenantId) => {
    await tx.insert(servicePriceEvent).values({
      tenantId,
      id: EVENT,
      serviceId: SERVICE,
      kind: 'price',
      fromCurrency: 'SYP',
      fromMinor: 100000n,
      toCurrency: 'SYP',
      toMinor: 150000n,
      createdBy: ACTOR,
    });
  },
  paths: {
    'a service’s history, newest first': (tx) =>
      tx
        .select()
        .from(servicePriceEvent)
        .where(eq(servicePriceEvent.serviceId, SERVICE))
        .orderBy(desc(servicePriceEvent.createdAt), desc(servicePriceEvent.id)),
  },
});
