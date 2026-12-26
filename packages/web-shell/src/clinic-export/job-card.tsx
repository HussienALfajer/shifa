// The export of now (slice A-12-06; drawing `A12Export`, states `wait`, `run`, `stop`, `ready`,
// `other`, `fail`, `gone`; spec A-12 criteria 36–40): its place, its steps, its parts, and what may
// still be done with it. The server says what is allowed; the page adds nothing to it.
import type { ClinicExportKey } from '@shifa/i18n';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Badge,
  type BadgeTone,
  Button,
  Callout,
  Icon,
  type IconName,
  PasswordInput,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { Panel } from '../clinical/panel.tsx';
import { useShell } from '../providers.tsx';
import { countText } from '../reporting/format.ts';
import { useOnce } from '../reporting/statements/dialog.tsx';
import { deleteExport, type ExportJob, type RestartProblem, restartExport } from './data.ts';
import { PartList, Progress } from './parts.tsx';
import { passwordProblem, saidAtOnce } from './password.ts';
import { passwordWords } from './start-dialog.tsx';
import { type ExportText, sizeText, useExportText, whenText } from './text.ts';

const LOOK = {
  waiting: { title: 'waitTitle', badge: 'waitBadge', tone: 'neutral', icon: 'clock' },
  running: { title: 'runTitle', badge: 'runBadge', tone: 'info', icon: 'clock' },
  stopped: { title: 'stoppedTitle', badge: 'stoppedBadge', tone: 'warning', icon: 'warning' },
  ready: { title: 'readyTitle', badge: 'readyBadge', tone: 'success', icon: 'check-circle' },
  failed: { title: 'failTitle', badge: 'failBadge', tone: 'danger', icon: 'warning' },
  deleted: { title: 'goneTitle', badge: 'goneBadge', tone: 'neutral', icon: 'clock' },
  expired: { title: 'goneTitle', badge: 'goneBadge', tone: 'neutral', icon: 'clock' },
} as const satisfies Record<
  ExportJob['state'],
  { title: ClinicExportKey; badge: ClinicExportKey; tone: BadgeTone; icon: IconName }
>;

export const nameOf = (text: ExportText, person: ExportJob['startedBy']): string =>
  person.name === '' ? text('someone') : person.name;

function facts(text: ExportText, job: ExportJob): string {
  const by = text('startedBy', {
    name: nameOf(text, job.startedBy),
    when: whenText(job.startedAt),
  });
  if (job.state === 'waiting') {
    const count = job.place ?? 0;
    return `${by} · ${text('waitPlace', { count, n: countText(count) })}`;
  }
  if (job.state === 'ready') {
    const count = job.parts.length;
    const size = sizeText(
      text,
      job.parts.reduce((sum, p) => sum + p.bytes, 0),
    );
    const until =
      job.expiresAt === null ? [] : [text('readyUntil', { when: whenText(job.expiresAt) })];
    return [by, text('readySize', { count, n: countText(count), size }), ...until].join(' · ');
  }
  if (job.state === 'stopped') return `${by} · ${text('stoppedText')}`;
  if (job.state === 'failed')
    return job.endedAt === null
      ? by
      : `${by} · ${text('logFailed', { when: whenText(job.endedAt) })}`;
  if (job.state === 'deleted' || job.state === 'expired') return text('goneText');
  return by;
}

const STEPS = [
  ['tables', 'stepTables'],
  ['books', 'stepBooks'],
  ['files', 'stepFiles'],
  ['seal', 'stepSeal'],
] as const;

function Steps({ job }: { job: ExportJob }) {
  const text = useExportText();
  const steps = STEPS.filter(([key]) => key !== 'files' || job.withFiles);
  const at = steps.findIndex(([key]) => key === job.step);
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {steps.map(([key, word], i) => {
        const now = i === at;
        const done = at > i;
        const named =
          now && job.total > 0
            ? text('stepOf', {
                step: text(word),
                done: countText(job.done),
                total: countText(job.total),
              })
            : text(word);
        return (
          <li
            key={key}
            className={`flex items-center gap-2 text-data leading-body tabular-nums ${done || now ? '' : 'text-text-muted'}`}
          >
            <span className={done ? 'text-status-success-fg' : ''}>
              <Icon name={done ? 'check-circle' : 'clock'} size="sm" />
            </span>
            <span className="flex-1">{named}</span>
            <span className="text-caption text-text-muted">
              {text(done ? 'stepDone' : now ? 'stepNow' : 'stepLater')}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const RESTART: Record<RestartProblem, ClinicExportKey> = {
  storage: 'startStorage',
  offline: 'failOffline',
  late: 'stoppedLate',
  running: 'restartRunning',
  forbidden: 'restartForbidden',
  easy: 'passwordEasyServer',
  refused: 'restartFailed',
};

/** «ابدأ من جديد»: from the beginning, and only its starter knows the password. */
function Restart({
  job,
  online,
  onDone,
}: {
  job: ExportJob;
  online: boolean;
  onDone: (job?: ExportJob) => Promise<void>;
}) {
  const text = useExportText();
  const { shell } = useShell();
  const { busy, once } = useOnce();
  const [password, setPassword] = useState('');
  const [left, setLeft] = useState(false);
  const [problem, setProblem] = useState<RestartProblem | null>(null);
  const wrong = passwordProblem(password);
  const said = password !== '' && wrong !== null && (left || saidAtOnce(wrong)) ? wrong : null;
  const restart = () =>
    once(async () => {
      setProblem(null);
      const answer = await restartExport(shell.api, job.id, password);
      if (answer.ok) {
        setPassword('');
        await onDone(answer.job);
        return;
      }
      setProblem(answer.problem);
      if (answer.problem !== 'storage' && answer.problem !== 'offline') await onDone();
    });
  return (
    <div className="flex flex-col gap-3">
      {problem !== null && (
        <Callout tone="warning" data-kind={problem}>
          {text(RESTART[problem])}
        </Callout>
      )}
      <PasswordInput
        label={text('stoppedPassword')}
        autoComplete="new-password"
        hint={text('stoppedHint')}
        error={said === null ? undefined : passwordWords(text, said)}
        value={password}
        onValueChange={setPassword}
        onBlur={() => {
          setLeft(true);
        }}
        disabled={busy}
      />
      <div>
        <Button
          variant="primary"
          loading={busy}
          disabled={!online || wrong !== null}
          onClick={restart}
        >
          {text('restart')}
        </Button>
      </div>
    </div>
  );
}

const END = {
  waiting: { button: 'stop', title: 'stopTitle', text: 'stopText', go: 'stopGo' },
  running: { button: 'stop', title: 'stopTitle', text: 'stopText', go: 'stopGo' },
  stopped: { button: 'cancelExport', title: 'stopTitle', text: 'stopText', go: 'cancelExport' },
  ready: { button: 'deleteNow', title: 'deleteTitle', text: 'deleteText', go: 'deleteGo' },
} as const;

/** Stop, cancel or delete: any owner may, and each asks first. */
function End({
  job,
  online,
  onDone,
}: {
  job: ExportJob;
  online: boolean;
  onDone: () => Promise<void>;
}) {
  const text = useExportText();
  const { shell } = useShell();
  const toast = useToast();
  const [asked, setAsked] = useState(false);
  const may = job.allowed.includes('delete') || job.allowed.includes('cancel');
  if (!may || !(job.state in END)) return null;
  const words = END[job.state as keyof typeof END];
  return (
    <>
      <div>
        <Button
          variant="secondary"
          {...(job.state === 'ready' ? { startIcon: 'trash' as const } : {})}
          disabled={!online}
          onClick={() => {
            setAsked(true);
          }}
        >
          {text(words.button)}
        </Button>
      </div>
      <AlertDialog open={asked} onOpenChange={setAsked}>
        <AlertDialogContent title={text(words.title)} description={text(words.text)} tone="danger">
          <AlertDialogCancel>{text('cancel')}</AlertDialogCancel>
          <AlertDialogAction
            errorText={text('deleteFailed')}
            onAction={async () => {
              const there = await deleteExport(shell.api, job.id);
              // Gone, or the session went to another suspended clinic of theirs: never a success.
              if (!there) toast.show({ type: 'info', title: text('deleteAbsent') });
              await onDone();
            }}
          >
            {text(words.go)}
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function JobCard({
  owner,
  job,
  online,
  exportOnly,
  look,
  onDone,
}: {
  owner: string;
  job: ExportJob;
  online: boolean;
  exportOnly: boolean;
  /** Reads it again, when the page looks no more by itself. */
  look: () => Promise<void>;
  onDone: (job?: ExportJob) => Promise<void>;
}) {
  const text = useExportText();
  const words = LOOK[job.state];
  const moving = job.state === 'waiting' || job.state === 'running';
  const share = job.progressPct / 100;
  return (
    <Panel
      data-testid="export-job"
      title={text(words.title)}
      caption={facts(text, job)}
      action={
        <Badge tone={words.tone} icon={words.icon}>
          {text(words.badge)}
        </Badge>
      }
    >
      {job.state === 'waiting' && <p className="m-0 text-data leading-body">{text('waitText')}</p>}
      {job.state === 'running' && (
        <>
          <p className="m-0 text-data leading-body">
            {text(exportOnly ? 'runTextSuspended' : 'runText')}
          </p>
          <Progress share={share} label={text('progress')} />
          <span className="text-caption leading-body text-text-muted tabular-nums">
            {text('progressPct', { n: String(job.progressPct) })}
          </span>
          <Steps job={job} />
        </>
      )}
      {job.state === 'stopped' &&
        (job.allowed.includes('restart') ? (
          <Restart job={job} online={online} onDone={onDone} />
        ) : (
          <p className="m-0 text-data leading-body">
            {text(job.mine ? 'stoppedLate' : 'stoppedOther')}
          </p>
        ))}
      {job.state === 'failed' && <p className="m-0 text-data leading-body">{text('failText')}</p>}
      {job.state === 'ready' && (
        <PartList
          owner={owner}
          job={job}
          online={online}
          exportOnly={exportOnly}
          onChange={() => onDone()}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <End job={job} online={online} onDone={() => onDone()} />
        {moving && (
          <Button variant="ghost" disabled={!online} onClick={look}>
            {text('refresh')}
          </Button>
        )}
      </div>
    </Panel>
  );
}
