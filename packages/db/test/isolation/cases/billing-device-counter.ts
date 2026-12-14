// Isolation case of the A-06-08 offline cash: `billing_device_counter` holds a reception device's
// next provisional invoice and receipt numbers and the time of its last billing snapshot (read,
// added and updated, never deleted; a device's row goes with the device). The same device id in
// both clinics: each is unique within its clinic only.
import { eq } from 'drizzle-orm';
import { billingDeviceCounter, memberDevice } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';

const DEVICE = fixtureId('isolation billing device');

async function prepareDevice(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareMemberships(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) =>
      tx.insert(memberDevice).values({
        tenantId,
        id: DEVICE,
        memberId: parentsOf(tenantId).membership,
        label: 'استقبال-8',
      }),
    );
  }
}

export const billingDeviceCounterCase = defineIsolationCase({
  table: 'billing_device_counter',
  prepare: prepareDevice,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(billingDeviceCounter).values({
      tenantId,
      deviceId: DEVICE,
      nextInvoice: 8,
      nextReceipt: 3,
      snapshotAt: new Date('2026-12-14T07:00:00Z'),
    });
  },
  paths: {
    'a device’s counters (snapshot, sync)': (tx) =>
      tx.select().from(billingDeviceCounter).where(eq(billingDeviceCounter.deviceId, DEVICE)),
  },
});
