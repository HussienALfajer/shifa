// Offering a plan (spec B-02a criteria 8, 11, 12, 14; slice B-02-02): the numbered version with its
// prices, issued as a document of A-08 in the same transaction, and its page looked at before. What
// was accepted stays as it is; the patient is asked about the rest.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type DentalPlan,
  DOCUMENT_PRINT_RULES,
  type OfferPlanRequest,
  type OfferPreview,
  PRESCRIPTION_RULES,
} from '@shifa/contracts';
import { netOf, PLAN_LIMITS } from '@shifa/dental-plans';
import { ApiError } from '../../platform/errors.ts';
import { billingValues, holdCurrencies } from '../billing/index.ts';
import {
  auditedRead,
  auditVisit,
  type ClinicalWho,
  DocumentPdfs,
  DocumentPictures,
  findDocument,
  numberOf,
  picturesNow,
  plansViewRow,
  visibleRecord,
  writeDocument,
} from '../clinical/index.ts';
import { StoredFiles } from '../files/index.ts';
import { MemberLimit } from '../patients/index.ts';
import { signal } from '../realtime/index.ts';
import { addDays } from '../scheduling/index.ts';
import { writeOffer } from './offer-store.ts';
import { seesPrices } from './plan-access.ts';
import {
  type At,
  approvalOf,
  assertChoices,
  assertFree,
  conflict,
  fittingPlace,
  invalid,
} from './plan-checks.ts';
import { type PlanLine, type PricedDraft, priceHolds, renewalOf } from './plan-lines.ts';
import { offerFrozen, paperOf } from './plan-paper.ts';
import { askedOf, ChartPlans, type PlanNow, toOffer } from './plan-state.ts';
import { PlanWrites, type Writing } from './plan-writes.ts';
import { changePlan, findPlan } from './plans-store.ts';

const inDraft: At = () => 'body';

/** What would be asked, or 400: a plan with nothing the patient has not settled. */
function nextOffer(now: PlanNow): { next: PricedDraft; asked: PlanLine[] } {
  const next = toOffer(now);
  const asked = next ? askedOf(next) : [];
  if (!next || asked.length === 0) throw invalid('body', 'empty_plan');
  return { next, asked };
}
function assertDay(day: string, today: string, path: string): void {
  if (day < today || day > addDays(today, PLAN_LIMITS.offerDays.max)) throw invalid(path, 'range');
}

@Injectable()
export class OffersService {
  readonly #issues: MemberLimit;
  readonly #reads: MemberLimit;

  constructor(
    @Inject(PlanWrites) private readonly writes: PlanWrites,
    @Inject(StoredFiles) private readonly files: StoredFiles,
    @Inject(DocumentPictures) private readonly pictures: DocumentPictures,
    @Inject(DocumentPdfs) private readonly pdfs: DocumentPdfs,
  ) {
    const { clock } = writes;
    const windowMs = 60_000;
    this.#issues = new MemberLimit({ max: PRESCRIPTION_RULES.issuesPerMinute, windowMs }, clock);
    this.#reads = new MemberLimit({ max: DOCUMENT_PRINT_RULES.readsPerMinute, windowMs }, clock);
  }

  /** The page it would be now, without a number, for who reads the plan and its prices. */
  async preview(
    who: ClinicalWho,
    id: string,
    day: string | undefined,
    requestId: string,
  ): Promise<OfferPreview> {
    if (!this.#reads.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const { page, wanted } = await auditedRead(this.writes.tenants, who, async (tx) => {
      const row = await findPlan(tx, id);
      if (!row) throw new NotFoundException();
      const chart = await visibleRecord(tx, who, row.patientId);
      if (!seesPrices(who, row.branchId)) throw new ApiError(403, 'forbidden');
      if (row.stoppedAt !== null) throw new ApiError(409, 'plan_stopped');
      const { clock } = this.writes;
      const all = await ChartPlans.read(tx, clock, chart);
      const now = all.of(id);
      const { next } = nextOffer(now);
      if (day !== undefined) assertDay(day, now.today, 'query.day');
      const { offerDays } = await billingValues(tx, who.scope.tenantId);
      const paper = paperOf(next, day ?? addDays(now.today, offerDays));
      const deps = { clock, files: this.files };
      const { frozen, signer } = await offerFrozen(tx, deps, { row, chart }, paper);
      const timeZone = (await all.branch(row.branchId))?.timeZone;
      if (timeZone === undefined) throw new Error('a plan without its branch');
      const page = { ...frozen, number: null, replacesNumber: null, mark: null, timeZone };
      return {
        answer: { page, wanted: picturesNow(frozen, signer) },
        row: plansViewRow(who, chart.id, requestId, id),
      };
    });
    return { page, images: await this.pictures.forScreen(who.scope, wanted) };
  }

  /** The PDF kept with it is made after the answer. */
  async offer(
    who: ClinicalWho,
    id: string,
    body: OfferPlanRequest,
    requestId: string,
  ): Promise<DentalPlan> {
    if (!this.#issues.take(who.scope)) throw new ApiError(429, 'rate_limited');
    const plan = await this.writes.change(who, { id, requestId, what: 'offer', body }, (w) =>
      this.#offerIn(w, body),
    );
    this.pdfs.nudge(who.scope);
    return plan;
  }

  async #offerIn(w: Writing, { validUntil, seen }: OfferPlanRequest) {
    const { tx, who, at, requestId, chart, now } = w;
    const { row } = now.kept;
    const { tenantId, userId } = who.scope;
    const { next, asked } = nextOffer(now);
    assertDay(validUntil, now.today, 'body.validUntil');
    await this.#assertOfferable(w, next, asked);
    const { discountLimitPct: limitPct } = await billingValues(tx, tenantId);
    const { stored } = next;
    const { approval, pct } = approvalOf(
      next,
      { who, branchId: row.branchId, limitPct },
      {
        ...{ standing: stored.approval, reason: undefined },
        before: renewalOf(now.kept)?.approval ?? null,
      },
    );
    const nets = new Map(seen.map((s) => [s.id, `${s.net.currency} ${s.net.minor}`]));
    const unseen = asked.some((l) => nets.get(l.id) !== `${l.currency} ${netOf(l).toString()}`);
    if (unseen || nets.size !== asked.length) throw new ApiError(409, 'stale');
    const deps = { clock: this.writes.clock, files: this.files };
    const paper = paperOf(next, validUntil);
    const { frozen, signer } = await offerFrozen(tx, deps, { row, chart }, paper);
    const actor = { tenantId, userId, requestId, at };
    const { branchId, dentistMemberId: doctorMemberId } = row;
    const documentId = await writeDocument(
      tx,
      actor,
      { frozen, signer },
      { patientId: chart.id, visitId: null, branchId, doctorMemberId, replacesDocumentId: null },
    );
    const document = await findDocument(tx, documentId);
    if (!document) throw new Error('an offer issued and not found');
    await auditVisit(tx, actor, 'clinical.document_issued', documentId, {
      ...{ patientId: chart.id, visitId: null, kind: frozen.kind },
      ...{ signing: frozen.signing, layoutVersion: frozen.layoutVersion },
    });
    await writeOffer(
      tx,
      now.kept,
      {
        ...{ documentId, number: numberOf(document), validUntil, draft: stored },
        ...{ approval, pct, by: userId, at },
      },
      { all: next.all, asked },
    );
    await changePlan(tx, row, at, { draft: null, offered: row.offered + 1 });
    await signal(tx, tenantId, branchId, { kind: 'clinical.documents', branchId });
    return {
      event: 'dental.plan_offered' as const,
      data: {
        ...{ version: row.version + 1, offer: row.offered + 1, documentId },
        ...{ treatments: asked.length, validUntil },
      },
    };
  }

  /** What time may have changed since the draft was saved: the chart, the list, the other plans. */
  async #assertOfferable(
    { tx, all, now }: Writing,
    { stored, lines }: PricedDraft,
    asked: PlanLine[],
  ) {
    const { row, items } = now.kept;
    const ended = lines.filter((l) => l.state === 'impossible');
    if (ended.length > 0) throw conflict('record_ended', { itemIds: ended.map((l) => l.id) });
    const { listed, today } = await all.factsOf(now.kept);
    const taken = await holdCurrencies(tx, row.tenantId, row.branchId);
    const off = asked.filter((l) => {
      const held = priceHolds(
        items.find((i) => i.id === l.id),
        l,
        today,
      );
      return !taken.has(l.currency) || !(held || listed.get(l.serviceId)?.offered);
    });
    if (off.length > 0) throw conflict('service_off', { itemIds: off.map((l) => l.id) });
    const changed = asked.filter((l) => {
      const treatment = listed.get(l.serviceId);
      return l.recordIds.length > 0 && (!treatment || !fittingPlace(all.places, l, treatment));
    });
    if (changed.length > 0) {
      throw conflict('record_changed', { recordIds: changed.flatMap((l) => l.recordIds) });
    }
    assertChoices(stored.items, items, inDraft);
    assertFree(all, now, stored.items, inDraft);
  }
}
