// Isolation cases of the A-04-04 booking tables. `appointment` holds a clinic's bookings (the note
// is personal data): shifa_app reads, adds and updates them in its own clinic and never deletes
// one (a cancellation is a status), so the runner expects every DELETE refused by privileges.
// `appointment_event` is append-only. `appointment_queue_counter` holds the last number of a queue
// shift occurrence, never deleted. The same appointment id, doctor, branch and times in both
// clinics: an id is unique within its clinic, and the exclusion constraints lead with tenant_id.
import { eq } from 'drizzle-orm';
import {
  appointment,
  appointmentEvent,
  appointmentQueueCounter,
  appointmentType,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';
import { chartId, prepareCharts } from './patients.ts';

const ACTOR = fixtureId('isolation appointments actor');
const APPOINTMENT = fixtureId('isolation appointment');
const typeId = (tenantId: string) => fixtureId(`isolation appointment type ${tenantId}`);
const START = new Date('2026-12-05T07:00:00Z');
const END = new Date('2026-12-05T07:20:00Z');
const UNTIL = new Date('2026-12-05T07:25:00Z');

const appointmentRow = (tenantId: string) => ({
  tenantId,
  id: APPOINTMENT,
  patientId: chartId(0),
  memberId: parentsOf(tenantId).membership,
  branchId: parentsOf(tenantId).branch,
  typeId: typeId(tenantId),
  startsAt: START,
  endsAt: END,
  bufferUntil: UNTIL,
  source: 'phone' as const,
  note: 'يفضّل الاتصال صباحًا',
  createHash: 'b'.repeat(64),
  createdBy: ACTOR,
  updatedBy: ACTOR,
});

/** Branches, members, a chart and a type in each clinic before the appointment seeds. */
async function prepareParents(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareMemberships(ctx);
  await prepareCharts(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) =>
      tx.insert(appointmentType).values({
        id: typeId(tenantId),
        tenantId,
        name: 'استشارة جديدة',
        nameKey: 'استشاره جديده',
        durationMinutes: 20,
        bufferMinutes: 5,
        colour: 'teal',
        createdBy: ACTOR,
        updatedBy: ACTOR,
      }),
    );
  }
}

export { APPOINTMENT as ISOLATION_APPOINTMENT, typeId as isolationTypeId };

/** The parents and the appointment itself, before the event and queue seeds. */
export async function prepareAppointments(ctx: PrepareContext): Promise<void> {
  await prepareParents(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(appointment).values(appointmentRow(tenantId)));
  }
}

export const appointmentCase = defineIsolationCase({
  table: 'appointment',
  prepare: prepareParents,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(appointment).values(appointmentRow(tenantId));
  },
  paths: {
    'an appointment by id (replay)': (tx) =>
      tx.select().from(appointment).where(eq(appointment.id, APPOINTMENT)),
    'a doctor’s appointments (free time, overbook count)': (tx) =>
      tx.select().from(appointment).where(eq(appointment.startsAt, START)),
    'a chart’s appointments (merge)': (tx) =>
      tx
        .select()
        .from(appointment)
        .where(eq(appointment.patientId, chartId(0))),
  },
});

export const appointmentEventCase = defineIsolationCase({
  table: 'appointment_event',
  prepare: prepareAppointments,
  seed: async (tx, tenantId) => {
    await tx.insert(appointmentEvent).values({
      tenantId,
      appointmentId: APPOINTMENT,
      kind: 'created',
      at: START,
      by: ACTOR,
      data: { overbooked: false, source: 'phone' },
    });
  },
  paths: {
    'an appointment’s history': (tx) =>
      tx.select().from(appointmentEvent).where(eq(appointmentEvent.appointmentId, APPOINTMENT)),
  },
});

export const appointmentQueueCounterCase = defineIsolationCase({
  table: 'appointment_queue_counter',
  prepare: async (ctx) => {
    await prepareBranches(ctx);
    await prepareMemberships(ctx);
  },
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(appointmentQueueCounter).values({
      tenantId,
      memberId: parentsOf(tenantId).membership,
      branchId: parentsOf(tenantId).branch,
      queueDate: '2026-12-05',
      shiftStart: 1020,
      lastNumber: 12,
    });
  },
  paths: {
    'the counters of occurrences (free time, booking)': (tx) =>
      tx
        .select()
        .from(appointmentQueueCounter)
        .where(eq(appointmentQueueCounter.queueDate, '2026-12-05')),
  },
});
