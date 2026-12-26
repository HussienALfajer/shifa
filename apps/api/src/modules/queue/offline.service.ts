// Offline reception's pull (spec A-05 criterion 21; slice A-05-08; contract rows "Keep today on
// the device" and "Changes since"). `queue.offline` in the branch (403 `forbidden`, or
// `branch_not_held` when held in another branch only; a branch the clinic does not hold 404), never
// in a support session. Both first apply the automatic no-show (its writes are then in the answer).
// * The snapshot prunes changes older than 36 h in its own transaction, then reads the counter
//   and the day in one snapshot (REPEATABLE READ): the state sent is the counter's moment, and a
//   change after it is answered by the next changes. Then, in a transaction of their own, one
//   audit row `queue.offline_snapshot` (the branch, how many appointments and charts) and the
//   device's billing mark (a write in the snapshot meeting the device's sync would fail 40001).
// * The changes after a cursor: 410 `cursor_too_old` for a cursor of another day or branch, below
//   the pruned number or above the counter; else the changed rows up to the counter, turned into
//   what a fresh snapshot shows of each entity they touch: a doctor's cards and counters (an
//   appointment, its occurrence, its room or its chart's no-show count changed), an appointment,
//   a chart of today's (an appointment moving out of today also deletes its chart when no other
//   appointment of today holds it). An entity gone from today, or out of the member's reach, is
//   `delete`. Each entity once, in the order its first change was committed. Billing entities
//   (A-06-08) follow, built by the billing module for a member holding `billing.charge`; the
//   snapshot's `billing` block too.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  OfflineChange,
  OfflineChanges,
  OfflineDoctorSetting,
  OfflineSnapshot,
  QueueTicketLabel,
  QueueTicketWidth,
} from '@shifa/contracts';
import { appointment, auditEvent, queueSetting, type ShifaDb, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { ApiError } from '../../platform/errors.ts';
import { occurrencesById, ruleAt } from '../appointments/index.ts';
import {
  chargesIn,
  isBillingChange,
  markDeviceSnapshot,
  offlineBilling,
  offlineBillingChanges,
} from '../billing/index.ts';
import { inactiveCharts } from '../patients/index.ts';
import { activeRooms, activeTypes, todayIn } from '../scheduling/index.ts';
import { branchValues, QUEUE_TICKET_LABEL_KEY, QUEUE_TICKET_WIDTH_KEY } from '../settings/index.ts';
import { playList } from '../voice/index.ts';
import { type Reach, viewReach, type Who } from './access.ts';
import { attachExtras } from './card-extras.ts';
import { branchZone } from './day.ts';
import { QueueMovesService } from './moves.service.ts';
import { type OfflineDay, offlineDay } from './offline-day.ts';
import {
  type ChangeRow,
  changesAfter,
  counterOf,
  cursorTooOld,
  formatCursor,
  parseCursor,
  pruneChanges,
} from './offline-store.ts';
import { sessionDevice } from './queue-store.ts';
import { loadVoice, phraseOf, screenVoiceOf, voiceMark } from './voice-state.ts';

/** The member's offline reach in `branchId`: 403 without `queue.offline` there. */
async function offlineReach(tx: Tx, who: Who, branchId: string): Promise<Reach> {
  const { here, elsewhere } = who.permissions.rolesGranting(
    who.principal,
    'queue.offline',
    branchId,
  );
  if (here.length === 0) throw new ApiError(403, elsewhere ? 'branch_not_held' : 'forbidden');
  await branchZone(tx, branchId);
  return viewReach(tx, who, branchId);
}

/** Each doctor's walk-in rule in force now and default room (A-05-03). */
async function doctorSettings(
  tx: Tx,
  branchId: string,
  memberIds: readonly string[],
  now: Date,
): Promise<OfflineDoctorSetting[]> {
  const rows = memberIds.length
    ? await tx
        .select()
        .from(queueSetting)
        .where(inArray(queueSetting.memberId, [...memberIds]))
    : [];
  return memberIds.map((memberId) => {
    const own = rows.filter((r) => r.memberId === memberId && r.branchId === branchId);
    const rule = ruleAt(
      own.map((r) => ({ walkInRule: r.walkInRule, n: r.walkInN, appliesFrom: r.appliesFrom })),
      now,
    );
    const room = [...own].sort((a, b) => b.setAt.getTime() - a.setAt.getTime())[0];
    return {
      memberId,
      walkInRule: rule.rule,
      n: rule.n,
      defaultRoomId: room?.defaultRoomId ?? null,
    };
  });
}

@Injectable()
export class OfflineService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(QueueMovesService) private readonly moves: QueueMovesService,
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
  ) {}

  async snapshot(who: Who, branchId: string, requestId: string): Promise<OfflineSnapshot> {
    await this.tenants.run(who.scope, (tx) => offlineReach(tx, who, branchId));
    await this.#sweep(who, branchId, requestId);
    await this.tenants.run(who.scope, (tx) => pruneChanges(tx, this.clock.now()));
    const now = this.clock.now();
    // One snapshot: the counter, the cards and their entries from the same moment. It reads only:
    // the audit row and the device's billing mark follow in a transaction of their own.
    const read = await this.tenants.read(who.scope, async (tx) => {
      const counter = await counterOf(tx);
      const reach = await offlineReach(tx, who, branchId);
      const built = await offlineDay(tx, who.scope.tenantId, branchId, reach, now);
      const { day } = built;
      await attachExtras(tx, who, branchId, built.entries);
      const tickets = await branchValues(tx, who.scope.tenantId, branchId, [
        QUEUE_TICKET_WIDTH_KEY,
        QUEUE_TICKET_LABEL_KEY,
      ]);
      const device = await sessionDevice(tx, who.principal.sessionId);
      const billing = await offlineBilling(
        tx,
        who,
        {
          branchId,
          patientIds: built.patients.map((p) => p.id),
          deviceId: device?.id ?? null,
        },
        this.clock,
      );
      const answer: Omit<OfflineSnapshot, 'billing' | 'playList'> = {
        cursor: formatCursor({
          date: day.today,
          branchId,
          seq: counter.value,
          voice: voiceMark(built.voice),
          billing: billing !== null,
        }),
        timeZone: day.zone,
        date: day.today,
        now: now.toISOString(),
        deviceId: device?.id ?? null,
        cards: built.cards,
        appointments: built.appointments,
        patients: built.patients,
        doctors: day.doctors,
        rooms: (await activeRooms(tx, branchId)).map(({ id, name }) => ({
          id,
          name,
          phraseKey: phraseOf(built.voice, id),
        })),
        types: await activeTypes(tx),
        settings: {
          branch: {
            ticketWidth: tickets.values.get(QUEUE_TICKET_WIDTH_KEY) as QueueTicketWidth,
            ticketLabel: tickets.values.get(QUEUE_TICKET_LABEL_KEY) as QueueTicketLabel,
          },
          doctors: await doctorSettings(
            tx,
            branchId,
            day.doctors.map((d) => d.memberId),
            now,
          ),
        },
        counters: built.counters,
        voice: screenVoiceOf(built.voice, null),
      };
      return { answer, billing };
    });
    const billing = await this.tenants.run(who.scope, async (tx) => {
      await tx.insert(auditEvent).values({
        tenantId: who.scope.tenantId,
        actorId: who.scope.userId,
        targetId: branchId,
        event: 'queue.offline_snapshot',
        requestId,
        data: {
          appointments: read.answer.appointments.length,
          patients: read.answer.patients.length,
          deviceId: read.answer.deviceId,
        },
      });
      if (read.billing === null) return null;
      const { billing: block, mark } = read.billing;
      return {
        ...block,
        counters: await markDeviceSnapshot(tx, who.scope.tenantId, mark, now),
      };
    });
    // The clips the reception's window keeps, so that it speaks without internet (A-10-03).
    const clips = read.answer.voice === null ? null : (await playList(this.db)).list;
    return { ...read.answer, billing, playList: clips };
  }

  async changes(
    who: Who,
    branchId: string,
    since: string,
    requestId: string,
  ): Promise<OfflineChanges> {
    await this.tenants.run(who.scope, (tx) => offlineReach(tx, who, branchId));
    const cursor = parseCursor(since);
    await this.#sweep(who, branchId, requestId);
    await this.tenants.run(who.scope, (tx) => pruneChanges(tx, this.clock.now()));
    // One snapshot: the counter, the changed rows and the state sent for them from the same
    // moment. It reads only: the audit row follows in a transaction of its own.
    const answer = await this.tenants.read(who.scope, async (tx) => {
      const counter = await counterOf(tx);
      const reach = await offlineReach(tx, who, branchId);
      const now = this.clock.now();
      const today = todayIn(await branchZone(tx, branchId), { now: () => now });
      if (
        cursor.date !== today ||
        cursor.branchId !== branchId ||
        cursor.seq < counter.prunedThrough ||
        cursor.seq > counter.value ||
        // A device that holds billing rows for a member who lost `billing.charge` takes a new
        // snapshot (with none): its invoices, credit, drawer and session go with the old one.
        (cursor.billing && !chargesIn(who, branchId)) ||
        // The voice, its phrases or its pack changed: they come with a snapshot only (A-10-03).
        cursor.voice !== voiceMark(await loadVoice(tx, branchId, now))
      ) {
        throw cursorTooOld();
      }
      const read = await changesAfter(tx, branchId, today, cursor.seq, counter.value);
      const next = formatCursor({
        date: today,
        branchId,
        seq: read.last,
        voice: cursor.voice,
        billing: cursor.billing,
      });
      if (read.rows.length === 0) {
        return { cursor: next, now: now.toISOString(), changes: [], more: read.more, device: null };
      }
      const built = await offlineDay(tx, who.scope.tenantId, branchId, reach, now);
      await attachExtras(tx, who, branchId, built.entries);
      const queueRows = read.rows.filter((r) => !isBillingChange(r));
      const changes: OfflineChange[] = [
        ...(await changeSet(tx, queueRows, built, reach)),
        ...(await offlineBillingChanges(
          tx,
          who,
          read.rows.filter(isBillingChange),
          { branchId, patientIds: new Set(built.patients.map((p) => p.id)) },
          this.clock,
        )),
      ];
      const device = await sessionDevice(tx, who.principal.sessionId);
      return { cursor: next, now: now.toISOString(), changes, more: read.more, device };
    });
    const { device, ...sent } = answer;
    // Charts sent to a device are audited as the snapshot is (counts only, never a name).
    const charts = sent.changes.filter((c) => c.entity === 'patient' && c.op === 'upsert').length;
    if (charts > 0) {
      await this.tenants.run(who.scope, (tx) =>
        tx.insert(auditEvent).values({
          tenantId: who.scope.tenantId,
          actorId: who.scope.userId,
          targetId: branchId,
          event: 'queue.offline_changes',
          requestId,
          data: { patients: charts, deviceId: device?.id ?? null },
        }),
      );
    }
    return sent;
  }

  async #sweep(who: Who, branchId: string, requestId: string): Promise<void> {
    try {
      await this.moves.sweep(who, branchId, requestId);
    } catch (err) {
      if (err instanceof NotFoundException) return;
      throw err;
    }
  }
}

/** The entities the rows touch, each once by its first change, as a fresh snapshot shows them. */
async function changeSet(
  tx: Tx,
  rows: readonly ChangeRow[],
  built: OfflineDay,
  reach: Reach,
): Promise<OfflineChange[]> {
  const appointments = new Map(built.appointments.map((a) => [a.id, a]));
  const patients = new Map(built.patients.map((p) => [p.id, p]));
  const byPatient = new Map<string, string[]>();
  for (const a of built.appointments) {
    byPatient.set(a.patientId, [...(byPatient.get(a.patientId) ?? []), a.memberId]);
  }
  // Rows of the touched appointments and occurrences, any day: the doctor and chart they held.
  const touched = (entity: ChangeRow['entity']) => [
    ...new Set(rows.filter((r) => r.entity === entity).map((r) => r.entityId)),
  ];
  const stored = new Map(
    (touched('appointment').length
      ? await tx
          .select({
            id: appointment.id,
            memberId: appointment.memberId,
            patientId: appointment.patientId,
          })
          .from(appointment)
          .where(inArray(appointment.id, touched('appointment')))
      : []
    ).map((r) => [r.id, r]),
  );
  const occurrences = await occurrencesById(tx, touched('queue'));
  // A chart archived or merged away leaves the device (a fresh snapshot no longer holds it).
  const gone = await inactiveCharts(
    tx,
    touched('patient').filter((id) => !patients.has(id)),
  );

  const order: string[] = [];
  const seen = new Set<string>();
  const add = (kind: 'doctor' | 'appointment' | 'patient', id: string) => {
    const key = `${kind}:${id}`;
    if (seen.has(key)) return;
    seen.add(key);
    order.push(key);
  };
  const doctorsOfPatient = (patientId: string) => {
    for (const memberId of byPatient.get(patientId) ?? []) add('doctor', memberId);
  };
  const removable = new Set<string>();
  for (const row of rows) {
    if (row.entity === 'appointment') {
      const was = stored.get(row.entityId);
      add('appointment', row.entityId);
      if (was) {
        add('doctor', was.memberId);
        add('patient', was.patientId);
        removable.add(was.patientId);
        doctorsOfPatient(was.patientId);
      }
    } else if (row.entity === 'queue') {
      const o = occurrences.get(row.entityId);
      if (o) add('doctor', o.memberId);
    } else if (row.entity === 'doctor_day') {
      add('doctor', row.entityId);
    } else if (patients.has(row.entityId)) {
      add('patient', row.entityId);
      doctorsOfPatient(row.entityId);
    } else if (gone.has(row.entityId)) {
      add('patient', row.entityId);
      removable.add(row.entityId);
    }
  }

  // Deletes name only what the member could have held: their own card when they reach their own
  // queue, charts they may see (a hidden chart's id is never sent, not even as a delete).
  const seeable = reach.visible ? await reach.visible([...removable]) : removable;
  const out: OfflineChange[] = [];
  for (const key of order) {
    const [kind = '', id = ''] = key.split(':');
    if (kind === 'doctor' && reach.reach === 'own' && id !== reach.me) continue;
    if (kind === 'doctor') {
      const cards = built.cards.filter((c) => c.doctor.memberId === id);
      const counters = built.counters.filter((c) => c.memberId === id);
      out.push(
        cards.length + counters.length > 0
          ? { entity: 'doctor', id, op: 'upsert', data: { cards, counters } }
          : { entity: 'doctor', id, op: 'delete', data: null },
      );
    } else if (kind === 'appointment') {
      const data = appointments.get(id);
      out.push(
        data
          ? { entity: 'appointment', id, op: 'upsert', data }
          : { entity: 'appointment', id, op: 'delete', data: null },
      );
    } else {
      const data = patients.get(id);
      if (data) out.push({ entity: 'patient', id, op: 'upsert', data });
      else if (seeable.has(id)) out.push({ entity: 'patient', id, op: 'delete', data: null });
    }
  }
  return out;
}
