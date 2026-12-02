// Isolation case of the A-05-06 screens: `queue_screen` holds a branch's waiting-room screens
// (revoked, never deleted). The same screen id in both clinics: each is unique within its clinic
// only. A screen's device token names its clinic and screen; the read finds the screen by id in
// that clinic alone.
import { and, eq, isNull } from 'drizzle-orm';
import { queueScreen } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';

const SCREEN = fixtureId('isolation queue screen');
const ACTOR = fixtureId('isolation queue screen actor');

export const queueScreenCase = defineIsolationCase({
  table: 'queue_screen',
  prepare: async (ctx) => {
    await prepareBranches(ctx);
    await prepareMemberships(ctx);
  },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(queueScreen).values({
      tenantId,
      id: SCREEN,
      branchId: parentsOf(tenantId).branch,
      name: 'شاشة الصالة',
      showBy: 'doctor',
      memberIds: [parentsOf(tenantId).membership],
      tokenHash: 'a'.repeat(64),
      pairedAt: new Date('2026-12-05T06:00:00Z'),
      deviceKind: 'android_tv',
      createdBy: ACTOR,
    });
  },
  paths: {
    'a screen by id (device read, pairing, revoke)': (tx) =>
      tx.select().from(queueScreen).where(eq(queueScreen.id, SCREEN)),
    'a branch’s screens (list, strip, signals)': (tx) =>
      tx
        .select()
        .from(queueScreen)
        .where(and(isNull(queueScreen.revokedAt), eq(queueScreen.name, 'شاشة الصالة'))),
  },
});
