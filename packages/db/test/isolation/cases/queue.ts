// Isolation cases of the A-05-02 queue tables. `member_device` holds a clinic's reception devices
// (revoked, never deleted); `queue_occurrence` a day's occurrence with its version and
// `queue_entry` an appointment's place in it (neither deleted); `queue_command` is append-only.
// The same ids in both clinics: each is unique within its clinic only.
import { eq } from 'drizzle-orm';
import { memberDevice, queueCommand, queueEntry, queueOccurrence } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import type { PrepareContext } from '../define.ts';
import { defineIsolationCase } from '../define.ts';
import { ISOLATION_APPOINTMENT, prepareAppointments } from './appointments.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';

const DEVICE = fixtureId('isolation reception device');
export const QUEUE = fixtureId('isolation queue occurrence');
const COMMAND = fixtureId('isolation queue command');
const ACTOR = fixtureId('isolation queue actor');
const DATE = '2026-12-05';

const occurrenceRow = (tenantId: string) => ({
  tenantId,
  id: QUEUE,
  memberId: parentsOf(tenantId).membership,
  branchId: parentsOf(tenantId).branch,
  queueDate: DATE,
  shiftStart: 540,
  startsAt: new Date('2026-12-05T06:00:00Z'),
  endsAt: new Date('2026-12-05T10:00:00Z'),
  version: 1,
});

async function prepareMembers(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareMemberships(ctx);
}

/** The appointment and its occurrence in each clinic, before the entry seeds. */
export async function prepareOccurrences(ctx: PrepareContext): Promise<void> {
  await prepareAppointments(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) =>
      tx.insert(queueOccurrence).values(occurrenceRow(tenantId)),
    );
  }
}

export const memberDeviceCase = defineIsolationCase({
  table: 'member_device',
  prepare: prepareMembers,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(memberDevice).values({
      tenantId,
      id: DEVICE,
      memberId: parentsOf(tenantId).membership,
      label: 'استقبال-1',
    });
  },
  paths: {
    'a device by id (binding, history labels)': (tx) =>
      tx.select().from(memberDevice).where(eq(memberDevice.id, DEVICE)),
    'a member’s devices': (tx) =>
      tx.select().from(memberDevice).where(eq(memberDevice.label, 'استقبال-1')),
  },
});

export const queueOccurrenceCase = defineIsolationCase({
  table: 'queue_occurrence',
  prepare: prepareMembers,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(queueOccurrence).values(occurrenceRow(tenantId));
  },
  paths: {
    'an occurrence by queue id': (tx) =>
      tx.select().from(queueOccurrence).where(eq(queueOccurrence.id, QUEUE)),
    'a branch’s occurrences of a day': (tx) =>
      tx.select().from(queueOccurrence).where(eq(queueOccurrence.queueDate, DATE)),
  },
});

export const queueEntryCase = defineIsolationCase({
  table: 'queue_entry',
  prepare: prepareOccurrences,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(queueEntry).values({
      tenantId,
      appointmentId: ISOLATION_APPOINTMENT,
      queueId: QUEUE,
      ticketNumber: 7,
      arrivedAt: new Date('2026-12-05T06:55:00Z'),
      updatedBy: ACTOR,
    });
  },
  paths: {
    'an appointment’s entry': (tx) =>
      tx.select().from(queueEntry).where(eq(queueEntry.appointmentId, ISOLATION_APPOINTMENT)),
    'an occurrence’s entries': (tx) =>
      tx.select().from(queueEntry).where(eq(queueEntry.queueId, QUEUE)),
  },
});

export const queueCommandCase = defineIsolationCase({
  table: 'queue_command',
  prepare: prepareMembers,
  seed: async (tx, tenantId) => {
    await tx.insert(queueCommand).values({
      tenantId,
      id: COMMAND,
      kind: 'arrive',
      targetId: ISOLATION_APPOINTMENT,
      userId: ACTOR,
      deviceTime: new Date('2026-12-05T06:55:00Z'),
    });
  },
  paths: {
    'a command by id (replay)': (tx) =>
      tx.select().from(queueCommand).where(eq(queueCommand.id, COMMAND)),
  },
});
