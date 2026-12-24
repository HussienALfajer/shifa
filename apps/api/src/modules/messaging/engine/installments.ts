// The reminder of an installment, the day before it (spec A-09 criterion 8, OD-268; slice A-09-03):
// one message for a chart and a day, however many of its installments fall on it. Billing says who
// owes one; whether it still does is asked again when the message leaves.
import { type MessageRowState, message, type Tx } from '@shifa/db';
import { and, eq, inArray } from 'drizzle-orm';
import { addDays, dayBounds, todayIn } from '../../scheduling/index.ts';
import { zonesOf } from './appointments.ts';
import { eventsOn, type NewMessage, plan } from './ledger.ts';
import type { InstallmentsPort } from './ports.ts';
import { installmentWindow } from './timing.ts';
import { archivedCharts } from './truth.ts';

export const installmentKey = (patientId: string, dueDay: string): string =>
  `installment:${patientId}:${dueDay}`;

/** Plans the reminders of the installments due tomorrow, on each branch's own calendar. */
export async function planInstallments(
  tx: Tx,
  tenantId: string,
  port: InstallmentsPort,
  now: Date,
): Promise<void> {
  if (!(await eventsOn(tx)).has('installment')) return;
  const today = todayIn('UTC', { now: () => now });
  const rows = new Map<string, NewMessage>();
  for (const day of [today, addDays(today, 1), addDays(today, 2)]) {
    const owed = await port.due(tx, day);
    const archived = await archivedCharts(
      tx,
      owed.map((d) => d.patientId),
    );
    const due = owed.filter((d) => !archived.has(d.patientId));
    const zones = await zonesOf(
      tx,
      due.map((d) => d.branchId),
    );
    for (const { patientId, branchId } of due) {
      const zone = zones.get(branchId) ?? 'UTC';
      if (addDays(todayIn(zone, { now: () => now }), 1) !== day) continue;
      const key = installmentKey(patientId, day);
      const window = installmentWindow({ now, dueDay: day, zone, key });
      if (window === null || rows.has(key)) continue;
      rows.set(key, {
        tenantId,
        event: 'installment',
        key,
        patientId,
        branchId,
        dueDay: day,
        ...window,
        endsAt: dayBounds(day, zone).end,
      });
    }
  }
  await plan(tx, [...rows.values()], now);
}

export interface InstallmentTold {
  state: MessageRowState;
  at: Date;
}

/** How the reminders of a chart's installments stand, by due date; those never written are absent. */
export async function installmentsTold(
  tx: Tx,
  patientId: string,
  dueDays: readonly string[],
): Promise<ReadonlyMap<string, InstallmentTold>> {
  if (dueDays.length === 0) return new Map();
  const rows = await tx
    .select({ dueDay: message.dueDay, state: message.state, at: message.updatedAt })
    .from(message)
    .where(
      and(
        eq(message.event, 'installment'),
        eq(message.patientId, patientId),
        inArray(message.dueDay, [...new Set(dueDays)]),
      ),
    );
  return new Map(rows.map((r) => [r.dueDay ?? '', { state: r.state, at: r.at }]));
}
