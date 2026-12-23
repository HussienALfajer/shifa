// «المشكلات النشطة» beside a draft (slice A-07-12; `A07DiagnosisPicker`; spec A-07 criterion 13):
// the chart's problems, added by signing and never deleted; the doctor says when one was resolved.
import { DIAGNOSIS_RULES } from '@shifa/contracts';
import {
  Badge,
  Button,
  Callout,
  DatePicker,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Input,
  SkeletonGroup,
  SkeletonText,
  useToast,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { fullDate, todayIn } from '../../appointments/time.ts';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { Nothing, Panel } from '../panel.tsx';
import { SIDE_WORD, useClinicalText } from '../text.ts';
import { type StartRead, useStartChange } from './data.ts';
import { nameOf, type Problem } from './model.ts';

/** One active problem, beside a draft and on the chart's own card. */
export function ProblemLine({
  problem,
  badge,
  disabled,
  onResolve,
}: {
  problem: Problem;
  badge?: ReactNode;
  disabled: boolean;
  /** Null for who does not say when a problem was resolved. */
  onResolve: (() => void) | null;
}) {
  const text = useClinicalText();
  const { list, laterality, certainty } = problem.diagnosis;
  const name = nameOf(problem.diagnosis);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-default py-2 first:border-t-0">
      <span className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col gap-1">
        <strong className="text-data leading-body">{name}</strong>
        <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
          {list !== null && <bdi dir="ltr">{list.code}</bdi>}
          {laterality !== null && <span>{text(SIDE_WORD[laterality])}</span>}
          <span>{text('problemSince', { date: fullDate(problem.since) })}</span>
          {certainty === 'provisional' && (
            <Badge tone="neutral">{text('diagnosisProvisional')}</Badge>
          )}
        </span>
      </span>
      {badge}
      {onResolve !== null && (
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled}
          aria-label={text('problemResolveOf', { name })}
          onClick={onResolve}
        >
          {text('problemResolve')}
        </Button>
      )}
    </li>
  );
}

export function ProblemsCard({
  tenantId,
  patientId,
  timeZone,
  start,
  online,
}: {
  tenantId: string;
  patientId: string;
  timeZone: string;
  start: StartRead;
  online: boolean;
}) {
  const text = useClinicalText();
  const [asked, setAsked] = useState<Problem | null>(null);
  const problems = start.data?.problems;
  return (
    <Panel data-testid="visit-problems" title={text('problems')} caption={text('problemsText')}>
      {start.isPending && (
        <SkeletonGroup label={text('loading')}>
          <SkeletonText lines={2} />
        </SkeletonGroup>
      )}
      {start.isError && (
        <Callout
          tone="warning"
          action={
            <Button variant="secondary" size="sm" onClick={() => void start.refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('problemsFailed')}
        </Callout>
      )}
      {problems?.length === 0 && <Nothing>{text('problemsNone')}</Nothing>}
      {problems !== undefined && problems.length > 0 && (
        <ul className="m-0 flex list-none flex-col p-0">
          {problems.map((p) => (
            <ProblemLine
              key={p.id}
              problem={p}
              disabled={!online}
              onResolve={() => {
                setAsked(p);
              }}
            />
          ))}
        </ul>
      )}
      {asked !== null && (
        <ResolveDialog
          tenantId={tenantId}
          patientId={patientId}
          problem={asked}
          today={todayIn(timeZone)}
          onStale={() => void start.refetch()}
          onClose={() => {
            setAsked(null);
          }}
        />
      )}
    </Panel>
  );
}

/** «حُلّت»: the date and why. Beside a draft here, and on the chart's own card. */
export function ResolveDialog({
  tenantId,
  patientId,
  problem,
  today,
  onResolved,
  onStale,
  onClose,
}: {
  tenantId: string;
  patientId: string;
  problem: Problem;
  today: string;
  /** For a screen that shows more than the picker's start read, which is changed here. */
  onResolved?: () => void;
  /** The problem is not as the card shows it: read once more what is on the chart. */
  onStale: () => void;
  onClose: () => void;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const { shell } = useShell();
  const online = useOnline();
  const change = useStartChange(tenantId, patientId);
  const [on, setOn] = useState<string | null>(today);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const name = nameOf(problem.diagnosis);

  const save = async () => {
    if (on === null) return;
    setBusy(true);
    setFailure(null);
    const said = note.trim();
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/problems/{id}/resolve', {
        params: { path: { id: problem.id } },
        body: { expectVersion: problem.version, on, ...(said === '' ? {} : { note: said }) },
      }),
    );
    setBusy(false);
    if (result.kind === 'ok') {
      change((s) => ({ ...s, problems: s.problems.filter((p) => p.id !== problem.id) }));
      toast.show({
        type: 'success',
        title: text('problemResolved', { name }),
        description: text('problemResolvedText', { date: fullDate(on) }),
      });
      onResolved?.();
      onClose();
    } else if (result.kind === 'noAnswer') setFailure(text('diagnosisLostText'));
    else {
      setFailure(text(result.status === 400 ? 'problemResolveRefused' : 'problemResolveStale'));
      if (result.status === 409 || result.status === 404) onStale();
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        title={text('problemResolveOf', { name })}
        description={text('problemResolveText')}
      >
        <div className="flex flex-col gap-4">
          {failure !== null && (
            <Callout tone="danger" title={text('problemResolveFailedTitle')}>
              {failure}
            </Callout>
          )}
          <DatePicker
            label={text('problemResolveOn')}
            required
            value={on}
            min={problem.since}
            max={today}
            maxMessage={text('problemResolveOnMax')}
            disabled={busy}
            onValueChange={(value) => {
              setOn(value);
              setFailure(null);
            }}
            {...(on === null ? { error: text('problemResolveOnMissing') } : {})}
          />
          <Input
            label={text('problemResolveNote')}
            hint={text('problemResolveNoteHint')}
            value={note}
            maxLength={DIAGNOSIS_RULES.resolveNoteMax}
            disabled={busy}
            onValueChange={setNote}
          />
        </div>
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          <Button
            variant="primary"
            startIcon="check"
            loading={busy}
            disabled={!online || on === null}
            onClick={() => save()}
          >
            {text('problemResolve')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
