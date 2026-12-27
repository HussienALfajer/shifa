// Merge two charts of one person (slice A-03-10), as the owner approved `A03Merge` on 2026-11-27
// (contract rows "Pick", "Preview", "Merge"; criteria 8, 34, 35): the owner (`patients.merge`)
// picks the other chart, compares (`GET /patients/:id/merge-preview`, ids only), chooses per
// field, and confirms with both file numbers; `POST /patients/:keepId/merge` sends the choices and
// both stamps. Refusals: 409 `patient_not_active` → «لا يُدمج ملف مؤرشف أو مدموج»; 409 `stale` →
// «لم يتم الدمج» with «تحميل الأحدث»; 404 → back to the chart. The page never reads the chart
// (each read is audited): the back link names the patient once the preview has.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  Icon,
  RecordHeader,
  SegmentedControl,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useUnsaved } from '../../branch-change/unsaved.ts';
import { errorFacts } from '../../client.ts';
import { isSupport } from '../../guard.ts';
import { useShell } from '../../providers.tsx';
import { holds, patientsKey, type SearchResult } from '../data.ts';
import { nationalPhone } from '../format.ts';
import { ageText, SEX_WORD, usePatientText } from '../text.ts';
import { MergeCompare } from './merge-compare.tsx';
import { mergeQuestion } from './merge-dropped.tsx';
import { MergePick } from './merge-pick.tsx';
import type { MergeField, MergePreview, MergeSide } from './merge-text.ts';

type Result = Awaited<ReturnType<typeof sendMerge>>;
type Done = NonNullable<Result['data']>;

class PreviewRefused extends Error {
  constructor(readonly status: number) {
    super('merge preview refused');
  }
}

async function sendMerge(
  shell: ReturnType<typeof useShell>['shell'],
  preview: MergePreview,
  choices: Partial<Record<MergeField, MergeSide>>,
) {
  return shell.api.POST('/patients/{id}/merge', {
    params: { path: { id: preview.keep.id } },
    body: {
      otherId: preview.other.id,
      choices: Object.fromEntries(
        preview.differences.map((d) => [d.field, choices[d.field] ?? 'keep']),
      ),
      expectedUpdatedAt: preview.expectedUpdatedAt,
    },
  });
}

export function MergePage() {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  const id = params['id'] ?? '';
  const session = useSignedIn();
  if (!session) return null;
  if (!holds(session, 'patients.merge') || isSupport(session)) {
    return <Navigate to="/patients/$id" params={{ id }} replace />;
  }
  return <Merge key={id} id={id} tenantId={session.tenantId ?? ''} />;
}

function Merge({ id, tenantId }: { id: string; tenantId: string }) {
  const text = usePatientText();
  const { shell } = useShell();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [other, setOther] = useState<string | null>(null);
  const [keep, setKeep] = useState<string | null>(null);
  const [choices, setChoices] = useState<Partial<Record<MergeField, MergeSide>>>({});
  const [refused, setRefused] = useState<number | null | 'any'>(null);
  const [failed, setFailed] = useState<'stale' | 'lost' | null>(null);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  /** The chart this merge folded in, from the preview it was sent with (review B2). */
  const [mergedNumber, setMergedNumber] = useState(0);
  // Chosen field by field over two charts: not to be lost by a change of branch without a question.
  useUnsaved({ unsaved: () => done === null && Object.keys(choices).length > 0 });

  const preview = useQuery({
    queryKey: [...patientsKey(tenantId), 'merge-preview', id, other, keep],
    queryFn: async () => {
      const { data, response } = await shell.api.GET('/patients/{id}/merge-preview', {
        params: {
          path: { id },
          query: { other: other ?? '', ...(keep === null ? {} : { keep }) },
        },
      });
      if (!data) throw new PreviewRefused(response.status);
      return data;
    },
    enabled: other !== null,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const data = other === null ? undefined : preview.data;
  const status = preview.error instanceof PreviewRefused ? preview.error.status : null;

  if (other !== null && status === 404) {
    return <Navigate to="/patients/$id" params={{ id }} replace />;
  }
  const notActive = refused !== null || (other !== null && status === 409);
  const comparing = data !== undefined && !notActive;
  const self = data === undefined ? undefined : data.keep.id === id ? data.keep : data.other;

  const back = (
    <div>
      <Link
        to="/patients/$id"
        params={{ id }}
        className="inline-flex items-center gap-1 text-data font-medium"
      >
        <Icon name="arrow-back" />
        {self ? text('chartBackNamed', { name: self.displayName }) : text('chartBack')}
      </Link>
    </div>
  );

  const step = done ? 'done' : comparing ? 'compare' : 'pick';
  const head = (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="m-0 text-heading-md leading-heading font-semibold">{text('mergeTitle')}</h1>
        <p className="m-0 text-data leading-body text-text-muted">
          {text(done ? 'mergeDoneLine' : 'mergeLine')}
        </p>
      </div>
      {!done && (
        <SegmentedControl
          aria-label={text('mergeSteps')}
          disabled
          value={step}
          items={[
            { value: 'pick', label: text('mergeStepPick') },
            { value: 'compare', label: text('mergeStepChoices') },
            { value: 'done', label: text('mergeStepDone') },
          ]}
        />
      )}
    </div>
  );

  if (done) {
    const keptNumber = done.fileNumber;
    // `mergedFileNumbers` is sorted by number, not by when: the one merged now is the preview's.
    const merged = mergedNumber;
    return (
      <AppFrame current="patients" title="" description="">
        {head}
        <Callout
          tone="success"
          icon="check-circle"
          title={text('mergeDoneTitle', { other: merged, keep: keptNumber })}
        >
          {text('mergeDoneText', { other: merged, keep: keptNumber })}
        </Callout>
        <RecordHeader
          title={done.displayName}
          idLabel={text('fileLabel')}
          idValue={String(keptNumber)}
          badges={[
            { label: text(SEX_WORD[done.sex]) },
            {
              label: ageText(text, done.birthDate, done.birthDateEstimated),
              ...(done.birthDateEstimated ? {} : { icon: 'calendar' as const }),
            },
          ]}
          facts={[
            { label: text('phone'), value: nationalPhone(done.contactPhone), kind: 'latin' },
            ...(done.secondPhone
              ? [
                  {
                    label: text('phone2'),
                    value: nationalPhone(done.secondPhone),
                    kind: 'latin' as const,
                  },
                ]
              : []),
            ...(done.previousFileNumber
              ? [
                  {
                    label: text('previous'),
                    value: done.previousFileNumber,
                    kind: 'latin' as const,
                  },
                ]
              : []),
            { label: text('mergedNumbers'), value: done.mergedFileNumbers.join('، ') },
          ]}
          meta={text('mergeDoneMeta', { other: merged })}
          actions={
            <Link
              to="/patients/$id"
              params={{ id: done.id }}
              className="inline-flex items-center gap-1 text-data font-semibold"
            >
              <Icon name="file-text" />
              {text('openFile', { number: keptNumber })}
            </Link>
          }
        />
      </AppFrame>
    );
  }

  const pickChart = (chosen: SearchResult) => {
    setRefused(null);
    setFailed(null);
    setKeep(null);
    setChoices({});
    setOther(chosen.id);
  };

  return (
    <AppFrame current="patients" title="" description="">
      {back}
      {head}
      {!comparing && (
        <MergePick
          id={id}
          onPick={pickChart}
          onRefused={(chosen) => {
            setOther(null);
            setRefused(chosen.fileNumber);
          }}
        />
      )}
      {notActive && (
        <Callout tone="danger" icon="archive" title={text('mergeNotActiveTitle')}>
          {typeof refused === 'number'
            ? text('mergeNotActiveText', { number: refused })
            : text('mergeNotActiveAny')}
        </Callout>
      )}
      {other !== null && !notActive && preview.isPending && (
        <SkeletonGroup label={text('mergeLoading')}>
          <SkeletonText lines={6} />
        </SkeletonGroup>
      )}
      {other !== null && preview.isError && status !== 409 && status !== 404 && (
        <Callout tone="danger" title={text('mergeFailedTitle')}>
          {text('mergeLostText')}
        </Callout>
      )}
      {comparing && (
        <>
          <MergeCompare
            preview={data}
            choices={choices}
            onChoice={(field, side) => {
              setChoices((now) => ({ ...now, [field]: side }));
            }}
            onKeep={(next) => {
              setChoices({});
              setFailed(null);
              setKeep(next);
            }}
          />
          {failed && (
            <Callout
              tone="danger"
              title={text('mergeFailedTitle')}
              action={
                failed === 'stale' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setFailed(null);
                      setChoices({});
                      void preview.refetch();
                    }}
                  >
                    {text('reloadLatest')}
                  </Button>
                )
              }
            >
              {text(failed === 'stale' ? 'mergeFailedText' : 'mergeLostText')}
            </Callout>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => void navigate({ to: '/patients/$id', params: { id } })}
            >
              {text('cancel')}
            </Button>
            <Button
              variant="danger"
              startIcon="users"
              onClick={() => {
                setAsking(true);
              }}
            >
              {text('mergeButton', { other: data.other.fileNumber, keep: data.keep.fileNumber })}
            </Button>
          </div>
          {asking && (
            <AlertDialog
              open
              onOpenChange={(open) => {
                if (!open) setAsking(false);
              }}
            >
              <AlertDialogContent
                tone="danger"
                title={text('mergeAsk', {
                  other: data.other.fileNumber,
                  keep: data.keep.fileNumber,
                })}
                description={mergeQuestion(text, data)}
              >
                <AlertDialogCancel>{text('back')}</AlertDialogCancel>
                <AlertDialogAction
                  variant="danger"
                  errorText={text('mergeLostText')}
                  onAction={async () => {
                    const { data: result, error } = await sendMerge(shell, data, choices);
                    if (result) {
                      setAsking(false);
                      setMergedNumber(data.other.fileNumber);
                      setDone(result);
                      // The count, recent list and both charts changed (review N2).
                      void queryClient.invalidateQueries({ queryKey: patientsKey(tenantId) });
                      return;
                    }
                    const code = errorFacts(error).code;
                    if (code === 'stale') {
                      setAsking(false);
                      setFailed('stale');
                      return;
                    }
                    if (code === 'patient_not_active') {
                      setAsking(false);
                      setRefused('any');
                      return;
                    }
                    if (code === 'not_found') {
                      setAsking(false);
                      void navigate({ to: '/patients/$id', params: { id }, replace: true });
                      return;
                    }
                    // A 5xx or a lost answer: the question stays open with its error.
                    throw new Error('merge failed');
                  }}
                >
                  {text('mergeConfirm')}
                </AlertDialogAction>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </>
      )}
    </AppFrame>
  );
}
