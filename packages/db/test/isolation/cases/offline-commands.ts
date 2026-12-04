// Isolation cases of the A-05-09 offline upload: `offline_command` holds each uploaded command and
// its stored result (ids, numbers and keys; read, added and deleted after 7 days, never updated);
// `patient_duplicate_flag` a chart registered offline and its probable duplicate (ids only,
// append-only). The same ids in both clinics: each is unique within its clinic only.
import { eq, lt } from 'drizzle-orm';
import { memberDevice, offlineCommand, patient, patientDuplicateFlag } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';
import { chartId, prepareCharts } from './patients.ts';

const DEVICE = fixtureId('isolation offline device');
const COMMAND = fixtureId('isolation offline command');
const ACTOR = fixtureId('isolation offline actor');
const FIRST = chartId(0);
const SECOND = chartId(9);

async function prepareDevices(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareMemberships(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) =>
      tx.insert(memberDevice).values({
        tenantId,
        id: DEVICE,
        memberId: parentsOf(tenantId).membership,
        label: 'استقبال-9',
      }),
    );
  }
}

/** Two charts in each clinic: the one registered offline and its candidate. */
async function prepareTwoCharts(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareCharts(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) =>
      tx.insert(patient).values({
        tenantId,
        id: SECOND,
        fileNumber: 2,
        givenName: 'ريم',
        contactPhone: '+963930012399',
        sex: 'female',
        birthDate: '1990-03-12',
        createHash: 'b'.repeat(64),
        createdBy: ACTOR,
        updatedBy: ACTOR,
      }),
    );
  }
}

export const offlineCommandCase = defineIsolationCase({
  table: 'offline_command',
  prepare: prepareDevices,
  withoutPrivilege: ['update'],
  seed: async (tx, tenantId) => {
    await tx.insert(offlineCommand).values({
      tenantId,
      id: COMMAND,
      deviceId: DEVICE,
      userId: ACTOR,
      type: 'arrive',
      outcome: 'applied',
      result: { remaps: {}, conflict: null, notice: null, duplicateOf: [], rejected: null },
      deviceTime: new Date('2026-12-05T06:55:00Z'),
    });
  },
  paths: {
    'a command’s stored result (replay)': (tx) =>
      tx.select().from(offlineCommand).where(eq(offlineCommand.id, COMMAND)),
    'results older than the kept days (prune)': (tx) =>
      tx
        .select()
        .from(offlineCommand)
        .where(lt(offlineCommand.receivedAt, new Date('2999-01-01T00:00:00Z'))),
  },
});

export const patientDuplicateFlagCase = defineIsolationCase({
  table: 'patient_duplicate_flag',
  prepare: prepareTwoCharts,
  seed: async (tx, tenantId) => {
    await tx.insert(patientDuplicateFlag).values({
      tenantId,
      patientId: SECOND,
      candidateId: FIRST,
      commandId: COMMAND,
    });
  },
  paths: {
    'a chart’s flags': (tx) =>
      tx.select().from(patientDuplicateFlag).where(eq(patientDuplicateFlag.patientId, SECOND)),
  },
});
