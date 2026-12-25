// Fixtures and samples of the route matrix for the A-04-04 booking routes: a fresh, active doctor
// of the callers' clinic in one shared branch with a slot week on every weekday from 2099-01-03,
// written as the superuser so each call sees access only. Every booking takes a fresh doctor and
// a fresh chart, so no call meets another's slot. The callers are not that doctor, so a doctor
// caller reaches another doctor's calendar: 404 (OD-155).
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import {
  appointment,
  branch,
  membership,
  roleAssignment,
  schedule,
  scheduleShift,
  scheduleWeek,
  user,
} from '@shifa/db';
import { fixtureId, superuserDb, syntheticPhones, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import type { Sample } from './route-matrix.expected.ts';

const phones = syntheticPhones(2026_12_04, 600);
let phoneIndex = 0;
function nextPhone(): string {
  const phone = phones[phoneIndex];
  phoneIndex += 1;
  if (!phone) throw new Error('out of booking phones');
  return phone;
}

export interface BookingDoctor {
  memberId: string;
  branchId: string;
}

const branches = new Map<string, Promise<string>>();

function branchOf(tenantId: string): Promise<string> {
  let id = branches.get(tenantId);
  if (!id) {
    id = superuserDb(workerDatabaseName())
      .insert(branch)
      .values({ tenantId, name: 'فرع الحجز' })
      .returning({ id: branch.id })
      .then(([row]) => {
        if (!row) throw new Error('branch not written');
        return row.id;
      });
    branches.set(tenantId, id);
  }
  return id;
}

/** A new active doctor of `tenantId` with 09:00–13:00 slots every day from 2099-01-03. */
export async function bookingDoctorOf(tenantId: string): Promise<BookingDoctor> {
  const db = superuserDb(workerDatabaseName());
  const actor = fixtureId('matrix booking owner');
  const branchId = await branchOf(tenantId);
  const userId = randomUUID();
  const phone = nextPhone();
  await db.insert(user).values({
    id: userId,
    name: 'طبيب الحجز',
    email: `${userId}@example.invalid`,
    phoneNumber: phone,
  });
  const memberId = randomUUID();
  await db.insert(membership).values({
    id: memberId,
    tenantId,
    userId,
    phoneE164: phone,
    displayName: 'طبيب الحجز',
    status: 'active',
  });
  await db.insert(roleAssignment).values({ tenantId, membershipId: memberId, role: 'doctor' });
  const [row] = await db
    .insert(schedule)
    .values({ tenantId, memberId, branchId, createdBy: actor, updatedBy: actor })
    .returning({ id: schedule.id });
  if (!row) throw new Error('schedule not written');
  const [week] = await db
    .insert(scheduleWeek)
    .values({ tenantId, scheduleId: row.id, effectiveFrom: '2099-01-03', createdBy: actor })
    .returning({ id: scheduleWeek.id });
  if (!week) throw new Error('week not written');
  await db.insert(scheduleShift).values(
    [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      tenantId,
      weekId: week.id,
      weekday,
      startMinute: 540,
      endMinute: 780,
      mode: 'slot' as const,
    })),
  );
  return { memberId, branchId };
}

let shared: Promise<BookingDoctor> | undefined;
export const readDoctor = (ctx: Parameters<Sample>[0]): Promise<BookingDoctor> => {
  shared ??= ctx.bookingDoctor();
  return shared;
};

/**
 * A fresh booked appointment (A-04-05) of a fresh booking doctor at 2099-01-05 10:00 Damascus,
 * written as the superuser; a caller that is a doctor is not its doctor (404).
 */
async function appointmentFor(ctx: Parameters<Sample>[0]) {
  const db = superuserDb(workerDatabaseName());
  const d = await ctx.bookingDoctor();
  const type = await ctx.appointmentType();
  const chart = await ctx.chart();
  const [b] = await db
    .select({ tenantId: branch.tenantId })
    .from(branch)
    .where(eq(branch.id, d.branchId));
  if (!b) throw new Error('booking branch not found');
  const actor = fixtureId('matrix booking owner');
  const [row] = await db
    .insert(appointment)
    .values({
      tenantId: b.tenantId,
      id: randomUUID(),
      patientId: chart.id,
      memberId: d.memberId,
      branchId: d.branchId,
      typeId: type.id,
      startsAt: new Date('2099-01-05T07:00:00.000Z'),
      endsAt: new Date('2099-01-05T07:20:00.000Z'),
      bufferUntil: new Date('2099-01-05T07:25:00.000Z'),
      source: 'phone',
      createHash: 'm'.repeat(64),
      createdBy: actor,
      updatedBy: actor,
    })
    .returning({ id: appointment.id, updatedAt: appointment.updatedAt });
  if (!row) throw new Error('appointment not written');
  return { id: row.id, updatedAt: row.updatedAt.toISOString(), doctor: d, typeId: type.id };
}

/** A queue write's body (A-05-02). */
const queueCommand = () => ({ commandId: randomUUID(), deviceTime: new Date().toISOString() });

export const A04_BOOKING_SAMPLES: Readonly<Record<string, Sample>> = {
  // A-05-02: the queue of the booking branch, its search, a list, arrival, no-show and devices
  'GET /queue/today': async (ctx) => ({
    url: `/queue/today?branchId=${(await readDoctor(ctx)).branchId}`,
  }),
  'POST /queue/search': async (ctx) => ({
    url: '/queue/search',
    body: { branchId: (await readDoctor(ctx)).branchId, text: '1234' },
  }),
  'GET /queue/:queueId/list': () => ({ url: `/queue/${randomUUID()}/list` }),
  'POST /appointments/:id/arrive': async (ctx) => ({
    url: `/appointments/${(await appointmentFor(ctx)).id}/arrive`,
    body: queueCommand(),
  }),
  'POST /appointments/:id/no-show': async (ctx) => ({
    url: `/appointments/${(await appointmentFor(ctx)).id}/no-show`,
    body: queueCommand(),
  }),
  'POST /appointments/:id/undo-arrival': async (ctx) => ({
    url: `/appointments/${(await appointmentFor(ctx)).id}/undo-arrival`,
    body: { ...queueCommand(), expectVersion: 0 },
  }),
  'POST /devices': () => ({
    url: '/devices',
    body: { label: `جهاز-${randomUUID().slice(0, 8)}` },
  }),
  // A-05-03: «طارئ» and a move on a booked appointment (not waiting), the branch's queue settings
  'POST /queue/entries/:appointmentId/emergency': async (ctx) => ({
    url: `/queue/entries/${(await appointmentFor(ctx)).id}/emergency`,
    body: { ...queueCommand(), reason: 'pain' },
  }),
  'POST /queue/entries/:appointmentId/move': async (ctx) => ({
    url: `/queue/entries/${(await appointmentFor(ctx)).id}/move`,
    body: { ...queueCommand(), expectVersion: 0, to: 'up' },
  }),
  // A-05-07: a reprint of the booked appointment's ticket (not waiting)
  'GET /queue/entries/:appointmentId/ticket': async (ctx) => ({
    url: `/queue/entries/${(await appointmentFor(ctx)).id}/ticket`,
  }),
  // A-05-08: the booking branch's offline snapshot; changes since a cursor the server never gave
  // (410 `cursor_too_old` once access passed)
  'GET /offline/snapshot': async (ctx) => ({
    url: `/offline/snapshot?branchId=${(await readDoctor(ctx)).branchId}`,
  }),
  'GET /offline/changes': async (ctx) => ({
    url: `/offline/changes?branchId=${(await readDoctor(ctx)).branchId}&since=never-given`,
  }),
  'POST /offline/commands': () => ({
    url: '/offline/commands',
    body: {
      deviceId: randomUUID(),
      commands: Array.from({ length: 201 }, () => ({
        ...queueCommand(),
        type: 'no_show',
        payload: { appointmentId: randomUUID() },
      })),
    },
  }),
  'GET /queue/walk-in-options': async (ctx) => ({
    url: `/queue/walk-in-options?branchId=${(await readDoctor(ctx)).branchId}`,
  }),
  'POST /queue/walk-ins': async (ctx) => {
    const doctor = await readDoctor(ctx);
    return {
      url: '/queue/walk-ins',
      body: {
        ...queueCommand(),
        branchId: doctor.branchId,
        doctorMemberId: doctor.memberId,
        typeId: (await ctx.appointmentType()).id,
        patientId: (await ctx.chart()).id,
      },
    };
  },
  // A-05-04: the calls on a queue id naming no occurrence, the entry routes on the booked
  // appointment, «دوري»
  'POST /queue/:queueId/next': () => ({ url: `/queue/${randomUUID()}/next`, body: queueCommand() }),
  'POST /queue/:queueId/recall': () => ({
    url: `/queue/${randomUUID()}/recall`,
    body: queueCommand(),
  }),
  'POST /queue/calls/:callId/undo': () => ({
    url: `/queue/calls/${randomUUID()}/undo`,
    body: queueCommand(),
  }),
  'PUT /queue/:queueId/delay': () => ({
    url: `/queue/${randomUUID()}/delay`,
    body: { ...queueCommand(), minutes: 15, reason: 'late_start' },
  }),
  'DELETE /queue/:queueId/delay': () => ({
    url: `/queue/${randomUUID()}/delay`,
    body: queueCommand(),
  }),
  'POST /queue/:queueId/delay/audience': () => ({
    url: `/queue/${randomUUID()}/delay/audience`,
    body: { minutes: 15 },
  }),
  'PUT /queue/:queueId/room': () => ({
    url: `/queue/${randomUUID()}/room`,
    body: { ...queueCommand(), roomId: null },
  }),
  'POST /queue/entries/:appointmentId/call': async (ctx) => ({
    url: `/queue/entries/${(await appointmentFor(ctx)).id}/call`,
    body: { ...queueCommand(), expectVersion: 0 },
  }),
  'POST /queue/entries/:appointmentId/back-to-waiting': async (ctx) => ({
    url: `/queue/entries/${(await appointmentFor(ctx)).id}/back-to-waiting`,
    body: queueCommand(),
  }),
  'POST /queue/entries/:appointmentId/reopen': async (ctx) => ({
    url: `/queue/entries/${(await appointmentFor(ctx)).id}/reopen`,
    body: queueCommand(),
  }),
  'GET /queue/mine': () => ({ url: '/queue/mine' }),
  'GET /realtime/token': () => ({ url: '/realtime/token' }),
  'GET /queue/settings': async (ctx) => ({
    url: `/queue/settings?branchId=${(await readDoctor(ctx)).branchId}`,
  }),
  'PATCH /queue/settings/doctors/:memberId': async (ctx) => ({
    url: `/queue/settings/doctors/${randomUUID()}?branchId=${(await readDoctor(ctx)).branchId}`,
    body: { walkInRule: 'every_n', n: 2, defaultRoomId: null, expectedUpdatedAt: null },
  }),
  // A-05-06: screens of the shared branch; a doctor, room or screen the clinic does not hold.
  'GET /queue/screens': async (ctx) => ({
    url: `/queue/screens?branchId=${(await readDoctor(ctx)).branchId}`,
  }),
  'POST /queue/screens': async (ctx) => ({
    url: '/queue/screens',
    body: {
      branchId: (await readDoctor(ctx)).branchId,
      name: 'شاشة',
      showBy: 'doctor',
      memberIds: [randomUUID()],
    },
  }),
  'PATCH /queue/screens/:id': () => ({
    url: `/queue/screens/${randomUUID()}`,
    body: {
      name: 'شاشة',
      showBy: 'doctor',
      memberIds: [randomUUID()],
      expectedUpdatedAt: new Date().toISOString(),
    },
  }),
  'POST /queue/screens/:id/pair': () => ({
    url: `/queue/screens/${randomUUID()}/pair`,
    body: { code: '123456' },
  }),
  'POST /queue/screens/:id/revoke': () => ({
    url: `/queue/screens/${randomUUID()}/revoke`,
    body: {},
  }),
  'POST /queue/screens/:id/test': () => ({
    url: `/queue/screens/${randomUUID()}/test`,
    body: {},
  }),
  'POST /screen-devices/pairing-codes': () => ({
    url: '/screen-devices/pairing-codes',
    body: {},
    // A fresh documentation-range address per call: the limit is 10 codes per IP.
    remoteAddress: `203.0.113.${String(randomInt(1, 255))}`,
  }),
  'POST /screen-devices/pairing-codes/poll': () => ({
    url: '/screen-devices/pairing-codes/poll',
    body: { pollToken: randomBytes(32).toString('base64url') },
  }),
  'GET /screen/state': () => ({ url: '/screen/state' }),
  'GET /screen/realtime-token': () => ({ url: '/screen/realtime-token' }),
  // A-05-07: a well-formed token no ticket has, from a fresh address (20 misses per address).
  'GET /public/queue/:token': () => ({
    url: `/public/queue/${randomBytes(16).toString('base64url')}`,
    remoteAddress: `203.0.113.${String(randomInt(1, 255))}`,
  }),
  'PATCH /queue/settings/branch/:branchId': async (ctx) => ({
    url: `/queue/settings/branch/${(await readDoctor(ctx)).branchId}`,
    body: { ticketWidth: '58', ticketLabel: 'room', expectedUpdatedAt: null },
  }),
  // A-04-05 part 2: «مواعيد تحتاج نقلاً» of the booking branch, the previews of the setup
  'GET /scheduling/needs-moving': async (ctx) => ({
    url: `/scheduling/needs-moving?branchId=${(await readDoctor(ctx)).branchId}`,
  }),
  'GET /scheduling/needs-moving/count': async (ctx) => ({
    url: `/scheduling/needs-moving/count?branchId=${(await readDoctor(ctx)).branchId}`,
  }),
  'POST /scheduling/appointment-types/:id/preview': async (ctx) => ({
    url: `/scheduling/appointment-types/${(await ctx.appointmentType()).id}/preview`,
    body: { doctorIds: null, roomIds: [] },
  }),
  'GET /scheduling/rooms/:id/archive-preview': async (ctx) => ({
    url: `/scheduling/rooms/${(await ctx.room()).id}/archive-preview`,
  }),
  // A-04-05 part 3: the calendar of the booking branch and a chart's appointments
  'GET /scheduling/calendar/day': async (ctx) => ({
    url: `/scheduling/calendar/day?branchId=${(await readDoctor(ctx)).branchId}&date=2099-01-05`,
  }),
  'GET /scheduling/calendar/week': async (ctx) => {
    const d = await readDoctor(ctx);
    return {
      url: `/scheduling/calendar/week?branchId=${d.branchId}&doctorId=${d.memberId}&from=2099-01-03`,
    };
  },
  'GET /scheduling/calendar/month': async (ctx) => ({
    url: `/scheduling/calendar/month?branchId=${(await readDoctor(ctx)).branchId}&month=2099-01`,
  }),
  'GET /patients/:id/appointments': async (ctx) => ({
    url: `/patients/${(await ctx.chart()).id}/appointments`,
  }),
  'GET /patients/:id/appointments/history': async (ctx) => ({
    url: `/patients/${(await ctx.chart()).id}/appointments/history?page=1`,
  }),
  'POST /branches/:id/time-zone-preview': async (ctx) => ({
    url: `/branches/${await ctx.branchId()}/time-zone-preview`,
    body: { timeZone: 'Europe/Berlin' },
  }),
  'GET /appointments/:id': async (ctx) => ({
    url: `/appointments/${(await appointmentFor(ctx)).id}`,
  }),
  'POST /appointments/:id/confirm': async (ctx) => {
    const a = await appointmentFor(ctx);
    return {
      url: `/appointments/${a.id}/confirm`,
      body: { channel: 'phone', expectedUpdatedAt: a.updatedAt },
    };
  },
  'POST /appointments/:id/cancel': async (ctx) => {
    const a = await appointmentFor(ctx);
    return {
      url: `/appointments/${a.id}/cancel`,
      body: { reason: 'clinic', expectedUpdatedAt: a.updatedAt },
    };
  },
  'POST /appointments/:id/reschedule': async (ctx) => {
    const a = await appointmentFor(ctx);
    return {
      url: `/appointments/${a.id}/reschedule`,
      body: {
        doctorId: a.doctor.memberId,
        typeId: a.typeId,
        start: '2099-01-05T08:00:00.000Z',
        queue: null,
        roomId: null,
        overbook: false,
        expectedUpdatedAt: a.updatedAt,
      },
    };
  },
  'GET /scheduling/free-time': async (ctx) => {
    const d = await readDoctor(ctx);
    const type = await ctx.appointmentType();
    return {
      url: `/scheduling/free-time?branchId=${d.branchId}&doctorId=${d.memberId}&typeId=${type.id}&from=2099-01-05&to=2099-01-06`,
    };
  },
  'POST /appointments': async (ctx) => {
    const d = await ctx.bookingDoctor();
    const type = await ctx.appointmentType();
    const chart = await ctx.chart();
    return {
      body: {
        id: randomUUID(),
        patientId: chart.id,
        branchId: d.branchId,
        doctorId: d.memberId,
        typeId: type.id,
        start: '2099-01-05T07:00:00.000Z',
        queue: null,
        roomId: null,
        note: null,
        source: 'phone',
        overbook: false,
      },
    };
  },
};
