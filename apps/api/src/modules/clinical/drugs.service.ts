// The doctor's drug search and what Shifa offers for writing (spec A-08 criteria 2, 4, 42, 45, 58;
// slice A-08-02; the screen contract's «الوصفة» rows). A platform list is offered only while a
// reviewed version is live; the clinic's own drugs and the doctor's favourites always are.
import { Inject, Injectable } from '@nestjs/common';
import type { ReportWordingList, RxTemplateList } from '@shifa/clinical-templates';
import {
  DRUG_RULES,
  type Drug,
  type DrugSearchResult,
  type DrugStart,
  type PlatformRxTemplates,
  type ReportKind,
  type ReportWordings,
} from '@shifa/contracts';
import { clinicDrug } from '@shifa/db';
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
        // Read from issued prescriptions, which come with A-08-03.
        recent: [],
        listState: visibleList(platform.live?.version ?? null),
      };
    });
  }

  search(scope: RequestScope, query: string): Promise<DrugSearchResult> {
    if (!this.#limit.take(scope)) throw new ApiError(429, 'rate_limited');
    return this.tenants.run(scope, async (tx) => {
      const platform = await platformDrugs(tx, this.lists);
      const me = await memberOfUser(tx, scope.userId);
      const kept = me === null ? [] : await favouritesOf(tx, me, this.lists, platform);
      const favourites = kept.map((f) => f.drug);
      const own = await tx.select().from(clinicDrug).where(isNull(clinicDrug.archivedAt));
      const isKept = (drug: Drug) => favourites.some((f) => sameDrug(f, drug));
      const others = [
        ...searchDrugs(own.map(clinicView), query),
        ...(platform.live ? searchPlatform(platform.live, query) : []),
      ].filter((drug) => !isKept(drug));
      // An archived drug is not offered to write with, starred or not.
      const usable = favourites.filter((d) => d.state !== 'archived');
      return {
        items: [
          ...searchDrugs(usable, query).map((drug) => ({ drug, favourite: true })),
          ...others.map((drug) => ({ drug, favourite: false })),
        ].slice(0, DRUG_RULES.resultsMax),
        listState: visibleList(platform.live?.version ?? null),
      };
    });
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
