// Helpers for the A-04-05 part 2 tests: «مواعيد تحتاج نقلاً» and its count, and the answers' shapes.
import type { LightMyRequestResponse } from 'fastify';
import { get } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import type { CardBody } from './support.ts';

export interface MovingItemBody extends Omit<CardBody, 'patient'> {
  patient: { id: string; displayName: string; fileNumber: number; contactPhone: string };
  cause:
    | 'doctor_left_branch'
    | 'branch_closure'
    | 'doctor_leave'
    | 'room_archived'
    | 'type_limits'
    | 'hours_changed';
  causeDetail: string | null;
  causeAt: string;
  past: boolean;
  nearest: { start: string; roomId: string | null } | null;
}

export interface MovingBody {
  timeZone: string;
  clinicPhone: string | null;
  counts: {
    total: number;
    byCause: { cause: string; count: number }[];
    byDoctor: { memberId: string; name: string; count: number }[];
  };
  items: MovingItemBody[];
}

export function needsMovingOf(
  app: TestApp,
  cookie: string,
  q: { branchId: string; cause?: string; doctorId?: string },
): Promise<LightMyRequestResponse> {
  const params = new URLSearchParams({ branchId: q.branchId });
  if (q.cause) params.set('cause', q.cause);
  if (q.doctorId) params.set('doctorId', q.doctorId);
  return get(app, `/scheduling/needs-moving?${params.toString()}`, cookie);
}

export async function needsMoving(
  app: TestApp,
  cookie: string,
  q: { branchId: string; cause?: string; doctorId?: string },
): Promise<MovingBody> {
  const res = await needsMovingOf(app, cookie, q);
  if (res.statusCode !== 200)
    throw new Error(`needs moving: ${String(res.statusCode)} ${res.body}`);
  return res.json<MovingBody>();
}

export async function movingCount(app: TestApp, cookie: string, branchId: string) {
  const res = await get(app, `/scheduling/needs-moving/count?branchId=${branchId}`, cookie);
  if (res.statusCode !== 200) throw new Error(`count: ${String(res.statusCode)} ${res.body}`);
  return res.json<{ count: number }>().count;
}

/** The items of one doctor. */
export const itemsOf = (body: MovingBody, doctorId: string) =>
  body.items.filter((i) => i.doctor.memberId === doctorId);
