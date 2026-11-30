// Isolation cases of the A-04-02 scheduling setup tables. `room` holds a branch's rooms and
// `appointment_type` the clinic's types: shifa_app reads, adds and updates both in its own clinic
// and deletes neither (archived, never deleted), so the runner expects every DELETE refused by
// privileges. The link tables (`appointment_type_doctor`, `appointment_type_room`) are replaced by
// delete and add, never updated. The same names in both clinics: a name is unique within its
// clinic (and a room's within its branch) only.
import { eq } from 'drizzle-orm';
import {
  appointmentType,
  appointmentTypeDoctor,
  appointmentTypeRoom,
  room,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';

const ACTOR = fixtureId('isolation scheduling actor');
const roomId = (tenantId: string) => fixtureId(`isolation room ${tenantId}`);
const typeId = (tenantId: string) => fixtureId(`isolation type ${tenantId}`);

const roomRow = (tenantId: string, n: number) => ({
  tenantId,
  ...(n === 0 ? { id: roomId(tenantId) } : {}),
  branchId: parentsOf(tenantId).branch,
  name: `كرسي ${String(n + 1)}`,
  nameKey: `كرسي ${String(n + 1)}`,
  kind: 'chair' as const,
  position: n,
  createdBy: ACTOR,
  updatedBy: ACTOR,
});

const typeRow = (tenantId: string, n: number) => ({
  tenantId,
  ...(n === 0 ? { id: typeId(tenantId) } : {}),
  name: n === 0 ? 'استشارة جديدة' : 'مراجعة',
  nameKey: n === 0 ? 'استشاره جديده' : 'مراجعه',
  durationMinutes: 20,
  bufferMinutes: 5,
  colour: 'teal' as const,
  allDoctors: n === 0,
  createdBy: ACTOR,
  updatedBy: ACTOR,
});

export const roomCase = defineIsolationCase({
  table: 'room',
  prepare: prepareBranches,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(room).values([roomRow(tenantId, 0), roomRow(tenantId, 1)]);
  },
  paths: {
    'every room (lists, counts by branch, type rooms)': (tx) => tx.select().from(room),
    'one branch’s rooms (list, order)': (tx) =>
      tx.select().from(room).where(eq(room.kind, 'chair')),
    'a name taken (folded)': (tx) => tx.select().from(room).where(eq(room.nameKey, 'كرسي 1')),
  },
});

export const appointmentTypeCase = defineIsolationCase({
  table: 'appointment_type',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(appointmentType).values([typeRow(tenantId, 0), typeRow(tenantId, 1)]);
  },
  paths: {
    'every type (list, counts, starter check)': (tx) => tx.select().from(appointmentType),
    'a name taken (folded)': (tx) =>
      tx.select().from(appointmentType).where(eq(appointmentType.nameKey, 'مراجعه')),
  },
});

/** A type, a room and a doctor member in each clinic before the link seeds. */
async function prepareLinks(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareMemberships(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, async (tx) => {
      await tx.insert(appointmentType).values(typeRow(tenantId, 0));
      await tx.insert(room).values(roomRow(tenantId, 0));
    });
  }
}

export const appointmentTypeDoctorCase = defineIsolationCase({
  table: 'appointment_type_doctor',
  prepare: prepareLinks,
  withoutPrivilege: ['update'],
  seed: async (tx, tenantId) => {
    await tx
      .insert(appointmentTypeDoctor)
      .values({ tenantId, typeId: typeId(tenantId), memberId: parentsOf(tenantId).membership });
  },
  paths: {
    'the doctors of the types read': (tx) => tx.select().from(appointmentTypeDoctor),
  },
});

export const appointmentTypeRoomCase = defineIsolationCase({
  table: 'appointment_type_room',
  prepare: prepareLinks,
  withoutPrivilege: ['update'],
  seed: async (tx, tenantId) => {
    await tx
      .insert(appointmentTypeRoom)
      .values({ tenantId, typeId: typeId(tenantId), roomId: roomId(tenantId) });
  },
  paths: {
    'the rooms of the types read (and the types of a room)': (tx) =>
      tx.select().from(appointmentTypeRoom),
  },
});
