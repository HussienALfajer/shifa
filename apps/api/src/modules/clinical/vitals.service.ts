// Recording vitals (spec A-07 criteria 2, 8–10, 28, 43–45, 56; slice A-07-03; the screen contract's
// «العلامات الحيوية» rows), by a member with `clinical.intake.write` in the visit's branch who may
// see its chart: any visit of the branch while it is a draft, not only the doctor's own. The first
// set of an appointment without a visit opens it. BMI and the marks are the server's, by the age
// band on the day measured and the ranges in force now; a correction marks again and keeps the
// values it replaced. A set sent again with its `commandId` answers the set as it is.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  BMI_FORMULA_VERSION,
  RANGED_VITALS,
  VITAL_RULES,
  VITALS,
  type VitalBand,
} from '@shifa/clinical-templates';
import {
  type CorrectVitalsRequest,
  type clinicalVitalsContext,
  type RecordVitalsRequest,
  type RequestQuery,
  VITALS_RULES,
  type VitalsContext,
  type VitalsSaved,
} from '@shifa/contracts';
import type { AuditEventName, Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  type AppointmentRow,
  clinicRoles,
  findAppointment,
  lockAppointment,
  namesByUser,
  TODAY_CHANGES_PORT,
  type TodayChangesPort,
} from '../appointments/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { type ClinicalChart, clinicalChart, holdChart, leadsToChart } from '../patients/index.ts';
import { visitSignal } from '../realtime/index.ts';
import { appointmentBranch, DEFAULT_TIME_ZONE, wallClockOf } from '../scheduling/index.ts';
import { ageBandOf, clinicalAge } from './age.ts';
import { type ClinicalWho, mayTakeVitals, rolesIn } from './visit-access.ts';
import { openVisitForAppointment } from './visit-open.ts';
import {
  auditVisit,
  type ClinicalActor,
  findVisit,
  heldCommand,
  keepCommand,
  lockVisit,
  touchVisit,
  type VisitRow,
  visitOfAppointment,
} from './visit-store.ts';
import { visitViewRow, writeView } from './visit-view.ts';
import {
  ensureSetup,
  rangeOf,
  rangesInForce,
  VITAL_RANGE_VERSIONS,
  type VitalRangeVersions,
} from './vital-ranges.ts';
import { checkedValues, invalidVitals } from './vitals-input.ts';
import {
  correctVitals,
  derivedOf,
  findVitals,
  insertVitals,
  setsOfChart,
  type VitalSetRow,
  valuesOf,
  visitsWithVitals,
  vitalsViews,
} from './vitals-store.ts';

type Actor = ClinicalActor & { userId: string };
const MINUTE = 60_000;

/** A visit the member records vitals in, with its chart. */
interface Reached {
  row: VisitRow;
  chart: ClinicalChart;
}

@Injectable()
export class VitalsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(VITAL_RANGE_VERSIONS) private readonly versions: VitalRangeVersions,
    @Inject(TODAY_CHANGES_PORT) private readonly today: TodayChangesPort,
  ) {}

  /** The dialog's ranges, limits and previous values; the previous values are a chart read. */
  context(
    who: ClinicalWho,
    { patientId, visitId }: RequestQuery<typeof clinicalVitalsContext>,
    requestId: string,
  ): Promise<VitalsContext> {
    return this.tenants.run(who.scope, async (tx) => {
      const { branchId, roles, chart } = await this.#chartFor(tx, who, patientId, visitId);
      const band = await this.#bandOn(tx, chart, branchId, this.clock.now());
      const ranges = await rangesInForce(tx, who.scope.tenantId, this.versions);
      const previous = await setsOfChart(tx, chart.id, VITALS_RULES.previousMax);
      await writeView(tx, who, {
        event: 'clinical.chart_viewed',
        targetId: chart.id,
        requestId,
        data: { part: 'vitals', roles, ...(branchId ? { branchId } : {}) },
      });
      return {
        ageBand: band,
        ranges: RANGED_VITALS.map((vital) => {
          const { range, source } = rangeOf(ranges, vital, band);
          return { vital, low: range?.low ?? null, high: range?.high ?? null, source };
        }),
        limits: VITALS.map((vital) => ({ vital, ...VITAL_RULES[vital] })),
        previous: previous.map((row) => ({
          takenAt: row.takenAt.toISOString(),
          values: valuesOf(row),
        })),
        bmiFormulaVersion: BMI_FORMULA_VERSION,
      };
    });
  }

  async record(
    who: ClinicalWho,
    body: RecordVitalsRequest,
    requestId: string,
  ): Promise<VitalsSaved> {
    const { tenantId, userId } = who.scope;
    const { commandId, deviceTime, ...sent } = body;
    const hash = this.hashes.of(sent);
    let onCard: AppointmentRow | undefined;
    const answer = await this.tenants.run(who.scope, async (tx) => {
      onCard = undefined;
      const command = await heldCommand(tx, tenantId, commandId);
      if (command) return this.#again(tx, who, command, 'vitals_record', { hash, requestId });
      const values = checkedValues(body.values);
      const actor: Actor = { tenantId, userId, requestId, at: this.clock.now() };
      const { row, chart } = await this.#visitFor(tx, who, actor, body);
      if (row.appointmentId !== null && !(await visitsWithVitals(tx, [row.id])).has(row.id))
        onCard = await findAppointment(tx, row.appointmentId);
      const takenAt = await this.#takenAt(tx, row, body.takenAt);
      await ensureSetup(tx, tenantId, this.versions);
      const set = await insertVitals(tx, actor, {
        visitId: row.id,
        takenAt,
        values,
        derived: await this.#derived(tx, row, chart, takenAt, values),
        syncedLate:
          actor.at.getTime() - Date.parse(deviceTime) > VITALS_RULES.syncedLateMinutes * MINUTE,
      });
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'vitals_record',
        targetId: set.id,
        result: { body: hash },
        userId,
        deviceTime: new Date(deviceTime),
      });
      return this.#changed(tx, actor, row, set, 'clinical.vitals_recorded');
    });
    // The first set changes the queue card («قيست العلامات»): its occurrence moves, after commit.
    if (onCard) await this.today.changed(who.scope, [onCard]);
    return answer;
  }

  correct(
    who: ClinicalWho,
    id: string,
    body: CorrectVitalsRequest,
    requestId: string,
  ): Promise<VitalsSaved> {
    const { tenantId, userId } = who.scope;
    const { commandId, ...sent } = body;
    const hash = this.hashes.of([id, sent]);
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      if (command) return this.#again(tx, who, command, 'vitals_correct', { hash, requestId });
      const found = await findVitals(tx, id);
      if (!found) throw new NotFoundException();
      const { row, chart } = await this.#reach(tx, who, await lockVisit(tx, found.visitId));
      if (row.state !== 'draft') throw new ApiError(409, 'visit_signed');
      const current = await findVitals(tx, id);
      if (!current) throw new Error('vitals gone while correcting them');
      if (current.version !== body.expectVersion) {
        const names = await namesByUser(tx, [current.updatedBy]);
        throw ApiError.stale({
          updatedAt: current.updatedAt.toISOString(),
          updatedByName: names.get(current.updatedBy) ?? null,
        });
      }
      const values = checkedValues(body.values);
      const takenAt = await this.#takenAt(tx, row, body.takenAt);
      const actor: Actor = { tenantId, userId, requestId, at: this.clock.now() };
      const set = await correctVitals(tx, actor, current, {
        takenAt,
        values,
        derived: await this.#derived(tx, row, chart, takenAt, values),
      });
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'vitals_correct',
        targetId: id,
        result: { body: hash },
        userId,
      });
      return this.#changed(tx, actor, row, set, 'clinical.vitals_corrected');
    });
  }

  /** A command already made: the set it wrote as it is now, 409 when the id was another write's. */
  async #again(
    tx: Tx,
    who: ClinicalWho,
    command: NonNullable<Awaited<ReturnType<typeof heldCommand>>>,
    kind: 'vitals_record' | 'vitals_correct',
    { hash, requestId }: { hash: string; requestId: string },
  ): Promise<VitalsSaved> {
    const same =
      command.kind === kind && command.userId === who.scope.userId && command.result.body === hash;
    const set = same ? await findVitals(tx, command.targetId) : undefined;
    if (!set) throw new ApiError(409, 'command_id_taken');
    const { row } = await this.#reach(tx, who, await findVisit(tx, set.visitId));
    // The set as it is now may hold what another member corrected: a read (criterion 28).
    await writeView(tx, who, visitViewRow(who, row, requestId));
    return saved(tx, set);
  }

  /** `row` for a member who records vitals in its branch and may see its chart, or 404. */
  async #reach(tx: Tx, who: ClinicalWho, row: VisitRow | undefined): Promise<Reached> {
    if (!row || !mayTakeVitals(who, row.branchId)) throw new NotFoundException();
    const roles = rolesIn(who.principal, row.branchId);
    const chart = await clinicalChart(tx, who.scope, roles, row.patientId);
    if (!chart) throw new NotFoundException();
    return { row, chart };
  }

  /** The draft to write in, locked: the one named, or the appointment's, opened if it has none. */
  async #visitFor(
    tx: Tx,
    who: ClinicalWho,
    actor: Actor,
    { patientId, visitId, appointmentId }: RecordVitalsRequest,
  ): Promise<Reached> {
    const row = appointmentId
      ? await this.#ofAppointment(tx, who, actor, appointmentId)
      : await lockVisit(tx, visitId ?? '');
    const reached = await this.#reach(tx, who, row);
    // Vitals kept offline name the chart they were taken on, merged since.
    if (!(await leadsToChart(tx, patientId, reached.chart.id))) throw new NotFoundException();
    if (reached.row.state !== 'draft') throw new ApiError(409, 'visit_signed');
    return reached;
  }

  async #ofAppointment(
    tx: Tx,
    who: ClinicalWho,
    actor: Actor,
    appointmentId: string,
  ): Promise<VisitRow | undefined> {
    const found = await findAppointment(tx, appointmentId);
    if (!found) return undefined;
    // Its chart before it, then the visit, as a merge locks (visit-store.ts, lockVisit); never the
    // chart the request names, which may be another.
    await holdChart(tx, found.patientId);
    const appointment = await lockAppointment(tx, appointmentId);
    if (!appointment || !mayTakeVitals(who, appointment.branchId)) return undefined;
    const existing = await visitOfAppointment(tx, appointmentId);
    if (existing) return lockVisit(tx, existing.id);
    // Seen before opening: opening joins the doctor to the chart.
    const roles = rolesIn(who.principal, appointment.branchId);
    if (!(await clinicalChart(tx, who.scope, roles, appointment.patientId))) return undefined;
    if (!(await this.#isHere(tx, appointment))) {
      throw invalidVitals('body.appointmentId', 'appointment_not_arrived');
    }
    return openVisitForAppointment(tx, actor, appointment);
  }

  /** Today's appointment whose patient has arrived (criterion 2). */
  async #isHere(tx: Tx, { status, startsAt, branchId }: AppointmentRow): Promise<boolean> {
    if (status !== 'waiting' && status !== 'in_room' && status !== 'done') return false;
    const zone = await zoneOf(tx, branchId);
    return wallClockOf(startsAt, zone).date === wallClockOf(this.clock.now(), zone).date;
  }

  /** When measured: not ahead of now, nor before the visit's day. */
  async #takenAt(tx: Tx, { branchId, createdAt }: VisitRow, text: string): Promise<Date> {
    const takenAt = new Date(text);
    const zone = await zoneOf(tx, branchId);
    const ahead = takenAt.getTime() - this.clock.now().getTime();
    if (
      ahead > VITALS_RULES.clockAheadMinutes * MINUTE ||
      wallClockOf(takenAt, zone).date < wallClockOf(createdAt, zone).date
    ) {
      throw invalidVitals('body.takenAt', 'taken_at');
    }
    return takenAt;
  }

  async #derived(
    tx: Tx,
    { tenantId, branchId }: VisitRow,
    chart: ClinicalChart,
    takenAt: Date,
    values: ReturnType<typeof checkedValues>,
  ) {
    const ranges = await rangesInForce(tx, tenantId, this.versions, { hold: true });
    return derivedOf(values, await this.#bandOn(tx, chart, branchId, takenAt), ranges);
  }

  async #bandOn(
    tx: Tx,
    chart: ClinicalChart,
    branchId: string | null,
    at: Date,
  ): Promise<VitalBand> {
    const zone = branchId ? await zoneOf(tx, branchId) : DEFAULT_TIME_ZONE;
    const day = wallClockOf(at, zone).date;
    return ageBandOf(clinicalAge(chart.birthDate, day, chart.birthDateEstimated));
  }

  /** The chart asked for: through the visit, or in any branch where the member takes vitals. */
  async #chartFor(tx: Tx, who: ClinicalWho, patientId: string, visitId: string | undefined) {
    if (visitId !== undefined) {
      const { row, chart } = await this.#reach(tx, who, await findVisit(tx, visitId));
      if (!(await leadsToChart(tx, patientId, chart.id))) throw new NotFoundException();
      return { chart, branchId: row.branchId, roles: rolesIn(who.principal, row.branchId) };
    }
    // Every role of the member decides which charts they see, not only those that take vitals.
    const roles = [...new Set(clinicRoles(who.principal))].sort();
    const chart = await clinicalChart(tx, who.scope, roles, patientId);
    if (!chart) throw new NotFoundException();
    return { chart, branchId: who.scope.branchId, roles };
  }

  /** The visit's next version, its audit row (the set and which vitals, no value), its signal. */
  async #changed(
    tx: Tx,
    actor: Actor,
    { id, patientId }: VisitRow,
    set: VitalSetRow,
    event: AuditEventName,
  ): Promise<VitalsSaved> {
    const row = await touchVisit(tx, actor, id);
    await auditVisit(tx, actor, event, id, {
      patientId,
      vitalSetId: set.id,
      version: set.version,
      vitals: VITALS.filter((vital) => set[vital] !== null),
    });
    await visitSignal(tx, actor.tenantId, id, row.version);
    return saved(tx, set);
  }
}

async function saved(tx: Tx, row: VitalSetRow): Promise<VitalsSaved> {
  const [set] = await vitalsViews(tx, [row]);
  if (!set) throw new Error('vitals not shown');
  return { visitId: row.visitId, set };
}

async function zoneOf(tx: Tx, branchId: string): Promise<string> {
  const branch = await appointmentBranch(tx, branchId);
  if (!branch) throw new Error('a visit without its branch');
  return branch.timeZone;
}
