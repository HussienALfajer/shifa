// What one doctor's request says (slice A-11a-03; `A11VerifyOne`, approved 2026-12-24; spec A-11a
// criteria 3, 48, 63): where it stands, what was sent beside what is approved, and what the reviewer
// must know first.
import { Badge, type BadgeTone, Callout, type IconName } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { dayDate } from '../../auth/dates.ts';
import { Panel } from '../../clinical/panel.tsx';
import { TEXT_LINK } from '../../public-page/check-list.tsx';
import { joined, ltr, specialtyWord, usePublicPageText } from '../../public-page/text.ts';
import { isoDay, useVerificationText, waited, whenWords } from '../../verification/text.ts';
import { buttonLinkClass } from '../button-link.tsx';
import type { Review, Undecided } from './data.ts';
import { type Pair, Pairs, UndecidedNote } from './parts.tsx';
import { useQueueList } from './queue-page.tsx';

/** Sent back and not sent again: a paper returned is still the newest of its kind. */
const wentBack = ({ papers }: Review): boolean =>
  papers.some(
    (p) =>
      p.state === 'returned' &&
      !papers.some((q) => q.kind === p.kind && q.uploadedAt > p.uploadedAt),
  );
/** A request we answer now: the first one, or a verified doctor's change. */
export const waits = (review: Review): boolean =>
  review.state === 'in_review' ||
  (review.state === 'verified' &&
    review.papers.some((p) => p.state === 'in_review') &&
    !wentBack(review));

export function StateBadge({ review }: { review: Review }) {
  const text = useVerificationText();
  let look: readonly [BadgeTone, IconName, string];
  if (review.state === 'stopped') look = ['danger', 'x-circle', text('badgeStopped')];
  else if (review.state === 'not_sent') look = ['neutral', 'minus', text('badgeNotSent')];
  else if (review.state === 'returned') look = ['warning', 'warning', text('badgeBack')];
  else if (review.state === 'verified')
    look = [
      'success',
      'check-circle',
      text(review.kind === 'change' && waits(review) ? 'badgeChange' : 'badgeVerified'),
    ];
  else
    look = [
      'info',
      'clock',
      text('badgeWaits', { time: waited(text, review.sentAt ?? new Date().toISOString()) }),
    ];
  return (
    <Badge tone={look[0]} icon={look[1]}>
      {look[2]}
    </Badge>
  );
}

/** To the account that gave the same licence number (criterion 63). */
export function OtherAccount({
  other,
  primary = false,
}: {
  other: Review['sameLicence'][number] | undefined;
  primary?: boolean;
}) {
  const text = useVerificationText();
  const list = useQueueList();
  if (!other) return null;
  return (
    <Link
      to="/verification/$id"
      params={{ id: other.id }}
      search={list === 'waiting' ? {} : { list }}
      className={primary ? buttonLinkClass('primary') : TEXT_LINK}
      aria-label={text('sameOpenOf', { name: other.name })}
    >
      {text('sameOpen')}
    </Link>
  );
}

export function DataCard({ review }: { review: Review }) {
  const text = useVerificationText();
  const page = usePublicPageText();
  const { sent, approved, clinics, sameLicence } = review;
  const shown = sent ?? approved;
  const old = sent !== null ? approved : null;
  const row = (label: string, of: (d: NonNullable<Review['sent']>) => string): Pair | null => {
    if (shown === null) return null;
    const value = of(shown);
    const before = old === null ? null : of(old);
    return { label, value, before: before === value ? null : before };
  };
  const rows = [
    row(text('factName'), (d) => d.name),
    row(text('factSpecialty'), (d) => specialtyWord(page, d.specialty)),
    row(text('factLicence'), (d) => ltr(d.licenceNumber)),
    row(text('licenceEnds'), (d) =>
      d.licenceEndsOn === null ? text('noDate') : isoDay(d.licenceEndsOn),
    ),
    {
      label: text('worksIn'),
      value:
        clinics.length === 0
          ? text('worksNowhere')
          : joined(
              page,
              clinics.map((c) => c.name),
            ),
    },
  ].filter((r) => r !== null);
  return (
    <Panel title={text(sent === null ? 'approvedData' : 'sentData')}>
      <Pairs rows={rows} />
      {sameLicence.map((other) => (
        <Callout
          key={other.id}
          tone="warning"
          title={text('sameTitle', { licence: ltr(shown?.licenceNumber ?? '') })}
        >
          <span className="block">
            {text(other.clinic === null ? 'sameText' : 'sameTextIn', {
              name: other.name,
              clinic: other.clinic ?? '',
              date: dayDate(Date.parse(other.since)),
            })}
          </span>
          {/* The only one is opened from the page's actions while a decision waits. */}
          {(sameLicence.length > 1 || !waits(review)) && <OtherAccount other={other} />}
        </Callout>
      ))}
    </Panel>
  );
}

/** What was just done here. */
export type Said = 'returned' | 'approved' | 'reopened';
const SAID = {
  returned: ['saidReturned', 'saidReturnedText'],
  approved: ['saidApproved', 'saidApprovedText'],
  reopened: ['saidReopened', 'saidReopenedText'],
} as const satisfies Record<Said, readonly [string, string]>;

export function Notices({
  review,
  said,
  undecided,
}: {
  review: Review;
  said: Said | null;
  undecided: Undecided | null;
}) {
  const text = useVerificationText();
  const { decided, openedBy } = review;
  const by = decided?.byName ?? null;
  return (
    <>
      <div role="status" className="contents">
        {said !== null && (
          <Callout tone="success" title={text(SAID[said][0])}>
            {text(SAID[said][1])}
          </Callout>
        )}
      </div>
      <UndecidedNote undecided={undecided} />
      {review.state === 'stopped' && (
        <Callout
          tone="danger"
          icon="x-circle"
          title={
            decided === null || by === null
              ? text('stoppedPlainTitle')
              : text('stoppedByTitle', { name: by, when: whenWords(text, decided.at) })
          }
        >
          {review.reason === null ? null : text('stoppedReason', { reason: review.reason })}
        </Callout>
      )}
      {openedBy !== null && waits(review) && (
        <Callout
          tone="info"
          title={text('openedTitle', {
            name: openedBy.name,
            time: waited(text, openedBy.since),
          })}
        >
          {text('openedText')}
        </Callout>
      )}
      {review.kind === 'change' && waits(review) && (
        <Callout tone="info" title={text('changedNote')}>
          {text('changedNoteText')}
        </Callout>
      )}
    </>
  );
}
