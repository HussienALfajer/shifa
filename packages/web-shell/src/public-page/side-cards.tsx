// Beside the clinic's public page (slice A-11a-03; `A11PublicPage`, approved 2026-12-24; spec A-11a
// criteria 42, 43, 61): the visits as counts, the page as a patient reads it, and stopping it or
// publishing it again.
import { publicSiteSuffix } from '@shifa/contracts';
import { Button, DoctorCard, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { dayDate } from '../auth/dates.ts';
import { useBillingText } from '../billing/text.ts';
import { Panel } from '../clinical/panel.tsx';
import { useShell } from '../providers.tsx';
import { useBranchList } from '../team/data.ts';
import { isReady, TEXT_LINK } from './check-list.tsx';
import { Confirm } from './confirm.tsx';
import { type PageWrite, type PublicPage, useOnlineRules, usePageFigures } from './data.ts';
import { feeWords, joined, specialtyWord, titled, usePublicPageText } from './text.ts';

export function FiguresCard({ tenantId }: { tenantId: string }) {
  const text = usePublicPageText();
  const read = usePageFigures(tenantId);
  const figures = read.data;
  return (
    <Panel
      title={text('figuresTitle')}
      caption={
        figures?.since
          ? text('figuresSince', { date: dayDate(Date.parse(figures.since)) })
          : undefined
      }
    >
      {figures ? (
        <dl className="m-0 grid grid-cols-3 rounded-control border border-border-default">
          {(
            [
              ['figuresVisits', figures.visits],
              ['figuresBooked', figures.booked],
              ['figuresCancelled', figures.cancelledByPatient],
            ] as const
          ).map(([label, count]) => (
            <div
              key={label}
              className="flex min-w-0 flex-col justify-between gap-1 border-border-default px-3 py-3 not-first:border-s"
            >
              <dt className="text-caption leading-body text-text-muted">{text(label)}</dt>
              <dd className="m-0 text-heading-sm leading-heading font-semibold tabular-nums">
                {count.toLocaleString('en-US')}
              </dd>
            </div>
          ))}
        </dl>
      ) : read.isError ? (
        <div className="flex flex-wrap items-center gap-3 text-data leading-body">
          <span>{text('figuresFailed')}</span>
          <Button variant="secondary" size="sm" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        </div>
      ) : (
        <SkeletonGroup label={text('loading')}>
          <SkeletonText lines={2} />
        </SkeletonGroup>
      )}
    </Panel>
  );
}

/** The first doctor patients see, or would; the card itself is the public site's. */
export function PreviewCard({
  page,
  tenantId,
  clinicName,
  address,
}: {
  page: PublicPage;
  tenantId: string;
  clinicName: string;
  /** As it is, or as it is typed. */
  address: string;
}) {
  const text = usePublicPageText();
  const billing = useBillingText();
  const branches = useBranchList(tenantId).data?.active ?? [];
  // None ready: the page would show none either.
  const doctor = page.doctors.find((d) => d.listing.listed || isReady(d.listing));
  const rules = useOnlineRules(
    tenantId,
    branches.map((b) => b.id),
  ).data?.filter((r) => r.doctor.memberId === doctor?.memberId);
  const online = rules?.filter((r) => r.on) ?? [];
  const press =
    rules !== undefined && online.length === 0
      ? 'previewDetails'
      : online.length > 0 && online.every((r) => !r.modes.includes('slots'))
        ? 'previewNumber'
        : 'previewBook';
  const symbols = { SYP: billing('symbolSYP'), TRY: billing('symbolTRY') };
  const fee = doctor?.fee.shown;
  return (
    <Panel title={text('previewTitle')} caption={text('previewText')}>
      <div className="flex min-w-0 flex-col overflow-hidden rounded-surface border border-border-default bg-bg-app">
        <div className="bg-bg-surface-raised px-3 py-2 text-caption leading-body text-text-muted">
          <bdi dir="ltr" className="break-all">
            {`${address === '' ? '…' : address}${publicSiteSuffix(page.site)}`}
          </bdi>
        </div>
        <div className="flex flex-col gap-3 p-4">
          <strong className="text-data leading-body font-semibold">{clinicName}</strong>
          {doctor && (
            <DoctorCard
              name={titled(text, doctor.name)}
              specialty={doctor.specialty === null ? '' : specialtyWord(text, doctor.specialty)}
              verified={
                doctor.listing.checks.some((c) => c.key === 'verified' && c.ok)
                  ? text('verified')
                  : undefined
              }
              branch={
                doctor.branches.length === 0
                  ? undefined
                  : joined(
                      text,
                      doctor.branches.map((b) => b.name),
                    )
              }
              fee={
                fee?.kind === 'service' &&
                fee.name !== undefined &&
                fee.amount !== undefined &&
                fee.currency !== undefined
                  ? feeWords(
                      text,
                      { name: fee.name, amount: fee.amount, currency: fee.currency },
                      symbols,
                    )
                  : text('feeAtClinic')
              }
              action={
                <span className="text-data font-medium text-brand-primary">{text(press)}</span>
              }
            />
          )}
          {!doctor && (
            <p className="m-0 text-data leading-body text-text-muted">{text('previewNone')}</p>
          )}
        </div>
      </div>
      {/* The one way to a branch's place in a clinic of one branch, which has no branches page. */}
      {branches.map((b) => (
        <Link key={b.id} to="/branches/$id/place" params={{ id: b.id }} className={TEXT_LINK}>
          {text('placeOpenOf', { branch: b.name })}
        </Link>
      ))}
    </Panel>
  );
}

export function StopCard({
  page,
  write,
  locked,
}: {
  page: PublicPage;
  write: PageWrite;
  locked: boolean;
}) {
  const text = usePublicPageText();
  const { shell } = useShell();
  const [asking, setAsking] = useState(false);
  const stop = async () => {
    const result = await write.send('stop', [page.version], (commandId) =>
      shell.api.POST('/public-page/stop', { body: { commandId, expectVersion: page.version } }),
    );
    if (result.kind !== 'noAnswer') setAsking(false);
  };
  return (
    <Panel title={text('stopTitle')} caption={text('stopText')}>
      <div>
        <Button
          variant="secondary"
          disabled={locked || write.busy !== null}
          onClick={() => {
            write.clear();
            setAsking(true);
          }}
        >
          {text('stop')}
        </Button>
      </div>
      {asking && (
        <Confirm
          title={text('stopTitle')}
          action={text('stop')}
          danger
          busy={write.busy === 'stop'}
          refused={write.refused}
          onGo={() => void stop()}
          onClose={() => {
            setAsking(false);
            write.clear();
          }}
        >
          {page.onlineBookings === 0
            ? text('stopAskNone')
            : text('stopAskText', { count: page.onlineBookings })}
        </Confirm>
      )}
    </Panel>
  );
}

export function PublishAgainCard({
  page,
  write,
  locked,
  onPublished,
}: {
  page: PublicPage;
  write: PageWrite;
  locked: boolean;
  onPublished: () => void;
}) {
  const text = usePublicPageText();
  const { shell } = useShell();
  const missing = page.checks.some((c) => !c.ok);
  const publish = async () => {
    const result = await write.send('again', [page.version], (commandId) =>
      shell.api.POST('/public-page/publish', { body: { commandId, expectVersion: page.version } }),
    );
    if (result.kind === 'ok') onPublished();
  };
  return (
    <Panel title={text('publishAgain')} titleHidden>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          loading={write.busy === 'again'}
          disabled={locked || missing || write.busy !== null}
          onClick={() => void publish()}
        >
          {text('publishAgain')}
        </Button>
        {missing && (
          <span className="text-caption leading-body text-text-muted">{text('publishFirst')}</span>
        )}
      </div>
    </Panel>
  );
}
