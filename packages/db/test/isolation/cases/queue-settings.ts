// Isolation case of the A-05-03 queue settings: `queue_setting` holds a doctor × branch's walk-in
// rule from a date and default room (never deleted). The same id in both clinics: unique within
// its clinic only.
import { eq } from 'drizzle-orm';
import { queueSetting } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';

const SETTING = fixtureId('isolation queue setting');
const ACTOR = fixtureId('isolation queue setting actor');

export const queueSettingCase = defineIsolationCase({
  table: 'queue_setting',
  prepare: async (ctx) => {
    await prepareBranches(ctx);
    await prepareMemberships(ctx);
  },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(queueSetting).values({
      tenantId,
      id: SETTING,
      memberId: parentsOf(tenantId).membership,
      branchId: parentsOf(tenantId).branch,
      walkInRule: 'every_n',
      walkInN: 3,
      appliesFrom: new Date('2026-12-05T06:00:00Z'),
      setBy: ACTOR,
    });
  },
  paths: {
    'a setting by id': (tx) => tx.select().from(queueSetting).where(eq(queueSetting.id, SETTING)),
    'the settings of a rule': (tx) =>
      tx.select().from(queueSetting).where(eq(queueSetting.walkInRule, 'every_n')),
  },
});
