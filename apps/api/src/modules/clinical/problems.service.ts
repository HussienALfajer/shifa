// The picker before typing, the doctor's favourites and the chart's problem list (spec A-07 criteria
// 12, 13, 28, 37, 40; slice A-07-04; the screen contract's «منتقي التشخيص» rows), for
// `clinical.notes.write`. The patient's problems are a chart read, audited as one. Favourites are
// the member's own in this clinic. A problem is resolved by any doctor who sees the chart.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  DIAGNOSIS_RULES,
  type DiagnosisStart,
  type FavouriteDiagnosis,
  type Problem,
  type ResolveProblemRequest,
} from '@shifa/contracts';
import { auditEvent, chartProblem, doctorDiagnosisFavourite, type Tx } from '@shifa/db';
import { and, eq, sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { clinicRoles, namesByUser } from '../appointments/index.ts';
import { reviewOf } from '../clinical-lists/index.ts';
import { type ClinicalChart, clinicalChart, holdChart } from '../patients/index.ts';
import {
  appointmentBranch,
  DEFAULT_TIME_ZONE,
  memberOfUser,
  todayIn,
} from '../scheduling/index.ts';
import {
  activeProblems,
  type FavouriteRow,
  favouritesOf,
  findProblem,
  type ProblemRow,
  problemViews,
  recentOf,
} from './diagnoses-store.ts';
import {
  DIAGNOSIS_LISTS,
  type DiagnosisLists,
  givenWith,
  liveList,
  type NamedRow,
  offeredOf,
  sameDiagnosis,
} from './diagnosis-list.ts';
import type { ClinicalWho } from './visit-access.ts';
import { findVisit } from './visit-store.ts';
import { writeView } from './visit-view.ts';

const DAY = 86_400_000;

@Injectable()
export class ProblemsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(DIAGNOSIS_LISTS) private readonly lists: DiagnosisLists,
  ) {}

  start(who: ClinicalWho, patientId: string, requestId: string): Promise<DiagnosisStart> {
    return this.tenants.run(who.scope, async (tx) => {
      // A chart merged away holds no problems: a screen opened before the merge must not read as
      // "none", so it answers with the kept chart's.
      let chart = await this.#chart(tx, who, patientId);
      while (chart.mergedInto) chart = await this.#chart(tx, who, chart.mergedInto.id);
      const live = await liveList(tx, this.lists);
      const review = live ? await reviewOf(tx, 'diagnoses', live.version) : null;
      const me = await memberOfUser(tx, who.scope.userId);
      const since = new Date(this.clock.now().getTime() - DIAGNOSIS_RULES.recentDays * DAY);
      const problems = await activeProblems(tx, chart.id);
      const favourites = me === null ? [] : await favouritesOf(tx, me);
      const recent = await recentOf(tx, who.scope.userId, since);
      const { branchId } = who.scope;
      await writeView(tx, who, {
        event: 'clinical.chart_viewed',
        targetId: chart.id,
        requestId,
        data: {
          part: 'problems',
          roles: [...new Set(clinicRoles(who.principal))].sort(),
          ...(branchId ? { branchId } : {}),
        },
      });
      return {
        list: {
          state: live ? 'live' : 'hidden',
          version: live?.version ?? null,
          reviewedByName: review?.reviewerName ?? null,
          reviewedOn: review?.reviewedOn ?? null,
        },
        problems: await problemViews(tx, this.lists, problems),
        favourites: favourites.map((f) => ({ ...offeredOf(this.lists, live, f), id: f.id })),
        recent: recent.map((r) => offeredOf(this.lists, live, r)),
      };
    });
  }

  /** «مفضلتي» gains a list diagnosis; one kept already stays as it is. */
  favourite(scope: RequestScope, code: string): Promise<void> {
    return this.tenants.run(scope, async (tx) => {
      const list = await givenWith(tx, this.lists, code);
      if (!list) throw new NotFoundException();
      await this.#keep(tx, scope, { kind: 'list', code, listVersion: list.version, text: null });
    });
  }

  favouriteText(scope: RequestScope, text: string): Promise<FavouriteDiagnosis> {
    return this.tenants.run(scope, async (tx) => {
      const row = await this.#keep(tx, scope, {
        kind: 'free_text',
        code: null,
        listVersion: null,
        text,
      });
      return { ...offeredOf(this.lists, null, row), id: row.id };
    });
  }

  unfavourite(scope: RequestScope, key: string): Promise<void> {
    return this.tenants.run(scope, async (tx) => {
      const me = await memberOfUser(tx, scope.userId);
      if (me === null) throw new ApiError(403, 'forbidden');
      const { id, code, memberId } = doctorDiagnosisFavourite;
      await tx
        .delete(doctorDiagnosisFavourite)
        .where(and(eq(memberId, me), key.length > 5 ? eq(id, key) : eq(code, key)));
    });
  }

  /** «حُلّت» (criterion 13): on a date from the day it was recorded to today in that branch. */
  resolve(
    who: ClinicalWho,
    id: string,
    { expectVersion, on, note }: ResolveProblemRequest,
    requestId: string,
  ): Promise<Problem> {
    const { tenantId, userId } = who.scope;
    return this.tenants.run(who.scope, async (tx) => {
      const { row, chart } = await this.#problem(tx, who, id);
      if (row.version !== expectVersion || row.resolvedOn !== null) {
        const by = row.resolvedBy ?? row.createdBy;
        const names = await namesByUser(tx, [by]);
        throw ApiError.stale({
          updatedAt: (row.resolvedAt ?? row.createdAt).toISOString(),
          updatedByName: names.get(by) ?? null,
        });
      }
      const visit = await findVisit(tx, row.fromVisitId);
      const branch = visit && (await appointmentBranch(tx, visit.branchId));
      const today = todayIn(branch?.timeZone ?? DEFAULT_TIME_ZONE, this.clock);
      const reason = on > today ? 'future_date' : on < row.since ? 'before_since' : null;
      if (reason) throw new RequestValidationError([{ path: 'body.on', code: 'custom', reason }]);
      const [resolved] = await tx
        .update(chartProblem)
        .set({
          resolvedOn: on,
          resolvedBy: userId,
          resolvedAt: this.clock.now(),
          resolvedNote: note ?? null,
          version: row.version + 1,
        })
        .where(eq(chartProblem.id, id))
        .returning();
      await tx.insert(auditEvent).values({
        tenantId,
        actorId: userId,
        targetId: id,
        event: 'clinical.problem_resolved',
        requestId,
        data: { patientId: chart.id, version: row.version + 1 },
      });
      const [view] = await problemViews(tx, this.lists, resolved ? [resolved] : []);
      if (!view) throw new Error('problem not resolved');
      return view;
    });
  }

  /**
   * The chart the member may see through any role they hold, or 404. Problems are clinical content:
   * a doctor whose `clinical.notes.view` was switched off gets 403, as on a visit.
   */
  async #chart(tx: Tx, who: ClinicalWho, patientId: string): Promise<ClinicalChart> {
    if (!who.permissions.holds(who.principal, 'clinical.notes.view')) {
      throw new ApiError(403, 'forbidden');
    }
    const roles = [...new Set(clinicRoles(who.principal))].sort();
    const chart = await clinicalChart(tx, who.scope, roles, patientId);
    if (!chart) throw new NotFoundException();
    return chart;
  }

  /** The problem locked after its chart, as a merge locks (visit-store.ts, lockVisit). */
  async #problem(
    tx: Tx,
    who: ClinicalWho,
    id: string,
  ): Promise<{ row: ProblemRow; chart: ClinicalChart }> {
    const found = await findProblem(tx, id);
    if (!found) throw new NotFoundException();
    await holdChart(tx, found.patientId);
    const [row] = await tx.select().from(chartProblem).where(eq(chartProblem.id, id)).for('update');
    if (!row) throw new NotFoundException();
    return { row, chart: await this.#chart(tx, who, row.patientId) };
  }

  /** Keeps a favourite once; the member's own are counted and added one at a time. */
  async #keep(tx: Tx, scope: RequestScope, named: NamedRow): Promise<FavouriteRow> {
    const me = await memberOfUser(tx, scope.userId);
    if (me === null) throw new ApiError(403, 'forbidden');
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('doctor_diagnosis_favourite'), hashtext(${me}))`,
    );
    const held = await favouritesOf(tx, me);
    const view = offeredOf(this.lists, null, named);
    const kept = held.find(
      (f) => f.kind === named.kind && sameDiagnosis(offeredOf(this.lists, null, f), view),
    );
    if (kept) return kept;
    if (held.length >= DIAGNOSIS_RULES.favouritesMax) throw new ApiError(409, 'favourite_limit');
    const [row] = await tx
      .insert(doctorDiagnosisFavourite)
      .values({ tenantId: scope.tenantId, memberId: me, ...named, createdAt: this.clock.now() })
      .returning();
    if (!row) throw new Error('favourite not written');
    return row;
  }
}
