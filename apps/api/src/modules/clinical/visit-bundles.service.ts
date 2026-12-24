// A plan bundle on a visit (spec A-08 criteria 18, 46; slice A-08-05; the screen contract's «تطبيق
// باقة» rows): what it would add, the ticked parts added to one's own draft in one transaction, and
// taken out whole while nothing it added was changed (visit-plan.ts). The follow-up is proposed:
// nothing is booked. The preview shows the chart's allergies against each drug, so it is a read.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  ADVICE_PART,
  type ApplyBundleRequest,
  type BundlePreview,
  FOLLOW_UP_PART,
  PRESCRIPTION_RULES,
  type VisitPlan,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { visitSignal } from '../realtime/index.ts';
import { appointmentBranch, wallClockOf } from '../scheduling/index.ts';
import { diagnosisPart, linePart, sameLine } from './bundle-parts.ts';
import {
  countUse,
  findApplication,
  insertApplication,
  type KeptParts,
  lockBundle,
  partsOf,
  plannedOf,
  standingApplications,
  undoApplication,
  usableBundle,
} from './bundles-store.ts';
import { auditedRead } from './chart-access.ts';
import { copiedMarks } from './copied-sections.ts';
import { diagnosesOf, diagnosisView } from './diagnoses-store.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists, namedOf, sameDiagnosis } from './diagnosis-list.ts';
import { DRUG_LISTS, type DrugLists } from './drug-list.ts';
import { dayAfter } from './follow-ups.ts';
import { activeHistory } from './history-store.ts';
import { says } from './plan-words.ts';
import { linesOf } from './prescription-store.ts';
import { draftHeads, prescriptionView } from './prescription-view.ts';
import type { RxActor } from './prescription-writes.ts';
import { drugBook, saidOf } from './rx-lines.ts';
import { AllergyChecks } from './rx-safety.ts';
import {
  assertOwn,
  type ClinicalWho,
  type ReadableVisit,
  readable,
  readableVisit,
} from './visit-access.ts';
import {
  addAdvice,
  addDiagnoses,
  addLines,
  draftOf,
  PLAN,
  planWith,
  takeAdvice,
  takeDiagnoses,
  takeLines,
} from './visit-plan.ts';
import {
  auditVisit,
  heldCommand,
  keepCommand,
  lockVisit,
  sectionsOf,
  touchVisit,
  type VisitRow,
} from './visit-store.ts';
import { visitViewRow, writeView } from './visit-view.ts';

/** The ticked parts; 400 for one the bundle does not have. */
function ticked(parts: KeptParts, ids: readonly string[]) {
  const wanted = new Set(ids);
  const picked = {
    diagnoses: parts.diagnoses.filter((d) => wanted.delete(d.id)),
    lines: parts.lines.filter((l) => wanted.delete(l.id)),
    advice: wanted.has(ADVICE_PART) ? parts.advice : null,
    followUp: wanted.has(FOLLOW_UP_PART) ? parts.followUp : null,
  };
  if (picked.advice !== null) wanted.delete(ADVICE_PART);
  if (picked.followUp !== null) wanted.delete(FOLLOW_UP_PART);
  if (wanted.size > 0) throw new RequestValidationError([{ path: 'body.parts', code: 'custom' }]);
  return picked;
}

@Injectable()
export class VisitBundlesService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DIAGNOSIS_LISTS) private readonly lists: DiagnosisLists,
    @Inject(DRUG_LISTS) readonly drugs: DrugLists,
    @Inject(AllergyChecks) readonly checks: AllergyChecks,
  ) {}

  preview(
    who: ClinicalWho,
    visitId: string,
    bundleId: string,
    requestId: string,
  ): Promise<BundlePreview> {
    return auditedRead(this.tenants, who, async (tx) => {
      const visit = await readableVisit(tx, who, visitId);
      assertOwn(who, visit);
      if (visit.row.state !== 'draft') throw new ApiError(409, 'visit_signed');
      const bundle = visit.me === null ? undefined : await usableBundle(tx, visit.me, bundleId);
      if (!bundle) throw new NotFoundException();
      const { row, chart } = visit;
      const parts = partsOf(bundle.row);
      const draft = await draftOf(tx, visitId);
      const written = draft ? (await linesOf(tx, [draft.id])).map(saidOf) : [];
      const held = (await diagnosesOf(tx, visitId)).map((d) => namedOf(this.lists, d));
      const check = await this.checks.forChart(tx, await activeHistory(tx, chart.id));
      const book = await drugBook(tx, this.drugs, parts.lines);
      const planned = await this.#planned(tx, row, parts.followUp);
      const answer: BundlePreview = {
        bundleId,
        name: bundle.row.name,
        bundleVersion: bundle.row.version,
        visitVersion: row.version,
        diagnoses: parts.diagnoses.map((d) => {
          const view = diagnosisPart(this.lists, d);
          return { ...view, already: held.some((h) => sameDiagnosis(h, view)) };
        }),
        lines: parts.lines.map((l) => {
          const view = linePart(book, l);
          const safety = { ...check.of(view), acknowledgement: null };
          return { ...view, already: written.some((w) => sameLine(w, l)), safety };
        }),
        advice: parts.advice === null ? null : await this.#advice(tx, row, parts.advice),
        followUp: planned && { planned, replaces: await this.#proposed(tx, visitId) },
        prescription: draft ? ((await draftHeads(tx, [draft])).get(draft.id) ?? null) : null,
        linesLeft: Math.max(0, PRESCRIPTION_RULES.linesMax - written.length),
      };
      return { answer, row: visitViewRow(who, row, requestId) };
    });
  }

  apply(
    who: ClinicalWho,
    visitId: string,
    body: ApplyBundleRequest,
    requestId: string,
  ): Promise<VisitPlan> {
    const { tenantId, userId } = who.scope;
    const { commandId, bundleId, bundleVersion, expectVersion, parts } = body;
    const hash = this.hashes.of([visitId, bundleId, bundleVersion, expectVersion, parts]);
    return this.tenants.run(who.scope, async (tx) => {
      const command = await heldCommand(tx, tenantId, commandId);
      const visit = await this.#held(tx, who, visitId);
      if (command) {
        const same =
          command.kind === 'bundle_apply' &&
          command.userId === userId &&
          command.result.body === hash;
        if (!same) throw new ApiError(409, 'command_id_taken');
        await writeView(tx, who, visitViewRow(who, visit.row, requestId));
        return this.#plan(tx, who, visit, command.targetId);
      }
      const { row, me } = visit;
      if (row.state !== 'draft') throw new ApiError(409, 'visit_signed');
      if (row.version !== expectVersion) {
        const names = await namesByUser(tx, [row.updatedBy]);
        throw ApiError.stale({
          updatedAt: row.updatedAt.toISOString(),
          updatedByName: names.get(row.updatedBy ?? '') ?? null,
        });
      }
      const bundle = me === null ? undefined : await lockBundle(tx, me, bundleId);
      if (!bundle) throw new NotFoundException();
      if (bundle.version !== bundleVersion) throw new ApiError(409, 'bundle_changed');
      const picked = ticked(partsOf(bundle), parts);
      const actor = this.#actor(who, requestId);
      const diagnosisIds = await addDiagnoses(tx, actor, this.lists, row, picked.diagnoses);
      const lines = await addLines(tx, actor, this.hashes, row, picked.lines);
      const planned = await this.#planned(tx, row, picked.followUp);
      const application = await insertApplication(tx, {
        tenantId,
        visitId,
        bundleId,
        bundleName: bundle.name,
        diagnosisIds,
        planAdded: picked.advice === null ? null : await addAdvice(tx, actor, row, picked.advice),
        ...lines,
        followUp: planned?.interval ?? null,
        followUpOn: planned?.date ?? null,
        appliedAt: actor.at,
        appliedBy: userId,
      });
      await countUse(tx, bundleId, actor.at);
      await keepCommand(tx, {
        tenantId,
        id: commandId,
        kind: 'bundle_apply',
        targetId: application.id,
        result: { body: hash },
        userId,
      });
      const now = await this.#touched(tx, actor, row, 'clinical.bundle_applied', {
        applicationId: application.id,
        bundleId,
        diagnoses: diagnosisIds.length,
        lines: lines.lines.length,
        advice: picked.advice !== null,
        followUp: planned !== null,
      });
      return this.#plan(tx, who, { ...visit, row: now }, application.id);
    });
  }

  undo(
    who: ClinicalWho,
    visitId: string,
    applicationId: string,
    requestId: string,
  ): Promise<VisitPlan> {
    return this.tenants.run(who.scope, async (tx) => {
      const visit = await this.#held(tx, who, visitId);
      const { row } = visit;
      const applied = await findApplication(tx, applicationId);
      if (applied?.visitId !== visitId) throw new NotFoundException();
      if (applied.undoneAt !== null) {
        await writeView(tx, who, visitViewRow(who, row, requestId));
        return this.#plan(tx, who, visit, applicationId);
      }
      if (row.state !== 'draft') throw new ApiError(409, 'visit_signed');
      const actor = this.#actor(who, requestId);
      const { diagnosisIds, planAdded, prescriptionId, lines, bundleId } = applied;
      await takeDiagnoses(tx, actor, row, diagnosisIds);
      if (planAdded !== null) await takeAdvice(tx, actor, row, planAdded);
      if (prescriptionId !== null) {
        await takeLines(tx, actor, this.hashes, prescriptionId, lines);
      }
      await undoApplication(tx, applicationId, actor);
      const now = await this.#touched(tx, actor, row, 'clinical.bundle_undone', {
        applicationId,
        bundleId,
      });
      return this.#plan(tx, who, { ...visit, row: now }, applicationId);
    });
  }

  /** The member's own visit, locked; 404 when they may not read it, 403 when another's. */
  async #held(tx: Tx, who: ClinicalWho, id: string): Promise<ReadableVisit> {
    const visit = await readable(tx, who, await lockVisit(tx, id));
    assertOwn(who, visit);
    return visit;
  }

  #actor({ scope }: ClinicalWho, requestId: string): RxActor {
    const { tenantId, userId } = scope;
    return { tenantId, userId, requestId, at: this.clock.now() };
  }

  /** The visit's next version, its audit row (ids and how many of each part) and its signal. */
  async #touched(
    tx: Tx,
    actor: RxActor,
    { id, patientId }: VisitRow,
    event: 'clinical.bundle_applied' | 'clinical.bundle_undone',
    data: Record<string, string | number | boolean>,
  ): Promise<VisitRow> {
    const row = await touchVisit(tx, actor, id);
    await auditVisit(tx, actor, event, id, { patientId, version: row.version, ...data });
    await visitSignal(tx, actor.tenantId, id, row.version);
    return row;
  }

  async #advice(tx: Tx, row: VisitRow, text: string): Promise<BundlePreview['advice']> {
    const plan = (await sectionsOf(tx, row.id)).get(PLAN)?.text ?? '';
    return { text, already: says(plan, text), fits: planWith(row, plan, text) !== null };
  }

  /** The day `interval` after the visit's, in its branch. */
  async #planned(
    tx: Tx,
    row: VisitRow,
    interval: KeptParts['followUp'],
  ): Promise<VisitPlan['followUp']> {
    if (interval === null) return null;
    const branch = await appointmentBranch(tx, row.branchId);
    if (!branch) throw new Error('a visit without its branch');
    return { interval, date: dayAfter(wallClockOf(row.createdAt, branch.timeZone).date, interval) };
  }

  /** The follow-up the last bundle with one proposed. */
  async #proposed(tx: Tx, visitId: string): Promise<VisitPlan['followUp']> {
    const applied = await standingApplications(tx, visitId);
    return applied.map(plannedOf).findLast((p) => p !== null) ?? null;
  }

  async #plan(
    tx: Tx,
    who: ClinicalWho,
    visit: ReadableVisit,
    applicationId: string,
  ): Promise<VisitPlan> {
    const { row } = visit;
    const plan = (await sectionsOf(tx, row.id)).get(PLAN);
    const source = plan?.copiedFromVisitId ?? null;
    const draft = await draftOf(tx, row.id);
    return {
      applicationId,
      version: row.version,
      updatedAt: row.updatedAt.toISOString(),
      plan: {
        linkId: PLAN,
        text: plan?.text ?? '',
        version: plan?.version ?? 0,
        copiedFrom: (await copiedMarks(tx, who, [source])).get(source ?? '') ?? null,
      },
      diagnoses: (await diagnosesOf(tx, row.id)).map((d) => diagnosisView(this.lists, d)),
      prescription: draft ? await prescriptionView(tx, this, who, visit, draft) : null,
      followUp: await this.#proposed(tx, row.id),
    };
  }
}
