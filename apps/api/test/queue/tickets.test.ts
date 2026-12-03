// Spec A-05 criteria 14, 15, 40, 44 (slice A-05-07; contract rows «حضر» `ticket`, «مراجع بدون
// موعد» Add `ticket`, "Reprint a ticket"): the arrival and walk-in answers carry the ticket to
// print: clinic and branch, the label by the branch's setting (the doctor and the room, or the
// room; the doctor's name when the doctor has no room), the number, `ahead` and the expected
// time as the board shows them, the width, the time printed and the QR link `/q/<token>` (22
// characters). A reprint answers the same link marked as a copy (`copy: true`) while the patient
// waits or is in the room; otherwise 409 `not_waiting`; 404 out of reach. One audit row
// `queue.ticket_reprinted` with the number, never the token. The token is stored only as its
// SHA-256, in one `server` row per appointment that expires at the end of the branch's day.
import { createHash, randomUUID } from 'node:crypto';
import { Ticket } from '@shifa/contracts';
import { queueTicketToken } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dayBounds } from '../../src/modules/scheduling/index.ts';
import { CLINIC_WEB_URL } from '../platform/support.ts';
import { createRoom, get } from '../scheduling/support.ts';
import { called, nextOf } from './call-support.ts';
import { saveBranch, saveDoctor, settingsOf } from './order-support.ts';
import {
  arriveOf,
  cardOf,
  command,
  DAY,
  type DayWorld,
  dayWorld,
  errorOf,
  type Member,
  moveTo,
  noShowOf,
  queueAudit,
  slotAt,
  today,
  ZONE,
} from './support.ts';
import { added, walkInBody, walkInOf } from './walk-in-support.ts';

let w: DayWorld;
let doctor: Member;
let roomless: Member;
let roomName = '';
const slots: string[] = [];
let roomlessSlot = '';
let absent = '';
let notArrived = '';

const URL_OF = new RegExp(`^${CLINIC_WEB_URL}/q/([A-Za-z0-9_-]{22})$`);
const tokenOf = (url: string) => URL_OF.exec(url)?.[1] ?? '';
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

const reprintOf = (cookie: string, id: string) =>
  get(w.world.app, `/queue/entries/${id}/ticket`, cookie);

async function arrive(id: string, body = command(w.clock), cookie = w.desk.cookie) {
  const res = await arriveOf(w.world.app, cookie, id, body);
  if (res.statusCode !== 200) throw new Error(`arrive: ${String(res.statusCode)} ${res.body}`);
  const json = res.json<{
    ticket: unknown;
    entry: { ticketNumber: number; ahead: number | null };
  }>();
  return { ...json, ticket: Ticket.parse(json.ticket) };
}

function tokenRows(appointmentId: string) {
  return superuserDb(workerDatabaseName())
    .select()
    .from(queueTicketToken)
    .where(eq(queueTicketToken.appointmentId, appointmentId));
}

beforeAll(async () => {
  w = await dayWorld(2026_12_07_01);
  doctor = await w.doctor();
  roomless = await w.doctor();
  roomName = 'العيادة 3';
  const room = await createRoom(w.world.app, w.owner, {
    branchId: w.clinic.branchId,
    name: roomName,
  });
  const saved = await saveDoctor(w.world.app, w.owner, w.clinic.branchId, doctor.membershipId, {
    walkInRule: 'every_n',
    n: 2,
    defaultRoomId: room.id,
    expectedUpdatedAt: null,
  });
  if (saved.statusCode !== 200) throw new Error(`room: ${saved.body}`);
  for (const time of ['09:00', '09:10', '09:20', '09:30']) {
    slots.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  roomlessSlot = (await slotAt(w, roomless.membershipId, '09:00')).id;
  absent = (await slotAt(w, doctor.membershipId, '11:00')).id;
  notArrived = (await slotAt(w, doctor.membershipId, '11:10')).id;
  await moveTo(w, '08:40');
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('the arrival’s ticket', () => {
  it('carries what the ticket prints, as the board shows it (doctor and room by default)', async () => {
    const first = await arrive(slots[0] ?? '');
    const second = await arrive(slots[1] ?? '');
    const { ticket } = second;
    const card = cardOf(await today(w), doctor.membershipId);
    const entry = card.waiting.find((e) => e.appointmentId === slots[1]);
    expect(card.room?.name).toBe(roomName);
    expect(ticket).toMatchObject({
      label: `${card.doctor.name} · ${roomName}`,
      ticketNumber: second.entry.ticketNumber,
      ahead: entry?.ahead,
      expectedAt: entry?.expectedAt,
      printedAt: w.clock.now().toISOString(),
      width: '80',
      provisional: false,
      copy: false,
    });
    expect(ticket.ahead).toBe(1);
    expect(ticket.clinicName.length).toBeGreaterThan(0);
    expect(ticket.branchName.length).toBeGreaterThan(0);
    expect(ticket.url).toMatch(URL_OF);
    expect(first.ticket.url).not.toBe(ticket.url);
  });

  it('stores only the token’s hash, once, expiring at the end of the branch’s day', async () => {
    const replayBody = command(w.clock);
    const a = await arrive(slots[2] ?? '', replayBody);
    const token = tokenOf(a.ticket.url);
    // The same command again answers the same ticket and adds no row.
    const again = await arrive(slots[2] ?? '', replayBody);
    expect(again.ticket.url).toBe(a.ticket.url);
    const rows = await tokenRows(slots[2] ?? '');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      tenantId: w.clinic.clinicId,
      tokenHash: sha256(token),
      origin: 'server',
      expiresAt: dayBounds(DAY, ZONE).end,
    });
    expect(JSON.stringify(rows)).not.toContain(token);
  });

  it('names the doctor when the doctor has no room today', async () => {
    const { ticket } = await arrive(roomlessSlot);
    const card = cardOf(await today(w), roomless.membershipId);
    expect(card.room).toBeNull();
    expect(ticket.label).toBe(card.doctor.name);
  });

  it('follows the branch’s label and width', async () => {
    const settings = await settingsOf(w.world.app, w.owner, w.clinic.branchId);
    const { updatedAt } = settings.json<{ updatedAt: string | null }>();
    const res = await saveBranch(w.world.app, w.owner, w.clinic.branchId, {
      ticketWidth: '58',
      ticketLabel: 'room',
      expectedUpdatedAt: updatedAt,
    });
    expect(res.statusCode, res.body).toBe(200);
    const { ticket } = await arrive(slots[3] ?? '');
    expect(ticket).toMatchObject({ label: roomName, width: '58' });
  });
});

describe('the walk-in’s ticket', () => {
  it('comes with the walk-in, on the doctor’s live shift', async () => {
    await moveTo(w, '09:05');
    const body = added(await walkInOf(w, w.desk.cookie, walkInBody(w, doctor.membershipId)));
    const ticket = Ticket.parse(body.ticket);
    expect(ticket).toMatchObject({
      label: roomName,
      ticketNumber: body.entry.ticketNumber,
      ahead: body.entry.ahead,
      expectedAt: body.entry.expectedAt,
      copy: false,
      provisional: false,
    });
    expect(ticket.url).toMatch(URL_OF);
    expect(await tokenRows(body.entry.appointmentId)).toHaveLength(1);
  });
});

describe('reprint', () => {
  it('answers the same link, marked as a copy, and audits the number only', async () => {
    const id = slots[1] ?? '';
    const first = (await tokenRows(id))[0];
    const res = await reprintOf(w.desk.cookie, id);
    expect(res.statusCode, res.body).toBe(200);
    const ticket = Ticket.parse(res.json());
    expect(ticket.copy).toBe(true);
    expect(sha256(tokenOf(ticket.url))).toBe(first?.tokenHash);
    expect(ticket.printedAt).toBe(w.clock.now().toISOString());
    const audit = (await queueAudit(w.clinic.clinicId)).filter(
      (r) => r.event === 'queue.ticket_reprinted',
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]?.data).toEqual({ ticketNumber: ticket.ticketNumber });
    expect(JSON.stringify(audit)).not.toContain(tokenOf(ticket.url));
    expect(await tokenRows(id)).toHaveLength(1);
  });

  it('works while the patient is in the room', async () => {
    const queueId = cardOf(await today(w), doctor.membershipId).queueId;
    const call = called(await nextOf(w, w.desk.cookie, queueId));
    const res = await reprintOf(w.desk.cookie, call.card.inRoom?.appointmentId ?? '');
    expect(res.statusCode, res.body).toBe(200);
    expect(Ticket.parse(res.json())).toMatchObject({ copy: true, ahead: null });
  });

  it('lets a doctor reprint their own patient’s ticket, not another doctor’s (404)', async () => {
    expect((await reprintOf(doctor.cookie, slots[2] ?? '')).statusCode).toBe(200);
    expect((await reprintOf(roomless.cookie, slots[2] ?? '')).statusCode).toBe(404);
  });

  it('answers 409 not_waiting before arrival and after a no-show', async () => {
    const before = await reprintOf(w.desk.cookie, notArrived);
    expect(before.statusCode).toBe(409);
    expect(errorOf(before).code).toBe('not_waiting');
    const marked = await noShowOf(w.world.app, w.desk.cookie, absent, command(w.clock));
    expect(marked.statusCode, marked.body).toBe(200);
    const after = await reprintOf(w.desk.cookie, absent);
    expect(after.statusCode).toBe(409);
    expect(errorOf(after).code).toBe('not_waiting');
  });

  it('answers 404 for an appointment the clinic does not hold', async () => {
    expect((await reprintOf(w.desk.cookie, randomUUID())).statusCode).toBe(404);
    const other = await w.world.clinic();
    expect((await reprintOf(other.owner.cookie, slots[1] ?? '')).statusCode).toBe(404);
  });
});
