// Who opened a chart, as its patient is told (spec A-11b criterion 26; data handling §3; slice A-11b-04):
// the day and the role, from the rows of the audited read path, never a member's name. Those of a
// chart that was merged into this one are its own.
import type { OpeningRole } from '@shifa/contracts';
import { auditEvent, CHART_READ_EVENTS, patient, type Tx } from '@shifa/db';
import { and, eq, gte, inArray, or, sql } from 'drizzle-orm';
import { DEFAULT_TIME_ZONE } from '../scheduling/index.ts';

export interface DayOpening {
  /** `YYYY-MM-DD` in the clinic. */
  day: string;
  role: OpeningRole;
}

/** Of a member with several roles, the one a record is read by comes first. */
const NEEDED = [
  ['doctor', 'doctor'],
  ['assistant', 'assistant'],
  ['receptionist', 'reception'],
  ['accountant', 'accountant'],
  ['owner', 'owner'],
] as const;

/** One line for each day and role since `since`, in no order. */
export async function openingsOf(tx: Tx, chartId: string, since: Date): Promise<DayOpening[]> {
  const day = sql<string>`to_char(${auditEvent.at} at time zone ${sql.raw(`'${DEFAULT_TIME_ZONE}'`)}, 'YYYY-MM-DD')`;
  const roles = sql<unknown>`${auditEvent.data} -> 'roles'`;
  const support = sql<boolean>`${auditEvent.data} ->> 'grantId' is not null`;
  const events = sql.raw(CHART_READ_EVENTS.map((e) => `'${e}'`).join(', '));
  const merged = tx
    .select({ id: patient.id })
    .from(patient)
    .where(eq(patient.mergedIntoId, chartId));
  const rows = await tx
    .selectDistinct({ day, roles, support })
    .from(auditEvent)
    .where(
      and(
        sql`${auditEvent.event} in (${events})`,
        or(eq(auditEvent.targetId, chartId), inArray(auditEvent.targetId, merged)),
        gte(auditEvent.at, since),
      ),
    );
  const lines = new Map<string, DayOpening>();
  for (const row of rows) {
    const held: unknown[] = Array.isArray(row.roles) ? row.roles : [];
    const role = row.support ? 'support' : NEEDED.find(([key]) => held.includes(key))?.[1];
    if (role !== undefined) lines.set(`${row.day}/${role}`, { day: row.day, role });
  }
  return [...lines.values()];
}
