// Isolation cases of the A-05-04 call tables: `queue_call` holds calls and recalls (an undo
// marked, never deleted), `queue_delay` an occurrence's delays (append-only) and
// `queue_doctor_room` a doctor's room for a day. The same ids in both clinics: each is unique
// within its clinic only.
import { eq } from 'drizzle-orm';
import { queueCall, queueDelay, queueDoctorRoom } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase } from '../define.ts';
import { ISOLATION_APPOINTMENT } from './appointments.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';
import { prepareOccurrences, QUEUE } from './queue.ts';

const CALL = fixtureId('isolation queue call');
const DELAY = fixtureId('isolation queue delay');
const ACTOR = fixtureId('isolation queue call actor');
const DATE = '2026-12-05';

export const queueCallCase = defineIsolationCase({
  table: 'queue_call',
  prepare: prepareOccurrences,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(queueCall).values({
      tenantId,
      id: CALL,
      queueId: QUEUE,
      appointmentId: ISOLATION_APPOINTMENT,
      ticketNumber: 7,
      kind: 'call',
      at: new Date('2026-12-05T07:00:00Z'),
      calledBy: ACTOR,
      versionAfter: 2,
    });
  },
  paths: {
    'a call by id (undo, replay)': (tx) =>
      tx.select().from(queueCall).where(eq(queueCall.id, CALL)),
    'an occurrence’s calls': (tx) =>
      tx.select().from(queueCall).where(eq(queueCall.queueId, QUEUE)),
  },
});

export const queueDelayCase = defineIsolationCase({
  table: 'queue_delay',
  prepare: prepareOccurrences,
  seed: async (tx, tenantId) => {
    await tx.insert(queueDelay).values({
      tenantId,
      id: DELAY,
      queueId: QUEUE,
      kind: 'minutes',
      minutes: 15,
      reason: 'late_start',
      recordedBy: ACTOR,
      at: new Date('2026-12-05T06:05:00Z'),
    });
  },
  paths: {
    'an occurrence’s delays': (tx) =>
      tx.select().from(queueDelay).where(eq(queueDelay.queueId, QUEUE)),
  },
});

export const queueDoctorRoomCase = defineIsolationCase({
  table: 'queue_doctor_room',
  prepare: async (ctx) => {
    await prepareBranches(ctx);
    await prepareMemberships(ctx);
  },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(queueDoctorRoom).values({
      tenantId,
      memberId: parentsOf(tenantId).membership,
      branchId: parentsOf(tenantId).branch,
      roomDate: DATE,
      setBy: ACTOR,
      setAt: new Date('2026-12-05T06:00:00Z'),
    });
  },
  paths: {
    'a branch’s rooms of a day': (tx) =>
      tx.select().from(queueDoctorRoom).where(eq(queueDoctorRoom.roomDate, DATE)),
  },
});
