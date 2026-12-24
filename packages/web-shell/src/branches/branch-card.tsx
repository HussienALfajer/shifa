// A branch's card and an archived branch's row on «الفروع» (moved out of `branches-page.tsx`,
// slice A-04-08 part 0; A-01-08 checkpoint 4, A-02-10): name, place, address, phone, members,
// «عرض فريقه», «تعديل», «أرشفة»; the archived row's date and «استعادة».
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Button, Card, IconButton } from '@shifa/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useId, useState } from 'react';
import { dayDate } from '../auth/dates.ts';
import { usePublicPageText } from '../public-page/text.ts';
import { clockIn } from '../scheduling/format.ts';
import { useSchedulingText } from '../scheduling/text.ts';
import { zoneLabel } from '../scheduling/zones.ts';
import { ReadOnlyNote, useReadOnly } from '../support/support-banner.tsx';
import type { Branch } from '../team/data.ts';
import { useText } from '../text.ts';
import { BranchPlaceLine } from './place-fields.tsx';

/**
 * «المنطقة الزمنية» and «الساعة الآن» (A-04-08 part 2, improvement 36): the client's clock shown in
 * the branch's zone, moving with the minute.
 */
function BranchClock({ zone: stored }: { zone: string | undefined }) {
  const words = useSchedulingText();
  const zone = stored ?? DEFAULT_TIME_ZONE;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  return (
    <>
      <p className="m-0 flex flex-wrap gap-x-2 text-data leading-body">
        <span className="text-text-muted">{words('zoneField')}</span>
        <span>{zoneLabel(words, zone, now)}</span>
      </p>
      <p className="m-0 flex flex-wrap gap-x-2 text-data leading-body">
        <span className="text-text-muted">{words('zoneNow')}</span>
        <bdi className="tabular-nums">{clockIn(zone, now)}</bdi>
      </p>
    </>
  );
}

export function BranchCard({
  branch,
  last,
  onEdit,
  onArchive,
}: {
  branch: Branch;
  last: boolean;
  onEdit: () => void;
  onArchive: () => void;
}) {
  const text = useText();
  const publicPage = usePublicPageText();
  const navigate = useNavigate();
  const readOnly = useReadOnly();
  const reasonId = useId();
  const titleId = useId();
  return (
    // A group named by the branch: its buttons share names across cards (review N5).
    <div data-testid="branch-card" role="group" aria-labelledby={titleId}>
      <Card className="h-full gap-3 p-(--shifa-card-padding)">
        <div className="flex items-start gap-2">
          <h2
            id={titleId}
            className="m-0 min-w-0 flex-1 text-heading-sm leading-heading font-semibold"
          >
            {branch.name}
          </h2>
          <IconButton
            icon="pencil"
            label={text('branchEdit')}
            variant="ghost"
            disabled={readOnly}
            onClick={onEdit}
          />
        </div>
        <BranchPlaceLine branch={branch} />
        <p className="m-0 text-data leading-body text-text-muted">
          {branch.address ?? text('branchNoAddress')}
        </p>
        {branch.phone !== null && (
          <p className="m-0 text-data leading-body">
            <bdi dir="ltr">{branch.phone}</bdi>
          </p>
        )}
        <p className="m-0 text-data leading-body">
          {text('branchMembers', { count: branch.memberCount })}
        </p>
        <BranchClock zone={branch.timeZone} />
        {last && (
          <p id={reasonId} className="m-0 text-caption leading-body text-text-muted">
            {text('branchLastActive')}
          </p>
        )}
        <Link
          to="/branches/$id/place"
          params={{ id: branch.id }}
          className="self-start text-data leading-body font-medium text-brand-primary focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus"
        >
          {publicPage('placeOpen')}
        </Link>
        <span className="flex-1" />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            startIcon="users"
            onClick={() => void navigate({ to: '/team', search: { branch: branch.id } })}
          >
            {text('branchShowTeam')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            startIcon="archive"
            disabled={readOnly || last}
            {...(last ? { 'aria-describedby': reasonId } : {})}
            onClick={onArchive}
          >
            {text('branchArchive')}
          </Button>
          {readOnly && <ReadOnlyNote />}
        </div>
      </Card>
    </div>
  );
}

export function ArchivedRow({
  branch,
  onRestore,
}: {
  branch: Branch;
  onRestore: (b: Branch) => Promise<void>;
}) {
  const text = useText();
  const readOnly = useReadOnly();
  const [busy, setBusy] = useState(false);
  return (
    <li
      data-testid="branch-archived"
      className="flex flex-wrap items-center gap-3 border-b border-border-default py-3 last:border-b-0"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{branch.name}</span>
        {branch.archivedAt !== null && (
          <span className="block text-caption leading-body text-text-muted">
            {text('branchArchivedOn', { date: dayDate(Date.parse(branch.archivedAt)) })}
          </span>
        )}
      </span>
      <Button
        size="sm"
        variant="secondary"
        loading={busy}
        disabled={readOnly}
        onClick={() => {
          setBusy(true);
          void onRestore(branch).finally(() => {
            setBusy(false);
          });
        }}
      >
        {text('branchRestore')}
      </Button>
    </li>
  );
}
