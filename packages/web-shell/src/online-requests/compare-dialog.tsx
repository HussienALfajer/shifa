// «هل هما الشخص نفسه؟» (slice A-11a-05; `A11Requests` state `similar`; spec A-11a criteria 11 and 24):
// the chart an online booking made beside the clinic's chart like it, what matches marked by an icon
// and a word too, then «ضُمّ» or «شخصان مختلفان». Opened from the requests, an appointment and a chart;
// the read is logged as both charts opened, so it runs only once this is open.
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  Icon,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { useOnline } from '../appointments/book/use-booking.ts';
import { useCommand } from '../messaging/data.ts';
import { holds } from '../patients/data.ts';
import { nationalPhone, shortDate } from '../patients/format.ts';
import { ageText, SEX_WORD, usePatientText } from '../patients/text.ts';
import { useShell } from '../providers.tsx';
import { type ComparedChart, type SimilarCharts, useReread, useSimilar } from './data.ts';
import { ltr, useRequestText } from './text.ts';

export type ComparedOutcome =
  | { kind: 'joined'; fileNumber: number; patientId: string; appointmentIds: string[] }
  | { kind: 'kept' };

interface Row {
  key: string;
  label: string;
  value: string;
  same: boolean;
}

function ChartColumn({ title, rows }: { title: string; rows: readonly Row[] }) {
  const text = useRequestText();
  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-1 flex-col gap-3 rounded-control border border-border-default bg-bg-surface-raised p-4"
    >
      <h3 className="m-0 text-data leading-body font-semibold">{title}</h3>
      <dl className="m-0 flex flex-col gap-2 text-data leading-body">
        {rows.map((row) => (
          <div key={row.key} className="flex gap-3">
            <dt className="min-w-(--shifa-width-14) shrink-0 text-text-muted">{row.label}</dt>
            <dd className={row.same ? 'm-0 min-w-0 font-medium' : 'm-0 min-w-0'}>
              <span className="wrap-anywhere">{row.value}</span>
              {row.same && (
                <span className="ms-2 inline-flex align-middle text-status-warning-fg">
                  <Icon name="check" size="sm" />
                  <span className="sr-only">{text('same')}</span>
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Compared({ charts }: { charts: SimilarCharts }) {
  const text = useRequestText();
  const words = usePatientText();
  const { online, existing } = charts;
  const rowsOf = (chart: ComparedChart, other: ComparedChart): Row[] => {
    const row = (key: string, label: string, value: string, same: boolean) => ({
      key,
      label,
      value,
      same,
    });
    return [
      row(
        'name',
        text('rowName'),
        chart.name ?? text('hidden'),
        chart.name !== null && chart.name === other.name,
      ),
      row(
        'age',
        text('rowAge'),
        ageText(words, chart.birthDate, chart.birthDateEstimated),
        chart.birthDate === other.birthDate,
      ),
      row(
        'phone',
        text('rowPhone'),
        chart.phone === null ? text('hidden') : ltr(nationalPhone(chart.phone)),
        chart.phone !== null && chart.phone === other.phone,
      ),
      row('sex', text('rowSex'), words(SEX_WORD[chart.sex]), chart.sex === other.sex),
    ];
  };
  return (
    <div className="flex flex-wrap items-stretch gap-3 max-md:flex-col">
      <ChartColumn title={text('compareOnline')} rows={rowsOf(online, existing)} />
      <ChartColumn
        title={text('compareExisting', { number: existing.fileNumber })}
        rows={[
          ...rowsOf(existing, online),
          {
            key: 'visit',
            label: text('rowLastVisit'),
            value: existing.lastVisitAt === null ? text('never') : shortDate(existing.lastVisitAt),
            same: false,
          },
          {
            key: 'absences',
            label: text('rowNoShows'),
            value: text('absences', { count: existing.noShows }),
            same: false,
          },
        ]}
      />
    </div>
  );
}

/** Why the two could not be joined: what the member does next. */
function refusalWords(code: string) {
  if (code === 'network') return 'joinLost' as const;
  if (code === 'has_visit') return 'joinVisit' as const;
  if (code === 'limit_reached') return 'joinSameDay' as const;
  if (code === 'branch_not_held') return 'joinBranch' as const;
  if (code === 'stale') return 'joinStale' as const;
  return 'joinRefused' as const;
}

export function CompareDialog({
  tenantId,
  patientId,
  onClose,
  onDone,
}: {
  tenantId: string;
  /** The chart the online booking made. */
  patientId: string;
  onClose: () => void;
  onDone: (outcome: ComparedOutcome) => void;
}) {
  const text = useRequestText();
  const { shell } = useShell();
  const session = useSignedIn();
  const online = useOnline();
  const read = useSimilar(tenantId, patientId);
  const reread = useReread(tenantId);
  const { busy, send } = useCommand();
  const [pressed, setPressed] = useState<'join' | 'keep' | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const charts = read.data;
  const path = { params: { path: { patientId } } };

  const failed = async (code: string) => {
    if (code === 'busy') return;
    setRefused(code);
    if (code === 'stale' || code === 'not_found') await read.refetch();
    if (code !== 'network') await reread();
  };
  const join = async ({ existing, version }: SimilarCharts) => {
    setPressed('join');
    const outcome = await send(
      (commandId) =>
        shell.api.POST('/booking/online-patients/{patientId}/join', {
          ...path,
          body: { commandId, intoPatientId: existing.patientId, expectVersion: version },
        }),
      `join ${String(version)}`,
    );
    if (outcome.kind === 'refused') return failed(outcome.code);
    await reread();
    onDone({
      kind: 'joined',
      fileNumber: existing.fileNumber,
      patientId: outcome.data.patientId,
      appointmentIds: outcome.data.appointments.map((a) => a.id),
    });
  };
  const keep = async ({ version }: SimilarCharts) => {
    setPressed('keep');
    const outcome = await send(
      async (commandId) => {
        const { error, response } = await shell.api.POST(
          '/booking/online-patients/{patientId}/keep',
          { ...path, body: { commandId, expectVersion: version } },
        );
        return { data: response.ok ? true : undefined, error, response };
      },
      `keep ${String(version)}`,
    );
    if (outcome.kind === 'refused') return failed(outcome.code);
    await reread();
    onDone({ kind: 'kept' });
  };

  let body: ReactNode = (
    <SkeletonGroup label={text('loading')}>
      <SkeletonText lines={6} />
    </SkeletonGroup>
  );
  if (charts === null) {
    body = (
      <Callout tone="info" icon="user" title={text('compareGoneTitle')}>
        {text('compareGoneText')}
      </Callout>
    );
  } else if (charts !== undefined) {
    body = (
      <>
        <Compared charts={charts} />
        <p className="m-0 text-caption leading-body text-text-muted">{text('compareNote')}</p>
        {refused !== null && (
          <Callout
            tone={refused === 'network' || refused === 'stale' ? 'warning' : 'danger'}
            {...(refused === 'network' ? { icon: 'wifi-slash' as const } : {})}
            data-testid="compare-refused"
            data-code={refused}
            action={
              refused === 'has_visit' && holds(session, 'patients.merge') ? (
                <Link
                  to="/patients/$id/merge"
                  params={{ id: charts.existing.patientId }}
                  className="text-data font-medium text-brand-primary"
                >
                  {text('joinVisitLink')}
                </Link>
              ) : undefined
            }
          >
            {text(refusalWords(refused))}
          </Callout>
        )}
        <DialogActions>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            {text('later')}
          </Button>
          <Button
            disabled={!online || (busy && pressed !== 'keep')}
            loading={busy && pressed === 'keep'}
            onClick={() => void keep(charts)}
          >
            {text('keep')}
          </Button>
          <Button
            variant="primary"
            disabled={!online || (busy && pressed !== 'join')}
            loading={busy && pressed === 'join'}
            onClick={() => void join(charts)}
          >
            {text('join', { number: charts.existing.fileNumber })}
          </Button>
        </DialogActions>
      </>
    );
  } else if (read.isError) {
    body = (
      <Callout
        tone="danger"
        title={text('compareFailedTitle')}
        action={
          <Button size="sm" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      >
        {text('compareFailedText')}
      </Callout>
    );
  }
  const name = charts?.online.name ?? null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        title={text('compareTitle')}
        description={
          charts
            ? name === null
              ? text('compareAboutHidden')
              : text('compareAbout', { name })
            : undefined
        }
        closeLabel={text('close')}
      >
        {body}
      </DialogContent>
    </Dialog>
  );
}
