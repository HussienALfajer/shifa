// Dental plans at reception (spec B-02a criteria 20, 22, 25; slice B-02-04): the patient's offered plans
// without the chart, and what patients answered from the app until a member followed it up. Who a
// member may not see is not in the list; a support session reads it without names and phones.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AnswerHandled,
  APP_ANSWERS_MAX,
  type AppAnswerRow,
  type AppAnswers,
  type DeskPlans,
  patientDisplayName,
} from '@shifa/contracts';
import { auditEvent, branch, dentalAnswer, dentalAppAnswer, type Tx } from '@shifa/db';
import { and, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import type { PermissionKey } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { clinicRoles } from '../appointments/index.ts';
import { userNames } from '../billing/index.ts';
import { auditedRead, auditedReads, type ClinicalWho, plansViewRow } from '../clinical/index.ts';
import {
  appCharts,
  type ClinicalChart,
  chartVisibility,
  clinicalChart,
} from '../patients/index.ts';
import { DEFAULT_TIME_ZONE, dayBounds, todayIn } from '../scheduling/index.ts';
import { acceptsIn, planMember } from './plan-access.ts';
import { conflict } from './plan-checks.ts';
import { ChartPlans, type PlanNow } from './plan-state.ts';
import { deskPlans } from './plan-views.ts';
import { PlanWrites } from './plan-writes.ts';
import { findPlan, type KeptPlan, plansByIds } from './plans-store.ts';
import { type WaitingAnswer, waitingAnswers } from './waiting-answers.ts';

const OVER: readonly PlanNow['state'][] = ['completed', 'stopped', 'declined', 'expired'];

const visibleTo = async (tx: Tx, { scope, principal }: ClinicalWho) =>
  (await chartVisibility(tx, scope, clinicRoles(principal))).visible;

/**
 * The charts whose row of this list the member has not written today: the page asks again by itself, and
 * a row for each time would bury what the read log is for. A support session's grant has its own.
 */
async function unwritten(
  tx: Tx,
  { scope, principal }: ClinicalWho,
  chartIds: readonly string[],
  clock: Clock,
): Promise<string[]> {
  if (chartIds.length === 0) return [];
  const { start } = dayBounds(todayIn(DEFAULT_TIME_ZONE, clock), DEFAULT_TIME_ZONE);
  const written = await tx
    .selectDistinct({ id: auditEvent.targetId })
    .from(auditEvent)
    .where(
      and(
        inArray(auditEvent.targetId, [...chartIds]),
        gte(auditEvent.at, start),
        eq(auditEvent.event, 'dental.chart_viewed'),
        eq(auditEvent.actorId, scope.userId),
        sql`${auditEvent.data}->>'part' = 'plan_answers'`,
        sql`coalesce(${auditEvent.data}->>'grantId', '') = ${principal.support?.grantId ?? ''}`,
      ),
    );
  const has = new Set(written.map((w) => w.id));
  return chartIds.filter((id) => !has.has(id));
}

@Injectable()
export class PlanDeskService {
  constructor(@Inject(PlanWrites) private readonly writes: PlanWrites) {}

  /** Offered plans of the branches where the member sees them; a draft is the dentist's alone. */
  patient(who: ClinicalWho, patientId: string, requestId: string): Promise<DeskPlans> {
    const { tenants, clock } = this.writes;
    return auditedRead(tenants, who, async (tx) => {
      const chart = await deskChart(tx, who, patientId);
      const all = await ChartPlans.read(tx, clock, chart);
      const theirs = all.plans.filter(
        ({ kept }) => kept.offer !== null && holds(who, 'dental.plans.view', kept.row.branchId),
      );
      const isOver = ({ state }: PlanNow) => OVER.includes(state);
      const ordered = [...theirs.filter((p) => !isOver(p)), ...theirs.filter(isOver)];
      const member = await planMember(tx, who, clock.now());
      return {
        answer: { plans: await deskPlans(tx, member, ordered) },
        row: plansViewRow(who, chart.id, requestId, undefined, 'desk_plans'),
      };
    });
  }

  answers(who: ClinicalWho, asked: string | undefined, requestId: string): Promise<AppAnswers> {
    const { tenants, clock } = this.writes;
    return auditedReads(tenants, who, async (tx) => {
      const all = await tx.select({ id: branch.id }).from(branch);
      const held = all.flatMap(({ id }) => (holds(who, 'dental.plans.accept', id) ? [id] : []));
      if (asked !== undefined && !held.includes(asked)) throw new ApiError(403, 'branch_not_held');
      const branches = asked === undefined ? held : [asked];
      const waiting = await waitingAnswers(tx, branches, await visibleTo(tx, who));
      const shown = waiting.slice(0, APP_ANSWERS_MAX);
      const plans = await plansByIds(
        tx,
        shown.map((a) => a.planId),
      );
      const charts = await appCharts(
        tx,
        shown.map((a) => a.patientId),
      );
      const named = who.principal.support === undefined;
      const rows = shown.map((a): AppAnswerRow => {
        const [plan, chart] = [plans.get(a.planId), charts.get(a.patientId)];
        if (!plan || !chart) throw new Error('an answer without its plan or chart');
        const { id, fileNumber, sex, contactPhone } = chart;
        return {
          ...{ id: a.id, planId: a.planId, branchId: a.branchId, at: a.at.toISOString() },
          patient: { id, name: named ? patientDisplayName(chart) : null, fileNumber, sex },
          phone: named ? contactPhone : null,
          guardian: named ? a.guardian : null,
          ...saidOf(a, plan),
          takesBack: a.takesBack,
        };
      });
      const news = await unwritten(tx, who, [...charts.keys()], clock);
      return {
        answer: { rows, count: waiting.length },
        rows: news.map((id) => plansViewRow(who, id, requestId, undefined, 'plan_answers')),
      };
    });
  }

  /** «تمت متابعته»: this answer and those of its plan before it; a later one stays. */
  handled(who: ClinicalWho, id: string, commandId: string): Promise<AnswerHandled> {
    const { tenants, clock } = this.writes;
    return tenants.run(who.scope, async (tx) => {
      const { tenantId, userId } = who.scope;
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext(${tenantId}), hashtext(${commandId}))`,
      );
      const row = await this.#answer(tx, who, id);
      const [used] = await tx
        .select({ planId: dentalAppAnswer.planId, by: dentalAppAnswer.handledBy })
        .from(dentalAppAnswer)
        .where(eq(dentalAppAnswer.handledCommandId, commandId))
        .limit(1);
      if (used && (used.planId !== row.planId || used.by !== userId)) {
        throw new ApiError(409, 'command_id_taken');
      }
      if (row.handledAt !== null) {
        const answerHandled = await handledBy(tx, row);
        if (row.handledCommandId === commandId) return answerHandled;
        throw conflict('already_handled', { answerHandled });
      }
      const at = clock.now();
      const upTo = tx
        .select({ id: dentalAnswer.id })
        .from(dentalAnswer)
        .where(
          and(
            eq(dentalAnswer.planId, row.planId),
            sql`${dentalAnswer.answersVersion} <= ${row.answersVersion}`,
          ),
        );
      const done = { handledAt: at, handledBy: userId, handledCommandId: commandId };
      await tx
        .update(dentalAppAnswer)
        .set(done)
        .where(
          and(
            eq(dentalAppAnswer.planId, row.planId),
            isNull(dentalAppAnswer.handledAt),
            inArray(dentalAppAnswer.answerId, upTo),
          ),
        );
      return handledBy(tx, done);
    });
  }

  /** Its answers held: whoever is second reads who was first. 404 for what the member does not see. */
  async #answer(tx: Tx, who: ClinicalWho, id: string) {
    const [found] = await tx
      .select({ planId: dentalAppAnswer.planId, answersVersion: dentalAnswer.answersVersion })
      .from(dentalAppAnswer)
      .innerJoin(dentalAnswer, eq(dentalAnswer.id, dentalAppAnswer.answerId))
      .where(eq(dentalAppAnswer.answerId, id));
    const plan = found && (await findPlan(tx, found.planId));
    if (!plan || !acceptsIn(who, plan.branchId)) throw new NotFoundException();
    const seen = await (await visibleTo(tx, who))([plan.patientId]);
    if (!seen.has(plan.patientId)) throw new NotFoundException();
    const rows = await tx
      .select()
      .from(dentalAppAnswer)
      .where(eq(dentalAppAnswer.planId, plan.id))
      .orderBy(dentalAppAnswer.answerId)
      .for('update');
    const row = rows.find((r) => r.answerId === id);
    if (!row) throw new NotFoundException();
    return { ...row, answersVersion: found.answersVersion };
  }
}

const holds = ({ permissions, principal }: ClinicalWho, key: PermissionKey, branchId: string) =>
  permissions.holdsIn(principal, key, branchId);

/** The chart the member may see, following merges to the kept one: no right to its notes is asked. */
async function deskChart(tx: Tx, who: ClinicalWho, id: string): Promise<ClinicalChart> {
  const read = (of: string) => clinicalChart(tx, who.scope, clinicRoles(who.principal), of);
  let chart = await read(id);
  while (chart?.mergedInto) chart = await read(chart.mergedInto.id);
  if (!chart) throw new NotFoundException();
  return chart;
}

async function handledBy(
  tx: Tx,
  { handledAt, handledBy: by }: { handledAt: Date | null; handledBy: string | null },
): Promise<AnswerHandled> {
  if (handledAt === null || by === null) throw new Error('an answer followed up by nobody');
  return { at: handledAt.toISOString(), byName: (await userNames(tx, [by])).get(by) ?? null };
}

interface Said {
  item: KeptPlan['items'][number];
  word: 'yes' | 'no' | 'open';
}
/**
 * What was said, by the names the plan gives the treatments, and how the whole plan stands. The ways for
 * one place are one treatment: once one is taken the others were not refused, and a place whose every way
 * was refused is named once, by the way that is taken back or the first of them.
 */
function saidOf(
  { said, takenBackId }: WaitingAnswer,
  { items }: KeptPlan,
): Pick<AppAnswerRow, 'yes' | 'no' | 'open' | 'asked' | 'whole'> {
  const placesOf = (of: KeptPlan['items']) => [
    ...Map.groupBy(of, (i) => i.terms.choiceId ?? i.id).values(),
  ];
  const words = placesOf(items).flatMap((ways): Said[] => {
    const left = ways.filter((i) => said.has(i.id) && said.get(i.id) !== 'yes');
    const one = left.find((i) => i.id === takenBackId) ?? left[0];
    const taken = ways.filter((i) => said.get(i.id) === 'yes');
    // Every way refused, and one said yes to at the clinic since: what the patient said stays.
    const isTaken = left.length < ways.length && ways.some((i) => i.answer === 'yes');
    const isOpen = left.some((i) => said.get(i.id) === 'open');
    const kept: Said[] = one === undefined ? [] : [{ item: one, word: isOpen ? 'open' : 'no' }];
    if (taken.length === 0 && !isTaken) return kept;
    // Changed for another way, and its appointment stands: it is what was taken back.
    const isBooked = one?.id === takenBackId;
    return [...taken.map((item): Said => ({ item, word: 'yes' })), ...(isBooked ? kept : [])];
  });
  const of = (asked: 'yes' | 'no' | 'open') =>
    words.flatMap(({ item: { id, terms }, word }) =>
      word === asked ? [{ id, name: terms.name, teeth: [...terms.teeth] }] : [],
    );
  // Accepted when one of its ways is.
  const places = placesOf(items.filter((i) => i.droppedAt === null && i.cancelledAt === null));
  return {
    ...{ yes: of('yes'), no: of('no'), open: of('open'), asked: places.length },
    whole: places.length > 0 && places.every((p) => p.some((i) => i.answer === 'yes')),
  };
}
