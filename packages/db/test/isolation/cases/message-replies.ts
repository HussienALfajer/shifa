// Isolation cases of patients' replies and the notices members read (A-09-04). The same ids in both
// clinics: each is unique within its clinic only.
import { and, eq, gte, isNull } from 'drizzle-orm';
import { messageReply, notice, noticeRead, type Tx } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { ISOLATION_APPOINTMENT } from './appointments.ts';
import { ISOLATION_MESSAGE, prepareMessage } from './messages.ts';
import { parentsOf } from './parents.ts';

const AT = new Date('2026-12-24T10:00:00Z');
const REPLY = fixtureId('isolation reply');
const NOTICE = fixtureId('isolation notice');

const insertReply = (tx: Tx, tenantId: string) =>
  tx.insert(messageReply).values({
    tenantId,
    id: REPLY,
    kind: 'cancel_request',
    branchId: parentsOf(tenantId).branch,
    appointmentId: ISOLATION_APPOINTMENT,
    messageId: ISOLATION_MESSAGE,
    subjectAt: new Date('2026-12-25T10:00:00Z'),
    at: AT,
  });

const insertNotice = (tx: Tx, tenantId: string) =>
  tx.insert(notice).values({
    tenantId,
    id: NOTICE,
    kind: 'cancel_request',
    branchId: parentsOf(tenantId).branch,
    replyId: REPLY,
    at: AT,
  });

async function prepareReply(ctx: PrepareContext): Promise<void> {
  await prepareMessage(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => insertReply(tx, tenantId));
  }
}

async function prepareNotice(ctx: PrepareContext): Promise<void> {
  await prepareReply(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => insertNotice(tx, tenantId));
  }
}

export const messageReplyCase = defineIsolationCase({
  table: 'message_reply',
  prepare: prepareMessage,
  seed: async (tx, tenantId) => {
    await insertReply(tx, tenantId);
  },
  paths: {
    'the open replies': (tx) => tx.select().from(messageReply).where(isNull(messageReply.outcome)),
    'an appointment’s replies': (tx) =>
      tx.select().from(messageReply).where(eq(messageReply.appointmentId, ISOLATION_APPOINTMENT)),
  },
});

export const noticeCase = defineIsolationCase({
  table: 'notice',
  withoutPrivilege: ['update'],
  prepare: prepareReply,
  seed: async (tx, tenantId) => {
    await insertNotice(tx, tenantId);
  },
  paths: {
    'the notices of late': (tx) => tx.select().from(notice).where(gte(notice.at, AT)),
    'the notice of a reply': (tx) => tx.select().from(notice).where(eq(notice.replyId, REPLY)),
  },
});

export const noticeReadCase = defineIsolationCase({
  table: 'notice_read',
  withoutPrivilege: ['update'],
  prepare: prepareNotice,
  seed: async (tx, tenantId) => {
    await tx.insert(noticeRead).values({
      tenantId,
      noticeId: NOTICE,
      memberId: parentsOf(tenantId).membership,
      readAt: AT,
    });
  },
  paths: {
    'who read a notice': (tx) =>
      tx
        .select()
        .from(noticeRead)
        .where(and(eq(noticeRead.noticeId, NOTICE), gte(noticeRead.readAt, AT))),
  },
});
