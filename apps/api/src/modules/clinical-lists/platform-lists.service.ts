// «القوائم السريرية» of the super admin (spec A-07 criteria 60, 61; slice A-07-04). Content comes from
// code (content.ts); a review is recorded once per version, an enabling makes a reviewed version
// the live one for every clinic, a hiding takes the list from them. Each call is one
// withPlatformAdmin() transaction with its audit row: the list and version, never the reason, which
// stays on the change's own row.
// The texts of consents (B-02-09, spec B-02c criterion 2) need a review of each profession; the second
// makes a version newer than the live one live at once, unless the super admin took the list away.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  CLINICAL_LIST_RULES,
  type ClinicalList,
  type ClinicalListDiff,
  type ClinicalListFound,
  type ClinicalListItem,
  type ClinicalListItems,
  ClinicalListKey,
  type ClinicalListReasonRequest,
  type ClinicalLists,
  type ClinicalListVersion,
  type ClinicalListVersions,
  type HiddenClinicalList,
  REVIEWER_ROLE_LISTS,
  type ReviewClinicalListRequest,
  ReviewerProfession,
  ReviewerRole,
  type SearchClinicalListRequest,
  TWO_REVIEWS_LIST,
} from '@shifa/contracts';
import {
  clinicalListChange,
  clinicalListReview,
  type PlatformDb,
  type PlatformEvent,
  type PlatformTx,
} from '@shifa/db';
import { and, desc, eq, max, sql } from 'drizzle-orm';
import type { Principal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { SupportDirectory } from '../identity/index.ts';
import { DEFAULT_TIME_ZONE, todayIn } from '../scheduling/index.ts';
import { CLINICAL_CONTENT, type ClinicalContent, type ListVersion, versionsOf } from './content.ts';
import { type ListState, listState } from './state.ts';
import { finding, wordsOf } from './words.ts';

/** Injection token of the process's one PlatformDb. */
export const CLINICAL_LISTS_PLATFORM_DB = Symbol('CLINICAL_LISTS_PLATFORM_DB');

type ReviewRow = typeof clinicalListReview.$inferSelect;
type ChangeRow = typeof clinicalListChange.$inferSelect;

/** Kept with the change that a second review makes; the reviews say who and when. */
const BOTH_REVIEWED = 'اكتملت مراجعة طبيب الأسنان ومراجعة المحامي';

const listView = (key: ClinicalListKey, state: ListState): ClinicalList => ({ key, ...state });

const isTwice = (key: string) => key === TWO_REVIEWS_LIST;
/** The review that made the version ready; undefined: one is missing still. */
function completeReview(reviews: readonly ReviewRow[]): ReviewRow | undefined {
  const last = reviews.at(-1);
  if (!last || !isTwice(last.listKey)) return last;
  const all = ReviewerProfession.options.every((p) => reviews.some((r) => r.reviewerRole === p));
  return all ? last : undefined;
}
/** One column holds the profession of either kind of review. */
function reviewView(row: ReviewRow): ClinicalListVersion['reviews'][number] {
  const { reviewerName, reviewerRole, reviewedOn, note } = row;
  const profession = ReviewerProfession.safeParse(reviewerRole).data ?? null;
  const role = ReviewerRole.safeParse(reviewerRole).data ?? null;
  return { reviewerName, reviewerRole: role, profession, reviewedOn, note };
}

function versionView(
  { version, source, codeSystem, items }: ListVersion,
  { live }: ListState,
  /** The first first. */
  reviews: readonly ReviewRow[],
  enabled: ChangeRow | undefined,
): ClinicalListVersion {
  const review = completeReview(reviews);
  const settled = enabled ? 'previous' : review ? 'reviewed' : 'pending_review';
  return {
    version,
    count: items.length,
    source,
    codeSystem,
    state: version === live ? 'live' : settled,
    review: review ? reviewView(review) : null,
    reviews: reviews.map(reviewView),
    enabled: enabled
      ? { at: enabled.at.toISOString(), byName: enabled.changedByName, reason: enabled.reason }
      : null,
  };
}

/** Everything a list says of an item but its drug group, which has its own part of the diff. */
const said = (item: ClinicalListItem) => {
  const { nameAr, nameEn, lateral, low, high, drug, lines, diagnosisKind, consent } = item;
  return JSON.stringify([
    [nameAr, nameEn, lateral, low, high, lines ?? null, diagnosisKind ?? null],
    drug ? [drug.strength, drug.form, drug.route, drug.tradeNames, drug.special] : null,
    consent ? [Object.entries(consent.parts), consent.statement] : null,
  ]);
};
const same = (a: ClinicalListItem, b: ClinicalListItem) => said(a) === said(b);

/** The words an item is found by. */
const itemWords = ({ nameAr, nameEn, drug, lines }: ClinicalListItem) =>
  wordsOf(
    nameAr,
    nameEn,
    ...(drug ? [...drug.tradeNames, drug.strength] : []),
    ...(lines ?? []).map((l) => l.drugName),
  );

/** The version's drug groups with how many of its drugs each has, by their Arabic names. */
function groupsOf(items: readonly ClinicalListItem[]): ClinicalListFound['groups'] {
  const groups = new Map<string, ClinicalListFound['groups'][number]>();
  for (const { drug } of items) {
    if (!drug) continue;
    const held = groups.get(drug.group) ?? { key: drug.group, nameAr: drug.groupNameAr, count: 0 };
    groups.set(drug.group, { ...held, count: held.count + 1 });
  }
  return [...groups.values()].sort((a, b) => a.nameAr.localeCompare(b.nameAr, 'ar'));
}

/** «ما تغيّر» by code, from `from` (null: nothing before). */
export function diffOf(from: ListVersion | null, to: ListVersion): ClinicalListDiff {
  const before = new Map((from?.items ?? []).map((i) => [i.code, i]));
  const after = new Set(to.items.map((i) => i.code));
  const added = to.items.filter((i) => !before.has(i.code));
  const changed = (differs: (old: ClinicalListItem, item: ClinicalListItem) => boolean) =>
    to.items.flatMap((item) => {
      const old = before.get(item.code);
      return old && differs(old, item) ? [{ code: item.code, before: old, after: item }] : [];
    });
  const renamed = changed((old, item) => !same(old, item));
  const regrouped = changed((old, item) => old.drug?.group !== item.drug?.group);
  const removed = (from?.items ?? []).filter((i) => !after.has(i.code));
  return {
    from: from?.version ?? null,
    to: to.version,
    added,
    renamed,
    regrouped,
    removed,
    counts: {
      added: added.length,
      renamed: renamed.length,
      regrouped: regrouped.length,
      removed: removed.length,
    },
  };
}

@Injectable()
export class PlatformClinicalLists {
  constructor(
    @Inject(CLINICAL_LISTS_PLATFORM_DB) private readonly platformDb: PlatformDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(SupportDirectory) private readonly directory: SupportDirectory,
    @Inject(CLINICAL_CONTENT) private readonly content: ClinicalContent,
  ) {}

  lists(principal: Principal, requestId: string): Promise<ClinicalLists> {
    return this.#run(principal, 'clinical_list.listed', requestId, {}, async (tx) => {
      const lists: ClinicalList[] = [];
      for (const key of ClinicalListKey.options)
        lists.push(listView(key, await this.#inForce(tx, key)));
      return { lists };
    });
  }

  versions(
    principal: Principal,
    key: ClinicalListKey,
    requestId: string,
  ): Promise<ClinicalListVersions> {
    return this.#run(principal, 'clinical_list.viewed', requestId, { list: key }, async (tx) => {
      const state = await this.#inForce(tx, key);
      const reviews = await tx
        .select()
        .from(clinicalListReview)
        .where(eq(clinicalListReview.listKey, key))
        .orderBy(clinicalListReview.recordedAt, clinicalListReview.id);
      const enablings = await tx
        .select()
        .from(clinicalListChange)
        .where(and(eq(clinicalListChange.listKey, key), eq(clinicalListChange.action, 'enable')))
        .orderBy(desc(clinicalListChange.seq));
      return {
        list: listView(key, state),
        versions: versionsOf(this.content, key)
          .toReversed()
          .map((v) =>
            versionView(
              v,
              state,
              reviews.filter((r) => r.version === v.version),
              enablings.find((e) => e.version === v.version),
            ),
          ),
      };
    });
  }

  items(
    principal: Principal,
    { key, version }: { key: ClinicalListKey; version: string },
    page: number,
    requestId: string,
  ): Promise<ClinicalListItems> {
    const { items } = this.#version(key, version);
    const size = CLINICAL_LIST_RULES.itemsPage;
    return this.#run(principal, 'clinical_list.viewed', requestId, { list: key, version }, () =>
      Promise.resolve({
        items: items.slice((page - 1) * size, page * size),
        next: items.length > page * size ? page + 1 : null,
      }),
    );
  }

  /** The items a reviewer looks for (spec A-08 criterion 57): by names, group or the mark. */
  itemsSearch(
    principal: Principal,
    { key, version }: { key: ClinicalListKey; version: string },
    { query, group, special, cursor }: SearchClinicalListRequest,
    requestId: string,
  ): Promise<ClinicalListFound> {
    const { items } = this.#version(key, version);
    const among = items.filter(
      (i) => (group === null || i.drug?.group === group) && (!special || i.drug?.special === true),
    );
    // A query of signs alone names nothing.
    const found = query === null ? among : finding(among, itemWords, wordsOf(query)).found;
    const page = cursor ?? 1;
    const size = CLINICAL_LIST_RULES.itemsPage;
    return this.#run(principal, 'clinical_list.viewed', requestId, { list: key, version }, () =>
      Promise.resolve({
        items: found.slice((page - 1) * size, page * size),
        count: found.length,
        groups: groupsOf(items),
        next: found.length > page * size ? page + 1 : null,
      }),
    );
  }

  diff(
    principal: Principal,
    { key, version }: { key: ClinicalListKey; version: string },
    from: string | undefined,
    requestId: string,
  ): Promise<ClinicalListDiff> {
    const to = this.#version(key, version);
    const base = from === undefined ? undefined : this.#version(key, from);
    return this.#run(
      principal,
      'clinical_list.viewed',
      requestId,
      { list: key, version },
      async (tx) => {
        const { live } = await this.#inForce(tx, key);
        const held = versionsOf(this.content, key).find((v) => v.version === live);
        return diffOf(base ?? held ?? null, to);
      },
    );
  }

  /** The clinical review of a version, once (criterion 60); of the consents, once by each profession. */
  async review(
    principal: Principal,
    { key, version }: { key: ClinicalListKey; version: string },
    { reviewerName, reviewerRole, profession, reviewedOn, note }: ReviewClinicalListRequest,
    requestId: string,
  ): Promise<ClinicalListVersion> {
    const found = this.#version(key, version);
    if (reviewedOn > todayIn(DEFAULT_TIME_ZONE, this.clock)) {
      throw new RequestValidationError([
        { path: 'body.reviewedOn', code: 'custom', reason: 'future_date' },
      ]);
    }
    // The older lists' reviews name a person alone.
    const asked = REVIEWER_ROLE_LISTS.includes(key);
    const twice = isTwice(key);
    if ((asked && reviewerRole === undefined) || (twice && profession === undefined)) {
      const path = twice ? 'body.profession' : 'body.reviewerRole';
      throw new RequestValidationError([
        { path, code: 'custom', reason: 'reviewer_role_required' },
      ]);
    }
    const name = await this.#nameOf(principal);
    const data = { list: key, version };
    return this.#run(principal, 'clinical_list.reviewed', requestId, data, async (tx) => {
      // Two at once would each miss the other's.
      const before = twice ? await this.#locked(tx, key) : null;
      const [row] = await tx
        .insert(clinicalListReview)
        .values({
          listKey: key,
          version,
          reviewerName,
          reviewerRole: twice ? (profession ?? null) : asked ? (reviewerRole ?? null) : null,
          reviewedOn,
          note: note ?? null,
          recordedBy: principal.userId,
          recordedByName: name,
          recordedAt: this.clock.now(),
        })
        .onConflictDoNothing()
        .returning();
      if (!row) {
        throw new ApiError(409, twice ? 'reviewed_by_this_profession' : 'already_reviewed');
      }
      if (!before) return versionView(found, await this.#inForce(tx, key), [row], undefined);
      const reviews = await this.#reviewsOf(tx, key, version);
      const { live, hidden } = before;
      const isOpened = !hidden && completeReview(reviews) && this.#isNewer(key, version, live);
      const enabled = isOpened
        ? await this.#change(tx, principal, name, {
            ...{ listKey: key, action: 'enable', version, reason: BOTH_REVIEWED },
          })
        : undefined;
      return versionView(found, await this.#inForce(tx, key), reviews, enabled);
    });
  }

  /** Makes a reviewed version the live one; one that is live already changes nothing. */
  async enable(
    principal: Principal,
    { key, version }: { key: ClinicalListKey; version: string },
    { reason }: ClinicalListReasonRequest,
    requestId: string,
  ): Promise<ClinicalList> {
    this.#version(key, version);
    const name = await this.#nameOf(principal);
    const data = { list: key, version };
    return this.#run(principal, 'clinical_list.enabled', requestId, data, async (tx) => {
      // The templates name drugs of the list: never live without it. The drugs' lock first, as
      // hiding them takes both in that order.
      if (key === 'rx_templates') {
        const drugs = await this.#locked(tx, 'drugs');
        if (drugs.live === null || drugs.hidden) throw new ApiError(409, 'needs_drug_list');
      }
      const state = await this.#locked(tx, key);
      const reviews = await this.#reviewsOf(tx, key, version);
      if (!completeReview(reviews)) throw new ApiError(409, 'not_reviewed');
      if (state.live !== version || state.hidden) {
        await this.#change(tx, principal, name, {
          listKey: key,
          action: 'enable',
          version,
          reason,
        });
      }
      return listView(key, { live: version, hidden: false });
    });
  }

  /**
   * Takes the list from every clinic (criterion 60, a kill switch); the drugs take the live
   * prescription templates with them (spec A-08 gap 19), each its own change with the reason.
   */
  async hide(
    principal: Principal,
    key: ClinicalListKey,
    { reason }: ClinicalListReasonRequest,
    requestId: string,
  ): Promise<HiddenClinicalList> {
    const name = await this.#nameOf(principal);
    const data = { list: key };
    return this.#run(principal, 'clinical_list.hidden', requestId, data, async (tx) => {
      await this.#locked(tx, key);
      const { live, hidden } = await this.#inForce(tx, key);
      if (live === null || hidden) throw new ApiError(409, 'list_hidden');
      await this.#change(tx, principal, name, {
        listKey: key,
        action: 'hide',
        version: live,
        reason,
      });
      const alsoHidden: ClinicalListKey[] = [];
      if (key === 'drugs') {
        const templates = await this.#locked(tx, 'rx_templates');
        if (templates.live !== null && !templates.hidden) {
          await this.#change(tx, principal, name, {
            listKey: 'rx_templates',
            action: 'hide',
            version: templates.live,
            reason,
          });
          alsoHidden.push('rx_templates');
        }
      }
      return { ...listView(key, { live, hidden: true }), alsoHidden };
    });
  }

  #version(key: ClinicalListKey, version: string): ListVersion {
    const found = versionsOf(this.content, key).find((v) => v.version === version);
    if (!found) throw new NotFoundException();
    return found;
  }

  #reviewsOf(tx: PlatformTx, key: ClinicalListKey, version: string): Promise<ReviewRow[]> {
    return tx
      .select()
      .from(clinicalListReview)
      .where(and(eq(clinicalListReview.listKey, key), eq(clinicalListReview.version, version)))
      .orderBy(clinicalListReview.recordedAt, clinicalListReview.id);
  }

  /** Whether `version` came after the live one, or none is live. */
  #isNewer(key: ClinicalListKey, version: string, live: string | null): boolean {
    const versions = versionsOf(this.content, key).map((v) => v.version);
    return live === null || versions.indexOf(version) > versions.indexOf(live);
  }

  /**
   * What clinics have now: the state recorded, and before any the first published vital ranges,
   * which are in force without an enabling (OD-247; clinical/vital-ranges.ts) and may be hidden.
   */
  async #inForce(tx: PlatformTx, key: ClinicalListKey): Promise<ListState> {
    const state = await listState(tx, key);
    if (state.live !== null || key !== 'vital_ranges') return state;
    return { live: versionsOf(this.content, key)[0]?.version ?? null, hidden: false };
  }

  async #nameOf({ userId }: Principal): Promise<string> {
    return (await this.directory.nameOf(userId)) ?? '';
  }

  /** The list's state; its changes run one at a time from here on. */
  async #locked(tx: PlatformTx, key: ClinicalListKey): Promise<ListState> {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('clinical_list_change'), hashtext(${key}))`,
    );
    return listState(tx, key);
  }

  async #change(
    tx: PlatformTx,
    { userId }: Principal,
    changedByName: string,
    change: Pick<ChangeRow, 'listKey' | 'action' | 'version' | 'reason'>,
  ): Promise<ChangeRow> {
    const [last] = await tx
      .select({ seq: max(clinicalListChange.seq) })
      .from(clinicalListChange)
      .where(eq(clinicalListChange.listKey, change.listKey));
    const [row] = await tx
      .insert(clinicalListChange)
      .values({
        ...change,
        seq: (last?.seq ?? 0) + 1,
        changedBy: userId,
        changedByName,
        at: this.clock.now(),
      })
      .returning();
    if (!row) throw new Error('a change of a list not written');
    return row;
  }

  #run<T>(
    principal: Principal,
    event: PlatformEvent,
    requestId: string,
    data: Record<string, string>,
    fn: (tx: PlatformTx) => Promise<T>,
  ): Promise<T> {
    return this.platformDb.withPlatformAdmin(
      { actorId: principal.userId, event, requestId, data },
      (tx) => fn(tx),
    );
  }
}
