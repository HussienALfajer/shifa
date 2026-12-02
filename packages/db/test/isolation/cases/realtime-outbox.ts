// Isolation case of the A-05-05 outbox: `realtime_outbox` holds signals waiting for the relay
// (ids and numbers only). shifa_app inserts and reads its own clinic's rows and never updates or
// deletes one; the relay works across clinics through its SECURITY DEFINER functions only.
import { eq } from 'drizzle-orm';
import { realtimeOutbox } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';

const BRANCH = fixtureId('isolation realtime branch');
const QUEUE = fixtureId('isolation realtime queue');

const channelOf = (tenantId: string) => `queue:${tenantId}:${BRANCH}`;

export const realtimeOutboxCase = defineIsolationCase({
  table: 'realtime_outbox',
  withoutPrivilege: ['update', 'delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(realtimeOutbox).values({
      tenantId,
      channel: channelOf(tenantId),
      payload: { kind: 'queue', queueId: QUEUE, version: 3 },
    });
  },
  paths: {
    'the clinic’s pending signals of a channel (tests)': (tx) =>
      tx
        .select()
        .from(realtimeOutbox)
        .where(eq(realtimeOutbox.payload, { kind: 'queue', queueId: QUEUE, version: 3 })),
  },
});
