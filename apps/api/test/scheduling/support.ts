// Helpers for the A-04-02 tests: the calls of the room and appointment-type routes, a branch
// added through the API, and the clinic's `scheduling.*` and `branch.time_zone_changed` rows.
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, like, or } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { put } from '../entitlements/support.ts';
import type { TestApp } from '../support.ts';
import { get, patch, post } from '../team/support.ts';

export { get, patch, post, put };

export interface RoomBody {
  id: string;
  branchId: string;
  name: string;
  kind: 'room' | 'chair' | 'device';
  order: number;
  typeNames: string[];
  archivedAt: string | null;
  updatedAt: string;
}

export interface RoomListBody {
  items: RoomBody[];
  countsByBranch: { branchId: string; active: number; archived: number }[];
}

export interface TypeBody {
  id: string;
  name: string;
  durationMinutes: number;
  bufferMinutes: number;
  colour: string;
  doctorIds: string[] | null;
  doctorNames: string[];
  roomIds: string[];
  roomNames: string[];
  roomBranchIds: string[];
  archivedAt: string | null;
  updatedAt: string;
  /** The service a visit of this type starts with (A-06-04a); null when none. */
  defaultServiceId?: string | null;
}

export interface TypeListBody {
  items: TypeBody[];
  counts: { active: number; archived: number };
}

export function errorOf(res: LightMyRequestResponse): {
  code?: string;
  existingName?: string;
  details?: { path: string; code: string; reason?: string }[];
  stale?: { updatedAt: string; updatedByName: string | null };
} {
  return res.json<{ error: ReturnType<typeof errorOf> }>().error;
}

export async function createRoom(
  app: TestApp,
  cookie: string,
  body: { branchId: string; name: string; kind?: string },
): Promise<RoomBody> {
  const res = await post(app, '/scheduling/rooms', { kind: 'room', ...body }, cookie);
  if (res.statusCode !== 201) throw new Error(`room: ${String(res.statusCode)} ${res.body}`);
  return res.json<RoomBody>();
}

export async function listRooms(
  app: TestApp,
  cookie: string,
  branchId: string,
  archived = false,
): Promise<RoomListBody> {
  const res = await get(
    app,
    `/scheduling/rooms?branchId=${branchId}${archived ? '&archived=true' : ''}`,
    cookie,
  );
  if (res.statusCode !== 200) throw new Error(`rooms: ${String(res.statusCode)} ${res.body}`);
  return res.json<RoomListBody>();
}

let typeNumber = 0;

/** A type body with a fresh name (names are unique among active types after folding). */
export function typeBody(extra: Record<string, unknown> = {}): Record<string, unknown> {
  typeNumber += 1;
  return {
    name: `نوع تجريبي ${String(typeNumber)}`,
    durationMinutes: 20,
    bufferMinutes: 5,
    colour: 'teal',
    doctorIds: null,
    roomIds: [],
    ...extra,
  };
}

export async function createType(
  app: TestApp,
  cookie: string,
  extra: Record<string, unknown> = {},
): Promise<TypeBody> {
  const res = await post(app, '/scheduling/appointment-types', typeBody(extra), cookie);
  if (res.statusCode !== 201) throw new Error(`type: ${String(res.statusCode)} ${res.body}`);
  return res.json<TypeBody>();
}

export async function listTypes(
  app: TestApp,
  cookie: string,
  archived = false,
): Promise<TypeListBody> {
  const res = await get(
    app,
    `/scheduling/appointment-types${archived ? '?archived=true' : ''}`,
    cookie,
  );
  if (res.statusCode !== 200) throw new Error(`types: ${String(res.statusCode)} ${res.body}`);
  return res.json<TypeListBody>();
}

/** A branch added by the owner (the clinic must be `multi_branch`). */
export async function addBranchViaApi(
  app: TestApp,
  cookie: string,
  name: string,
): Promise<{ id: string; updatedAt: string; timeZone: string }> {
  const res = await post(app, '/branches', { name }, cookie);
  if (res.statusCode !== 201) throw new Error(`branch: ${String(res.statusCode)} ${res.body}`);
  return res.json<{ id: string; updatedAt: string; timeZone: string }>();
}

/** The super admin lifts the clinic's branch limit (the plan's 5), so a file may add many. */
export async function openBranchLimit(
  world: { app: TestApp; admin: { cookie: string } },
  clinicId: string,
): Promise<void> {
  const res = await put(
    world.app,
    `/platform/clinics/${clinicId}/overrides/limits.branches`,
    { value: 50, reason: 'فروع كثيرة لاختبار الغرف' },
    world.admin.cookie,
  );
  if (res.statusCode !== 200) throw new Error(`limit: ${String(res.statusCode)} ${res.body}`);
}

/** The clinic's scheduling and zone audit rows, oldest first. */
export function schedulingAudit(tenantId: string) {
  return superuserDb(workerDatabaseName())
    .select()
    .from(auditEvent)
    .where(
      and(
        eq(auditEvent.tenantId, tenantId),
        or(
          like(auditEvent.event, 'scheduling.%'),
          eq(auditEvent.event, 'branch.time_zone_changed'),
        ),
      ),
    )
    .orderBy(asc(auditEvent.at), asc(auditEvent.id));
}
