// The photo of an expense's paper (OD-196; spec A-07 criteria 26, 57; slice A-07-09), apart from
// `cash_movement`, which never changes, so one may be added after the expense. Append-only tenant
// table: another photo of the same expense is another row, the last one shown; the ones before
// stay. A trigger takes one only for an expense whose session is not closed.
import { sql } from 'drizzle-orm';
import {
  foreignKey,
  index,
  pgTable,
  primaryKey,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { cashMovement } from './billing-sessions.ts';
import { storedFile } from './files.ts';
import { tenant } from './platform.ts';

export const cashMovementPhoto = pgTable(
  'cash_movement_photo',
  {
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenant.id),
    id: uuid('id').notNull().default(sql`uuidv7()`),
    movementId: uuid('movement_id').notNull(),
    fileId: uuid('file_id').notNull(),
    /** The user who attached it (no foreign key). */
    attachedBy: uuid('attached_by').notNull(),
    attachedAt: timestamp('attached_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ name: 'cash_movement_photo_pkey', columns: [t.tenantId, t.id] }),
    unique('cash_movement_photo_tenant_id_file_id_key').on(t.tenantId, t.fileId),
    index('cash_movement_photo_tenant_id_movement_id_idx').on(t.tenantId, t.movementId),
    foreignKey({
      name: 'cash_movement_photo_movement_fk',
      columns: [t.tenantId, t.movementId],
      foreignColumns: [cashMovement.tenantId, cashMovement.id],
    }),
    foreignKey({
      name: 'cash_movement_photo_file_fk',
      columns: [t.tenantId, t.fileId],
      foreignColumns: [storedFile.tenantId, storedFile.id],
    }),
  ],
);
