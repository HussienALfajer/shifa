// Helpers for the A-05-07 public QR read: `GET /public/queue/:token` from a given address, the
// token of a ticket's link, and a world with a doctor in a room and three arrivals.
import { createHash } from 'node:crypto';
import { PublicQueueStatus, Ticket } from '@shifa/contracts';
import type { LightMyRequestResponse } from 'fastify';
import { CLINIC_WEB_URL } from '../platform/support.ts';
import { createRoom } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import { saveDoctor } from './order-support.ts';
import { freshIp } from './screen-support.ts';
import { arriveOf, command, type DayWorld, type Member, moveTo, slotAt } from './support.ts';

export { freshIp };

const URL_OF = new RegExp(`^${CLINIC_WEB_URL}/q/([A-Za-z0-9_-]{22})$`);

/** The token of a ticket's QR link. */
export function tokenOf(url: string): string {
  const token = URL_OF.exec(url)?.[1];
  if (!token) throw new Error('not a ticket link');
  return token;
}

export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

/** `GET /public/queue/<token>` from `ip`, with no session. */
export const publicOf = (app: TestApp, token: string, ip = freshIp()) =>
  app.app.inject({ method: 'GET', url: `/public/queue/${token}`, remoteAddress: ip });

export function publicStatus(res: LightMyRequestResponse): PublicQueueStatus {
  if (res.statusCode !== 200) throw new Error(`public: ${String(res.statusCode)} ${res.body}`);
  return PublicQueueStatus.strict().parse(res.json());
}

export interface PublicWorld {
  doctor: Member;
  roomName: string;
  /** The three appointments of 09:00, 09:10, 09:20, arrived in that order. */
  ids: string[];
  tickets: Ticket[];
}

/** A doctor with a room, three slots arrived at 08:40. */
export async function publicWorld(w: DayWorld): Promise<PublicWorld> {
  const doctor = await w.doctor();
  const roomName = 'العيادة 3';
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
  const ids: string[] = [];
  for (const time of ['09:00', '09:10', '09:20']) {
    ids.push((await slotAt(w, doctor.membershipId, time)).id);
  }
  await moveTo(w, '08:40');
  const tickets: Ticket[] = [];
  for (const id of ids) {
    const res = await arriveOf(w.world.app, w.desk.cookie, id, command(w.clock));
    if (res.statusCode !== 200) throw new Error(`arrive: ${String(res.statusCode)} ${res.body}`);
    tickets.push(Ticket.parse(res.json<{ ticket: unknown }>().ticket));
  }
  return { doctor, roomName, ids, tickets };
}
