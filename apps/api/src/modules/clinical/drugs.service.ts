// The doctor's drug search and what Shifa offers for writing (spec A-08 criteria 2, 4, 42, 45, 58;
// slice A-08-02; the screen contract's «الوصفة» rows). A platform list is offered only while a
// reviewed version is live; the clinic's own drugs and the doctor's favourites always are.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { ReportWordingList, RxTemplateList } from '@shifa/clinical-templates';
import {
  DRUG_RULES,
  type Drug,
  type DrugFound,
  type DrugSearchRequest,
  type DrugSearchResult,
  type DrugStart,
  type PlatformRxTemplates,
  type ReportKind,
  type ReportWordings,
} from '@shifa/contracts';
import { clinicDrug, type Tx } from '@shifa/db';
import { isNull } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { listState } from '../clinical-lists/index.ts';
import { MemberLimit } from '../patients/index.ts';
import { memberOfUser } from '../scheduling/index.ts';
import { favouritesOf } from './drug-favourites.service.ts';
import {
  clinicView,
  DRUG_LISTS,
  type DrugLists,
  liveOf,
  platformDrugOf,
  platformDrugs,
  sameDrug,
  searchDrugs,
  searchPlatform,
  visibleList,
} from './drug-list.ts';
import { activeHistory } from './history-store.ts';
import { findPrescription, recentDrugs } from './prescription-store.ts';
import { AllergyChecks, type ChartCheck } from './rx-safety.ts';
import { type ClinicalWho, readableVisit } from './visit-access.ts';
import { viewedLately, visitViewRow, writeView } from './visit-view.ts';

/** The state alone: which allergy it is stands on the draft, whose reads are audited. */
function safetyOf(check: ChartCheck, drug: Drug): DrugFound['safety'] {
  const { state, cause } = check.of({ drug, freeText: null });
  return { state, cause };
}

/** Injection tokens of the published versions, oldest first (production's by default). */
export const RX_TEMPLATE_LISTS = Symbol('RX_TEMPLATE_LISTS');
export const REPORT_WORDING_LISTS = Symbol('REPORT_WORDING_LISTS');

@Injectable()
export class DrugsService {
  readonly #limit: MemberLimit;

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) clock: Clock,
    @Inject(DRUG_LISTS) private readonly lists: DrugLists,
    @Inject(AllergyChecks) private readonly checks: AllergyChecks,
    @Inject(RX_TEMPLATE_LISTS) private readonly templates: readonly RxTemplateList[],
    @Inject(REPORT_WORDING_LISTS) private readonly wording: readonly ReportWordingList[],
  ) {
    this.#limit = new MemberLimit({ max: DRUG_RULES.searchesPerMinute, windowMs: 60_000 }, clock);
  }

  start(scope: RequestScope): Promise<DrugStart> {
    return this.tenants.run(scope, async (tx) => {
      const platform = await platformDrugs(tx, this.lists);
      const me = await memberOfUser(tx, scope.userId);
      return {
        favourites: me === null ? [] : await favouritesOf(tx, me, this.lists, platform),
        recent: me === null ? [] : await recentDrugs(tx, me, this.lists),
        listState: visibleList(platform.live?.version ?? null),
      };
    });
  }

  /** `prescriptionId`: one's own draft, against whose chart each drug found is checked. */
  search(
    who: ClinicalWho,
    { query, prescriptionId }: DrugSearchRequest,
    requestId: string,
  ): Promise<DrugSearchResult> {
    const { scope } = who;
    if (!this.#limit.take(scope)) throw new ApiError(429, 'rate_limited');
    return this.tenants.run(scope, async (tx) => {
      const platform = await platformDrugs(tx, this.lists);
      const me = await memberOfUser(tx, scope.userId);
      const kept = me === null ? [] : await favouritesOf(tx, me, this.lists, platform);
      const favourites = kept.map((f) => f.drug);
      const recent = me === null ? [] : await recentDrugs(tx, me, this.lists);
      const check =
        prescriptionId === undefined ? null : await this.#check(tx, who, prescriptionId, requestId);
      const found = (drug: Drug, favourite: boolean): DrugFound => ({
        drug,
        favourite,
        safety: check && safetyOf(check, drug),
      });
      const own = await tx.select().from(clinicDrug).where(isNull(clinicDrug.archivedAt));
      const isKept = (drug: Drug) => favourites.some((f) => sameDrug(f, drug));
      const others = [
        ...searchDrugs(own.map(clinicView), query),
        ...(platform.live ? searchPlatform(platform.live, query) : []),
      ].filter((drug) => !isKept(drug));
      // An archived drug is not offered to write with, starred or not.
      const usable = favourites.filter((d) => d.state !== 'archived');
      const lately = (drug: Drug) => recent.some((r) => sameDrug(r, drug));
      return {
        items: [
          ...searchDrugs(usable, query).map((drug) => found(drug, true)),
          ...others.filter(lately).map((drug) => found(drug, false)),
          ...others.filter((drug) => !lately(drug)).map((drug) => found(drug, false)),
        ].slice(0, DRUG_RULES.resultsMax),
        listState: visibleList(platform.live?.version ?? null),
      };
    });
  }

  async #check(
    tx: Tx,
    who: ClinicalWho,
    prescriptionId: string,
    requestId: string,
  ): Promise<ChartCheck> {
    const row = await findPrescription(tx, prescriptionId);
    if (row?.state !== 'draft') throw new NotFoundException();
    const visit = await readableVisit(tx, who, row.visitId);
    if (visit.me !== visit.row.doctorMemberId) throw new NotFoundException();
    // One row for a sitting, not one a letter: the draft's own reading usually wrote it.
    if (!(await viewedLately(tx, who, visit.row))) {
      await writeView(tx, who, visitViewRow(who, visit.row, requestId));
    }
    return this.checks.forChart(tx, await activeHistory(tx, visit.chart.id));
  }

  /** «قوالب شفاء»: only while the drugs they name are live too (criterion 58). */
  rxTemplates(scope: RequestScope): Promise<PlatformRxTemplates> {
    return this.tenants.run(scope, async (tx) => {
      const platform = await platformDrugs(tx, this.lists);
      const list = platform.live && liveOf(this.templates, await listState(tx, 'rx_templates'));
      return {
        items: (list?.items ?? []).map(({ id, nameAr, lines }) => ({
          id,
          nameAr,
          lines: lines.map(({ drugId, dose, note }) => ({
            drug: platformDrugOf(this.lists, platform, drugId),
            dose,
            note,
          })),
        })),
        listState: visibleList(list?.version ?? null),
      };
    });
  }

  reportWording(scope: RequestScope, kind: ReportKind): Promise<ReportWordings> {
    return this.tenants.run(scope, async (tx) => {
      const list = liveOf(this.wording, await listState(tx, 'report_wording'));
      return {
        items: (list?.items ?? [])
          .filter((i) => i.kind === kind)
          .map(({ id, field, text }) => ({ id, field, text })),
        listState: visibleList(list?.version ?? null),
      };
    });
  }
}
