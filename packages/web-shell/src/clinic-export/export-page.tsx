// «تصدير بيانات العيادة» at `/settings/export` (slice A-12-06; drawing `A12Export`, approved
// 2026-12-24; spec A-12 criteria 31–42, 59, 60): an owner takes the clinic's whole record away. Not
// another member, whatever they are allowed; not a support session. For the owner of a suspended
// clinic it is the only page, in a shell of its own with nothing to go to but «خروج».
import {
  Button,
  Callout,
  Card,
  EmptyState,
  Icon,
  type IconName,
  Radio,
  RadioGroup,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { AppFrame } from '../account/app-frame.tsx';
import { useMyClinics, useSignedIn } from '../account/data.ts';
import { buttonLinkClass } from '../admin/button-link.tsx';
import { useOnline } from '../appointments/book/use-booking.ts';
import { clockTime } from '../auth/dates.ts';
import { useMyName } from '../auth/me.ts';
import { ChooserFrame } from '../chooser/chooser-frame.tsx';
import { Panel } from '../clinical/panel.tsx';
import { isExportOnly, isSupport } from '../guard.ts';
import { countText } from '../reporting/format.ts';
import type { SessionView } from '../session.ts';
import {
  Denied,
  type ExportJob,
  type ExportPage,
  mayExport,
  useExportPage,
  useSettleExport,
} from './data.ts';
import { JobCard, nameOf } from './job-card.tsx';
import { Before, Log } from './side.tsx';
import { StartDialog } from './start-dialog.tsx';
import { dayAndTime, sizeText, useExportText } from './text.ts';

const DAY_MS = 86_400_000;

export function ClinicExportPage() {
  const session = useSignedIn();
  if (!session) return null;
  // Another person or clinic begins a page of their own: no password crosses over.
  const key = `${session.userId}:${session.tenantId ?? session.sessionId}`;
  return isExportOnly(session) ? (
    <SuspendedShell key={key} session={session} />
  ) : (
    <InShell key={key} session={session} />
  );
}

function SuspendedShell({ session }: { session: SessionView }) {
  const text = useExportText();
  const clinics = useMyClinics(session).data?.clinics ?? [];
  const others = clinics.length > 1;
  // The session names no clinic while it is suspended: known when only one of theirs is.
  const [clinic, another] = clinics.filter((c) => c.exportOnly === true);
  return (
    <ChooserFrame
      name={useMyName(session.userId)}
      wide
      action={
        // The way back to a clinic that is open, for whoever has one.
        others && (
          <Link to="/choose" className={buttonLinkClass('ghost')}>
            {text('otherClinics')}
          </Link>
        )
      }
    >
      <Callout
        tone="warning"
        title={
          clinic === undefined || another !== undefined
            ? text('suspendedTitle')
            : text('suspendedTitleOf', { name: clinic.name })
        }
      >
        {text('suspendedText')}
      </Callout>
      <Head />
      <Loaded session={session} />
    </ChooserFrame>
  );
}

function InShell({ session }: { session: SessionView }) {
  const text = useExportText();
  const allowed = mayExport(session);
  return (
    <AppFrame current="settings" title="" description="">
      {allowed && (
        <div>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1 rounded-control text-data text-text-link outline-none hover:underline focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus"
          >
            <Icon name="arrow-back" size="sm" />
            {text('back')}
          </Link>
        </div>
      )}
      <Head />
      {allowed ? <Loaded session={session} /> : <Refused support={isSupport(session)} />}
    </AppFrame>
  );
}

function Head() {
  const text = useExportText();
  return (
    <div className="flex flex-col gap-1">
      <h1 className="m-0 text-heading-md leading-heading font-semibold">{text('title')}</h1>
      <p className="m-0 text-data leading-body text-text-muted">{text('text')}</p>
    </div>
  );
}

function Notice({
  icon,
  title,
  text,
  actions,
}: {
  icon: IconName;
  title: string;
  text: string;
  actions?: ReactNode;
}) {
  return (
    <Card className="p-(--shifa-card-padding)">
      <EmptyState icon={icon} headingLevel={2} title={title} description={text} actions={actions} />
    </Card>
  );
}

function Refused({ support }: { support: boolean }) {
  const text = useExportText();
  return (
    <Notice
      icon="eye-slash"
      title={text(support ? 'supportTitle' : 'deniedTitle')}
      text={text(support ? 'supportText' : 'deniedText')}
    />
  );
}

function Loaded({ session }: { session: SessionView }) {
  const text = useExportText();
  const online = useOnline();
  const page = useExportPage(session, true);
  const { data, error, isFetching, dataUpdatedAt, look } = page;
  const offline = !online && (
    <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
      {data ? text('offline', { time: clockTime(dataUpdatedAt) }) : text('offlineEmpty')}
    </Callout>
  );
  if (error instanceof Denied) return <Refused support={false} />;
  if (data)
    return (
      <>
        {offline}
        {error !== null && online && (
          <Callout
            tone="warning"
            title={text('notSeen', { time: clockTime(dataUpdatedAt) })}
            action={
              <Button size="sm" variant="secondary" loading={isFetching} onClick={look}>
                {text('retry')}
              </Button>
            }
          >
            {text('errorText')}
          </Callout>
        )}
        <Body session={session} page={data} online={online} look={look} />
      </>
    );
  if (offline) return offline;
  if (error !== null)
    return (
      <Notice
        icon="warning"
        title={text('errorTitle')}
        text={text('errorText')}
        actions={
          <Button variant="primary" onClick={look}>
            {text('retry')}
          </Button>
        }
      />
    );
  return (
    <Card className="p-(--shifa-card-padding)">
      <SkeletonGroup label={text('loading')}>
        <SkeletonText lines={8} />
      </SkeletonGroup>
    </Card>
  );
}

/** The last one, for a day after it failed or its parts went: why there is nothing to download. */
function lastEnded({ current, log }: ExportPage, now: number): ExportJob | null {
  const [last] = log;
  if (current !== null || last === undefined || last.endedAt === null) return null;
  return now - Date.parse(last.endedAt) < DAY_MS ? last : null;
}

function Body({
  session,
  page,
  online,
  look,
}: {
  session: SessionView;
  page: ExportPage;
  online: boolean;
  look: () => Promise<void>;
}) {
  const text = useExportText();
  const settle = useSettleExport(session);
  const { current, contents, nextAllowedAt } = page;
  const job = current ?? lastEnded(page, Date.now());
  const foreign = current?.state === 'ready' && !current.mine;
  // A made one keeps its parts for three days, and the next may begin on the second.
  const mayBegin = current === null || (current.state === 'ready' && nextAllowedAt === null);
  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
      <div className="flex min-w-0 flex-col gap-5 xl:col-span-2">
        {/* Of the next export: a made one says in the log what it holds. */}
        {mayBegin && !contents.clinical && (
          <Callout tone="info" title={text('clinicalTitle')}>
            {text(isExportOnly(session) ? 'clinicalTextSuspended' : 'clinicalText')}
          </Callout>
        )}
        {current === null && nextAllowedAt !== null && (
          <Callout tone="info" icon="clock" title={text('usedTitle')}>
            {text('usedText', dayAndTime(nextAllowedAt))}
          </Callout>
        )}
        {foreign && (
          <Callout
            tone="info"
            title={text('otherTitle', { name: nameOf(text, current.startedBy) })}
          >
            {text('otherText')}
          </Callout>
        )}
        {job !== null && (
          <JobCard
            key={job.id}
            owner={session.userId}
            job={job}
            online={online}
            exportOnly={isExportOnly(session)}
            look={look}
            onDone={settle}
          />
        )}
        {mayBegin && <Form page={page} online={online} settle={settle} />}
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        <Before />
        <Log log={page.log} />
      </div>
    </div>
  );
}

const HOLDS = [
  'contentsPatients',
  'contentsAppointments',
  'contentsBilling',
  'contentsCash',
  'contentsTeam',
  'contentsAudit',
  'contentsBooks',
  'contentsGuide',
] as const;

function Contents({ clinical }: { clinical: boolean }) {
  const text = useExportText();
  const items = [
    ...HOLDS.map((key) => ({ key, word: text(key), held: true })),
    {
      key: 'clinical',
      word: text(clinical ? 'contentsClinical' : 'contentsNoClinical'),
      held: clinical,
    },
  ];
  return (
    <Panel title={text('contentsTitle')}>
      <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 md:grid-cols-2">
        {items.map(({ key, word, held }) => (
          <li key={key} className="flex items-start gap-2 text-data leading-body">
            <span className={held ? 'text-status-success-fg' : 'text-status-danger-fg'}>
              <Icon name={held ? 'check' : 'x'} size="sm" />
            </span>
            {word}
          </li>
        ))}
      </ul>
      <p className="m-0 text-caption leading-body text-text-muted">{text('contentsNever')}</p>
    </Panel>
  );
}

function Form({
  page: { contents, estimate, nextAllowedAt },
  online,
  settle,
}: {
  page: ExportPage;
  online: boolean;
  settle: (job?: ExportJob) => Promise<void>;
}) {
  const text = useExportText();
  const [picked, setPicked] = useState<'with' | 'without'>('with');
  const [open, setOpen] = useState(false);
  const withFiles = contents.hasFiles && picked === 'with';
  const size = estimate[withFiles ? 'withFiles' : 'withoutFiles'];
  const named = (key: 'withFiles' | 'withoutFiles') => ({
    size: sizeText(text, estimate[key].bytes),
  });
  return (
    <>
      <Contents clinical={contents.clinical} />
      <Card className="gap-3 p-(--shifa-card-padding)">
        {contents.hasFiles ? (
          <RadioGroup
            label={text('filesLabel')}
            value={picked}
            onValueChange={(value) => {
              setPicked(value === 'without' ? 'without' : 'with');
            }}
          >
            <Radio
              value="with"
              description={text(
                contents.clinical ? 'filesWithText' : 'filesWithNoClinical',
                named('withFiles'),
              )}
            >
              {text('filesWith')}
            </Radio>
            <Radio value="without" description={text('filesWithoutText', named('withoutFiles'))}>
              {text('filesWithout')}
            </Radio>
          </RadioGroup>
        ) : (
          <p className="m-0 text-data leading-body">
            {text(contents.clinical ? 'filesNone' : 'filesNoneNoClinical')}
          </p>
        )}
        <p role="status" className="m-0 text-data leading-body font-medium tabular-nums">
          {text('expected', {
            count: size.parts,
            n: countText(size.parts),
            size: sizeText(text, size.bytes),
          })}
        </p>
      </Card>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="lg"
          variant="primary"
          disabled={!online || nextAllowedAt !== null}
          onClick={() => {
            setOpen(true);
          }}
        >
          {text('start')}
        </Button>
        <span className="text-caption leading-body text-text-muted">
          {nextAllowedAt === null
            ? text('startNote')
            : text('startFrom', dayAndTime(nextAllowedAt))}
        </span>
      </div>
      {open && (
        <StartDialog
          withFiles={withFiles}
          onStarted={async (job) => {
            setOpen(false);
            await settle(job);
          }}
          onStale={() => void settle()}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}
