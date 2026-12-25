// What must hold before something appears to patients, one row each (slice A-11a-03; `.chkList` of
// `A11PublicPage` and `A11Profile`): a mark, the condition, how it stands and where to mend it.
import { cn, Icon } from '@shifa/ui';
import type { ReactNode } from 'react';
import type { Listing } from './data.ts';
import { type PublicPageText, usePublicPageText } from './text.ts';

export interface CheckRow {
  key: string;
  ok: boolean;
  title: string;
  detail?: string | undefined;
  /** Where to mend it; shown only while it does not hold. */
  action?: ReactNode;
}

export const TEXT_LINK =
  'text-data font-medium text-brand-primary focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus';

export function CheckList({ rows }: { rows: readonly CheckRow[] }) {
  const text = usePublicPageText();
  return (
    <ul className="m-0 flex list-none flex-col divide-y divide-border-default p-0">
      {rows.map((row) => (
        <li
          key={row.key}
          data-ok={String(row.ok)}
          className="flex items-center gap-3 py-3 text-data leading-body first:pt-0 last:pb-0"
        >
          <span
            className={cn(
              'grid size-7 shrink-0 place-items-center rounded-pill',
              row.ok
                ? 'bg-status-success-bg text-status-success-fg'
                : 'bg-status-warning-bg text-status-warning-fg',
            )}
          >
            <Icon
              name={row.ok ? 'check' : 'warning'}
              label={text(row.ok ? 'checkOk' : 'checkNotOk')}
            />
          </span>
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold">{row.title}</span>
              {row.detail !== undefined && (
                <span className="text-caption leading-body text-text-muted">{row.detail}</span>
              )}
            </span>
            {!row.ok && row.action}
          </span>
        </li>
      ))}
    </ul>
  );
}

type Check = Listing['checks'][number];

const HOLDS = {
  verified: 'whyVerified',
  agreed: 'whyAgreed',
  has_week: 'whyWeek',
  clinic_published: 'whyPage',
  entitled: 'whyEntitled',
} as const satisfies Record<Check['key'], string>;

const NOT_VERIFIED = {
  in_review: 'whyVerifiedInReview',
  returned: 'whyVerifiedReturned',
  stopped: 'whyVerifiedStopped',
} as const;
const NOT_PUBLISHED = { stopped: 'whyPageStopped', suspended: 'whyPageSuspended' } as const;

/** Why one condition does not hold: «لم يوثّق حسابه بعد». */
export function whyNot(text: PublicPageText, check: Check): string {
  const { key, detail } = check;
  switch (key) {
    case 'verified':
      return text(
        detail !== null && detail in NOT_VERIFIED
          ? NOT_VERIFIED[detail as keyof typeof NOT_VERIFIED]
          : 'whyVerifiedNotSent',
      );
    case 'agreed':
      return text('whyAgreedNot');
    case 'has_week':
      return text('whyWeekNot');
    case 'clinic_published':
      return text(
        detail !== null && detail in NOT_PUBLISHED
          ? NOT_PUBLISHED[detail as keyof typeof NOT_PUBLISHED]
          : 'whyPageNot',
      );
    case 'entitled':
      return text('whyEntitledNot');
  }
}

export const listingRows = (text: PublicPageText, listing: Listing): CheckRow[] =>
  listing.checks.map((check) => ({
    key: check.key,
    ok: check.ok,
    title: text(HOLDS[check.key]),
    detail: check.ok
      ? undefined
      : check.key === 'agreed'
        ? `${whyNot(text, check)}: ${text('whyAgreedHint')}`
        : whyNot(text, check),
  }));

/** Everything of the doctor's own holds: only the clinic's page is not published yet. */
export const isReady = (listing: Listing): boolean =>
  !listing.listed && listing.checks.every((c) => c.ok || c.key === 'clinic_published');
