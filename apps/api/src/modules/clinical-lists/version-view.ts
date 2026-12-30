// How the super admin sees one version of a ready list: its reviews, whether they are enough, and its
// enabling. The texts of consents (B-02-09) need a review of each profession.
import {
  type ClinicalListVersion,
  ReviewerProfession,
  ReviewerRole,
  TWO_REVIEWS_LIST,
} from '@shifa/contracts';
import type { clinicalListChange, clinicalListReview } from '@shifa/db';
import type { ListVersion } from './content.ts';
import type { ListState } from './state.ts';

export type ReviewRow = typeof clinicalListReview.$inferSelect;
export type ChangeRow = typeof clinicalListChange.$inferSelect;

export const isTwice = (key: string) => key === TWO_REVIEWS_LIST;
/** The review that made the version ready; undefined: one is missing still. */
export function completeReview(reviews: readonly ReviewRow[]): ReviewRow | undefined {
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

export function versionView(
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
