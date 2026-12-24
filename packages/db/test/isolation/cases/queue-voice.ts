// Isolation cases of the A-10-03 tables: a branch's voice document and mute, its rooms' phrases, its
// screens' sound (none ever deleted) and the calls' results (append-only). The same ids in both
// clinics where the id is the row's own; the null screen is the reception's window.
import { eq, isNull } from 'drizzle-orm';
import {
  queueCall,
  queueCallResult,
  queueVoice,
  queueVoiceRoom,
  queueVoiceScreen,
  room,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';
import { ISOLATION_APPOINTMENT } from './appointments.ts';
import { parentsOf, prepareBranches } from './parents.ts';
import { prepareOccurrences, QUEUE } from './queue.ts';

const ACTOR = fixtureId('isolation voice actor');
const roomOf = (tenantId: string) => fixtureId(`isolation voice room ${tenantId}`);
const CALL = fixtureId('isolation voice call');
const ROW = fixtureId('isolation voice row');
const NOW = new Date('2026-12-05T07:00:00Z');

export const queueVoiceCase = defineIsolationCase({
  table: 'queue_voice',
  prepare: prepareBranches,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(queueVoice).values({
      ...{ tenantId, branchId: parentsOf(tenantId).branch, enabled: true, times: 2, volume: 70 },
      ...{ periods: [{ from: '14:00', to: '16:00', volume: null }], savedBy: ACTOR, savedAt: NOW },
    });
  },
  paths: {
    'the branches that speak': (tx) =>
      tx.select().from(queueVoice).where(eq(queueVoice.enabled, true)),
  },
});

export const queueVoiceRoomCase = defineIsolationCase({
  table: 'queue_voice_room',
  prepare: async (ctx) => {
    await prepareBranches(ctx);
    for (const tenantId of ctx.tenants) {
      const { branch } = parentsOf(tenantId);
      await ctx.inTenant(tenantId, (tx) =>
        tx.insert(room).values({
          ...{
            tenantId,
            id: roomOf(tenantId),
            branchId: branch,
            name: 'عيادة 1',
            nameKey: 'عيادة 1',
          },
          ...{ kind: 'room', position: 0, createdBy: ACTOR, updatedBy: ACTOR },
        }),
      );
    }
  },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(queueVoiceRoom).values({
      ...{ tenantId, roomId: roomOf(tenantId), phraseKey: 'd.clinic.1', roomName: 'عيادة 1' },
      ...{ setBy: ACTOR, setAt: NOW },
    });
  },
  paths: {
    'the rooms of a phrase': (tx) =>
      tx.select().from(queueVoiceRoom).where(eq(queueVoiceRoom.phraseKey, 'd.clinic.1')),
  },
});

export const queueVoiceScreenCase = defineIsolationCase({
  table: 'queue_voice_screen',
  prepare: prepareBranches,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(queueVoiceScreen).values({
      ...{ tenantId, id: ROW, branchId: parentsOf(tenantId).branch, speaks: true },
      ...{ sound: 'on', percent: 70, packVersion: '2026.1', soundAt: NOW },
    });
  },
  paths: {
    'the reception’s window': (tx) =>
      tx.select().from(queueVoiceScreen).where(isNull(queueVoiceScreen.screenId)),
  },
});

export const queueCallResultCase = defineIsolationCase({
  table: 'queue_call_result',
  prepare: async (ctx) => {
    await prepareOccurrences(ctx);
    for (const tenantId of ctx.tenants) {
      await ctx.inTenant(tenantId, (tx) =>
        tx.insert(queueCall).values({
          ...{ tenantId, id: CALL, queueId: QUEUE, appointmentId: ISOLATION_APPOINTMENT },
          ...{ ticketNumber: 7, kind: 'call', at: NOW, calledBy: ACTOR, versionAfter: 2 },
          voice: 'due',
        }),
      );
    }
  },
  seed: async (tx, tenantId) => {
    await tx
      .insert(queueCallResult)
      .values({ tenantId, id: ROW, callId: CALL, result: 'voice', at: NOW });
  },
  paths: {
    'a call’s results': (tx) =>
      tx.select().from(queueCallResult).where(eq(queueCallResult.callId, CALL)),
  },
});
