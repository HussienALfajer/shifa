// «تقرير جديد» at `/patients/:id/reports/new` (slice A-08-07; `A08Report` states `choose`, `noPerm`;
// spec A-08 criterion 19): which of the three to write, from a visit (`?visit=`, its id alone) or
// from the chart. Choosing goes on with one's open draft of that kind there, or begins it.

import type { ReportsKey } from '@shifa/i18n';
import { Button, Callout, Card, Icon } from '@shifa/ui';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { type ReactNode, useRef, useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useShell } from '../../providers.tsx';
import { RecordDenied, useAlerts } from '../chart/data.ts';
import { writesNotes } from '../data.ts';
import { Whole } from '../whole.tsx';
import { startReport } from './data.ts';
import { BackLink, ReportHead, ReportLoading } from './head.tsx';
import type { ReportKind } from './model.ts';
import { KINDS, useReportText } from './text.ts';

const ID = /^[0-9a-f-]{36}$/i;

function problemOf(status: number, code: string): ReportsKey {
  if (code === 'patient_archived' || code === 'patient_merged') return 'startArchived';
  if (status === 403) return 'startDenied';
  return status === 404 ? 'startMissing' : 'startFailed';
}

function Choose({ patientId, visitId }: { patientId: string; visitId: string | null }) {
  const text = useReportText();
  const online = useOnline();
  const navigate = useNavigate();
  const { shell } = useShell();
  const [busy, setBusy] = useState<ReportKind | null>(null);
  const [problem, setProblem] = useState<ReportsKey | null>(null);
  // Pressed again after a lost answer it is the same one, never a second.
  const commands = useRef(new Map<ReportKind, string>());
  const start = async (kind: ReportKind) => {
    const commandId = commands.current.get(kind) ?? crypto.randomUUID();
    commands.current.set(kind, commandId);
    setBusy(kind);
    setProblem(null);
    const result = await startReport(shell.api, patientId, {
      commandId,
      kind,
      ...(visitId === null ? {} : { visitId }),
    });
    if (result.kind === 'ok')
      await navigate({
        to: '/patients/$id/reports/$reportId',
        params: { id: result.value.patientId, reportId: result.value.id },
      });
    else if (result.kind === 'noAnswer') setProblem('startFailed');
    else {
      commands.current.delete(kind);
      setProblem(problemOf(result.status, result.code));
    }
    setBusy(null);
  };
  return (
    <Card>
      <section data-testid="report-kinds" className="flex flex-col gap-4 p-(--shifa-card-padding)">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-heading-sm leading-heading font-semibold">
            {text('chooseTitle')}
          </h1>
          <p className="m-0 text-caption leading-body text-text-muted">{text('chooseText')}</p>
        </div>
        {!online && <Callout tone="warning">{text('startOffline')}</Callout>}
        {problem !== null && <Callout tone="danger">{text(problem)}</Callout>}
        <div className="grid gap-3 md:grid-cols-3">
          {KINDS.map(({ kind, icon, word, what }) => (
            <Button
              key={kind}
              variant="secondary"
              loading={busy === kind}
              disabled={!online || busy !== null}
              className="h-auto min-w-0 justify-start py-4 text-start whitespace-normal"
              onClick={() => void start(kind)}
            >
              <span className="flex min-w-0 flex-col items-start gap-2">
                <Icon name={icon} size="md" />
                <span className="text-data leading-heading font-semibold">{text(word)}</span>
                <span className="text-caption leading-body font-regular text-text-muted">
                  {text(what)}
                </span>
              </span>
            </Button>
          ))}
        </div>
      </section>
    </Card>
  );
}

function OnePatient({ id, visitId }: { id: string; visitId: string | null }) {
  const text = useReportText();
  const session = useSignedIn();
  const writes = writesNotes(session);
  const read = useAlerts(session?.tenantId ?? '', id, writes);
  let body: ReactNode;
  if (session !== undefined && !writes)
    body = (
      <Whole
        icon="eye-slash"
        title={text('deniedTitle')}
        text={text('deniedText', { sex: 'male' })}
        action={<BackLink patientId={id} visitId={visitId} />}
      />
    );
  else if (read.data !== undefined)
    body = (
      <div className="flex flex-col gap-5">
        <ReportHead
          patient={read.data.patient}
          alerts={read.data.alerts}
          visitId={visitId}
          title={text('newReport')}
        />
        <Choose patientId={id} visitId={visitId} />
      </div>
    );
  else if (read.error instanceof RecordDenied)
    body = (
      <Whole
        icon="eye-slash"
        title={text('missingTitle')}
        text={text('startMissing')}
        action={undefined}
      />
    );
  else if (read.isError)
    body = (
      <Whole
        icon="warning"
        title={text('failedTitle')}
        text={text('failedText')}
        action={
          <Button variant="primary" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  else body = <ReportLoading />;
  return (
    <AppFrame current="patients" title="" description="">
      {body}
    </AppFrame>
  );
}

export function NewReportPage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const search: Record<string, unknown> = useSearch({ strict: false });
  const id = params['id'] ?? '';
  const visit = search['visit'];
  const visitId = typeof visit === 'string' && ID.test(visit) ? visit : null;
  return <OnePatient key={`${id}:${visitId ?? ''}`} id={id} visitId={visitId} />;
}
