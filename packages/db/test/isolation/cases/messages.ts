// Isolation cases of the message engine's tables (A-09-03): the switches, wordings, messages, their
// attempts and tasks, and the follow-up a doctor picked. The same ids and keys in both clinics: each
// is unique within its clinic only.
import { and, eq, lte } from 'drizzle-orm';
import {
  message,
  messageAttempt,
  messageEvent,
  messageTask,
  messageWordingSet,
  type Tx,
  visitFollowUpPlan,
} from '../../../src/index.ts';
import { fixtureId, syntheticPhones } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { ISOLATION_APPOINTMENT, prepareAppointments } from './appointments.ts';
import { parentsOf } from './parents.ts';
import { chartId } from './patients.ts';
import { prepareVisit, VISIT } from './visit.ts';

const [PHONE = ''] = syntheticPhones(9023, 1);
const AT = new Date('2026-12-24T10:00:00Z');
const END = new Date('2026-12-25T10:00:00Z');
const USER = fixtureId('messages isolation user');
const COMMAND = fixtureId('messages isolation command');
const MESSAGE = fixtureId('isolation message');

const insertMessage = (tx: Tx, tenantId: string) =>
  tx.insert(message).values({
    tenantId,
    id: MESSAGE,
    event: 'reminder',
    key: 'reminder:isolation',
    patientId: chartId(0),
    branchId: parentsOf(tenantId).branch,
    doctorMemberId: parentsOf(tenantId).membership,
    appointmentId: ISOLATION_APPOINTMENT,
    subjectAt: END,
    dueAt: AT,
    latestAt: END,
    endsAt: END,
  });

export { MESSAGE as ISOLATION_MESSAGE };

export async function prepareMessage(ctx: PrepareContext): Promise<void> {
  await prepareAppointments(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => insertMessage(tx, tenantId));
  }
}

export const messageEventCase = defineIsolationCase({
  table: 'message_event',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(messageEvent).values({ tenantId, event: 'booked', isOn: false });
  },
  paths: { 'the clinic’s switches': (tx) => tx.select().from(messageEvent) },
});

export const messageWordingSetCase = defineIsolationCase({
  table: 'message_wording_set',
  seed: async (tx, tenantId) => {
    await tx.insert(messageWordingSet).values({
      tenantId,
      event: 'booked',
      version: 1,
      items: ['نص تجريبي'],
      commandId: COMMAND,
      createdBy: USER,
    });
  },
  paths: {
    'an event’s wordings': (tx) =>
      tx.select().from(messageWordingSet).where(eq(messageWordingSet.event, 'booked')),
  },
});

export const messageCase = defineIsolationCase({
  table: 'message',
  prepare: prepareAppointments,
  seed: async (tx, tenantId) => {
    await insertMessage(tx, tenantId);
  },
  paths: {
    'what is due': (tx) =>
      tx
        .select()
        .from(message)
        .where(and(eq(message.state, 'waiting'), lte(message.dueAt, AT))),
    'an appointment’s messages': (tx) =>
      tx.select().from(message).where(eq(message.appointmentId, ISOLATION_APPOINTMENT)),
    'a chart’s messages': (tx) =>
      tx
        .select()
        .from(message)
        .where(eq(message.patientId, chartId(0))),
  },
});

export const messageAttemptCase = defineIsolationCase({
  table: 'message_attempt',
  prepare: prepareMessage,
  seed: async (tx, tenantId) => {
    await tx.insert(messageAttempt).values({
      tenantId,
      messageId: MESSAGE,
      channel: 'whatsapp',
      state: 'sent',
      phoneE164: PHONE,
      messageKey: 'AAAA',
      startedAt: AT,
      sentAt: AT,
    });
  },
  paths: {
    'the attempt of a tick': (tx) =>
      tx.select().from(messageAttempt).where(eq(messageAttempt.messageKey, 'AAAA')),
    'a message’s attempts': (tx) =>
      tx.select().from(messageAttempt).where(eq(messageAttempt.messageId, MESSAGE)),
  },
});

export const messageTaskCase = defineIsolationCase({
  table: 'message_task',
  prepare: prepareMessage,
  seed: async (tx, tenantId) => {
    await tx.insert(messageTask).values({
      tenantId,
      messageId: MESSAGE,
      branchId: parentsOf(tenantId).branch,
      reason: 'no_opt_in',
      closesAt: END,
    });
  },
  paths: {
    'the open tasks': (tx) => tx.select().from(messageTask).where(eq(messageTask.state, 'open')),
    'the task of a message': (tx) =>
      tx.select().from(messageTask).where(eq(messageTask.messageId, MESSAGE)),
  },
});

export const visitFollowUpPlanCase = defineIsolationCase({
  table: 'visit_follow_up_plan',
  prepare: prepareVisit,
  seed: async (tx, tenantId) => {
    await tx.insert(visitFollowUpPlan).values({
      tenantId,
      visitId: VISIT,
      interval: '1w',
      dueOn: '2026-12-31',
      setBy: USER,
      setAt: AT,
    });
  },
  paths: {
    'the follow-ups picked in a visit': (tx) =>
      tx.select().from(visitFollowUpPlan).where(eq(visitFollowUpPlan.visitId, VISIT)),
  },
});
