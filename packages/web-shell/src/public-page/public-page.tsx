// «الصفحة العامة» at `/settings/public-page` (slice A-11a-03; `A11PublicPage`, approved 2026-12-24; spec
// A-11a criteria 7 to 10, 42 to 44, 61): what is missing before publishing, the address, the doctors
// with their price and what is hidden, the visits, the page as a patient reads it, and stopping it.
// For `public.page.manage`: the owner; a support session and an offline page read it.
import { publicSiteSuffix } from '@shifa/contracts';
import { Badge, type BadgeProps, Callout } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { dayDate } from '../auth/dates.ts';
import { useClinicFacts } from '../clinic-facts.ts';
import { Panel } from '../clinical/panel.tsx';
import { nationalPhone } from '../patients/format.ts';
import { useBranchList } from '../team/data.ts';
import { AddressCard } from './address-card.tsx';
import { CheckList, type CheckRow, isReady, TEXT_LINK } from './check-list.tsx';
import { type PublicPage, usePageWrite, usePublicPage } from './data.ts';
import { DoctorsCard } from './doctors-card.tsx';
import { Denied, Failed, Loading, PublicFrame, RefusedNote, useChangeable } from './frame.tsx';
import { FiguresCard, PreviewCard, PublishAgainCard, StopCard } from './side-cards.tsx';
import { ltr, usePublicPageText } from './text.ts';
import { useAddress } from './use-address.ts';

const STATE = {
  never: ['neutral', 'minus', 'stateNever'],
  published: ['success', 'check-circle', 'statePublished'],
  stopped: ['warning', 'eye-slash', 'stateStopped'],
} as const satisfies Record<
  PublicPage['state'],
  readonly [BadgeProps['tone'], BadgeProps['icon'], string]
>;

function StateBadge({ state }: { state: PublicPage['state'] }) {
  const text = usePublicPageText();
  const [tone, icon, word] = STATE[state];
  return (
    <Badge tone={tone} icon={icon}>
      {text(word)}
    </Badge>
  );
}

/** «قبل النشر»: the four things a page needs, and where each is mended. */
function BeforeCard({ page, tenantId }: { page: PublicPage; tenantId: string }) {
  const text = usePublicPageText();
  const branches = useBranchList(tenantId).data?.active ?? [];
  const ready = page.doctors.filter((d) => d.listing.listed || isReady(d.listing)).length;
  /** The branch whose place lacks it: the address or the phone is one of them all. */
  const toBranch = (lacks: 'address' | 'publicPhone') => {
    const branch = branches.find((b) => b[lacks] === null) ?? branches[0];
    return branch ? (
      <Link to="/branches/$id/place" params={{ id: branch.id }} className={TEXT_LINK}>
        {text('openBranch')}
      </Link>
    ) : (
      <Link to="/branches" className={TEXT_LINK}>
        {text('openBranch')}
      </Link>
    );
  };
  /** What patients will read, so a wrong number is seen before publishing. */
  const written = (part: 'address' | 'publicPhone') =>
    branches
      .flatMap((b) => {
        const value = b[part];
        if (value === null) return [];
        const shown = part === 'publicPhone' ? ltr(nationalPhone(value)) : value;
        return [
          branches.length === 1 ? shown : text('checkOfBranch', { branch: b.name, value: shown }),
        ];
      })
      .join(' · ');
  const rows = page.checks.map(({ key, ok }): CheckRow => {
    switch (key) {
      case 'doctor_ready':
        return {
          key,
          ok,
          title: text('checkDoctor'),
          detail: ok ? text('checkDoctorOk', { count: ready }) : text('checkDoctorMissing'),
          action: (
            <Link to="/team" className={TEXT_LINK}>
              {text('openTeam')}
            </Link>
          ),
        };
      case 'branch_address':
        return {
          key,
          ok,
          title: text('checkAddress'),
          detail: ok ? written('address') || text('checkAddressOk') : text('checkBranchMissing'),
          action: toBranch('address'),
        };
      case 'public_phone':
        return {
          key,
          ok,
          title: text('checkPhone'),
          detail: ok ? written('publicPhone') || text('checkPhoneOk') : text('checkBranchMissing'),
          action: toBranch('publicPhone'),
        };
      case 'schedule':
        return {
          key,
          ok,
          title: text('checkSchedule'),
          detail: text(ok ? 'checkScheduleOk' : 'checkScheduleMissing'),
          action: (
            <Link to="/settings/scheduling/hours" className={TEXT_LINK}>
              {text('openHours')}
            </Link>
          ),
        };
    }
  });
  return (
    <Panel
      title={text('checksTitle')}
      caption={text('checksLeft', { count: rows.filter((r) => !r.ok).length })}
    >
      <CheckList rows={rows} />
    </Panel>
  );
}

function Notices({ page, published }: { page: PublicPage; published: boolean }) {
  const text = usePublicPageText();
  const { movedFrom, address } = page;
  const whole = (name: string) => ltr(`${name}${publicSiteSuffix(page.site)}`);
  return (
    <>
      {page.state === 'stopped' && (
        <Callout tone="info" title={text('stoppedTitle')}>
          {text('stoppedText')}
        </Callout>
      )}
      {movedFrom !== null && address !== null && (
        <Callout tone="info" title={text('movedTitle')}>
          {text('movedText', {
            address: whole(address),
            old: whole(movedFrom.address),
            date: dayDate(Date.parse(movedFrom.redirectsUntil)),
          })}
        </Callout>
      )}
      {published && page.state === 'published' && (
        <Callout tone="success" icon="check-circle" title={text('publishedTitle')}>
          {text('publishedText')}
        </Callout>
      )}
    </>
  );
}

function Whole({
  page,
  tenantId,
  clinicName,
}: {
  page: PublicPage;
  tenantId: string;
  clinicName: string;
}) {
  const locked = !useChangeable();
  const write = usePageWrite(tenantId);
  const name = useAddress('');
  const [published, setPublished] = useState(false);
  const onPublished = () => {
    setPublished(true);
  };
  const shared = { page, write, locked };
  const incomplete = page.checks.some((c) => !c.ok);
  return (
    <>
      <Notices page={page} published={published} />
      <RefusedNote why={write.refused} />
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-5 xl:col-span-2">
          {(page.state === 'never' || (page.state === 'stopped' && incomplete)) && (
            <BeforeCard page={page} tenantId={tenantId} />
          )}
          <AddressCard {...shared} name={name} onPublished={onPublished} />
          <DoctorsCard {...shared} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {page.state !== 'never' && <FiguresCard tenantId={tenantId} />}
          <PreviewCard
            page={page}
            tenantId={tenantId}
            clinicName={clinicName}
            // A refused name is not shown as if it were the page's.
            address={
              page.address ??
              (name.state === 'free' || name.state === 'unknown' ? name.address : '')
            }
          />
          {page.state === 'published' && <StopCard {...shared} />}
          {page.state === 'stopped' && <PublishAgainCard {...shared} onPublished={onPublished} />}
        </div>
      </div>
    </>
  );
}

export function PublicPagePage() {
  const text = usePublicPageText();
  const session = useSignedIn();
  const clinic = useClinicFacts(session);
  const tenantId = session?.tenantId ?? '';
  const allowed = session?.permissions.includes('public.page.manage') === true;
  const read = usePublicPage(tenantId, allowed);
  if (!session) return null;
  let body: ReactNode;
  if (!allowed) body = <Denied title={text('pageDeniedTitle')}>{text('pageDeniedText')}</Denied>;
  else if (read.data)
    body = <Whole page={read.data} tenantId={tenantId} clinicName={clinic.name ?? ''} />;
  else if (read.isError) body = <Failed retry={() => void read.refetch()} />;
  else body = <Loading />;
  return (
    <PublicFrame
      from={
        <Link key="settings" to="/settings">
          {text('settings')}
        </Link>
      }
      title={text('pageTitle')}
      text={text('pageText')}
      beside={read.data && <StateBadge state={read.data.state} />}
      tab="page"
      allowed={allowed}
    >
      {body}
    </PublicFrame>
  );
}
