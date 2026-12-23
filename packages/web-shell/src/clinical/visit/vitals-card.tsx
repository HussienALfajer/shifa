// «العلامات الحيوية» of the visit (slice A-07-12; `A07Visit`): the newest set as tiles, the earlier
// ones in one line each with their time and who took them, a new set and the correction of one
// while the visit is a draft (criterion 10).
import { Badge, Button } from '@shifa/ui';
import { useState } from 'react';
import type { Visit } from '../data.ts';
import { KeptRow } from '../device/kept-row.tsx';
import { useKeptRemoval } from '../device/removal.tsx';
import { useKeptWrites } from '../device/use-kept-writes.ts';
import { Nothing, Panel } from '../panel.tsx';
import { momentOn, useClinicalText } from '../text.ts';
import { lineOf, sentValues, type VitalsSet } from '../vitals/model.ts';
import { NamedValues } from '../vitals/named-values.tsx';
import { VitalsDialog, type VitalsTarget } from '../vitals/vitals-dialog.tsx';
import { VitalTiles } from './read-cards.tsx';

export function VitalsCard({
  tenantId,
  visit,
  online,
  around,
}: {
  tenantId: string;
  visit: Visit;
  online: boolean;
  /** Runs a write of this screen; when it answers true the visit is read again. */
  around: (write: () => Promise<boolean>) => Promise<boolean>;
}) {
  const text = useClinicalText();
  const kept = useKeptWrites(visit.id);
  const removal = useKeptRemoval();
  const [target, setTarget] = useState<VitalsTarget | null>(null);
  const [set, ...earlier] = visit.vitals;
  const may = visit.allowed.includes('add_vitals');
  const open = (correct: VitalsSet | null) => {
    setTarget({
      patient: visit.patient,
      visitId: visit.id,
      appointmentId: null,
      correct,
      earlier: set ? { set } : null,
      timeZone: visit.timeZone,
      openedAt: Date.now(),
    });
  };
  const correctOf = (one: VitalsSet) =>
    may && (
      <Button
        variant="ghost"
        size="sm"
        startIcon="pencil"
        disabled={!online}
        aria-label={text('vitalsCorrectOf', { time: momentOn(one.takenAt, visit) })}
        onClick={() => {
          open(one);
        }}
      >
        {text('vitalsCorrect')}
      </Button>
    );
  const late = (one: VitalsSet) =>
    one.syncedLate && <Badge tone="neutral">{text('vitalsLate')}</Badge>;
  return (
    <Panel
      data-testid="visit-vitals"
      title={text('vitals')}
      {...(set
        ? {
            caption: text('vitalsMeta', {
              name: set.recordedBy.name,
              time: momentOn(set.takenAt, visit),
              count: visit.vitals.length,
            }),
          }
        : {})}
      action={
        may && (
          <Button
            variant="secondary"
            size="sm"
            startIcon="heart-organ"
            disabled={!online && kept.device === null}
            onClick={() => {
              open(null);
            }}
          >
            {text(set ? 'vitalsNew' : 'vitalsRecord')}
          </Button>
        )
      }
    >
      {kept.vitals.length > 0 && (
        <ul aria-label={text('keptTray')} className="m-0 flex list-none flex-col p-0">
          {kept.vitals.map(({ id, body, problem }) => {
            const time = momentOn(body.takenAt, visit);
            const name = text('keptVitals', { time });
            return (
              <KeptRow
                key={id}
                name={name}
                problem={problem}
                onRetry={() => void kept.device?.retry(id)}
                onRemove={() => {
                  removal.ask(name, () => kept.device?.remove('write', id));
                }}
              >
                <NamedValues values={sentValues(body.values)} />
                <span className="text-caption leading-body text-text-muted">{time}</span>
              </KeptRow>
            );
          })}
        </ul>
      )}
      {set ? (
        <>
          <VitalTiles set={set} />
          {(may || set.syncedLate) && (
            <span className="flex flex-wrap items-center gap-2">
              {late(set)}
              {correctOf(set)}
            </span>
          )}
        </>
      ) : (
        kept.vitals.length === 0 && <Nothing>{text('vitalsNone')}</Nothing>
      )}
      {earlier.length > 0 && (
        <ul
          aria-label={text('vitalsEarlierSets')}
          className="m-0 flex list-none flex-col border-t border-border-default p-0 pt-2"
        >
          {earlier.map((one) => (
            <li key={one.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
              <span className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col">
                <bdi dir="ltr" className="text-data leading-body tabular-nums rtl:text-end">
                  {lineOf(one.values)}
                </bdi>
                <span className="text-caption leading-body text-text-muted">
                  {momentOn(one.takenAt, visit)} · {one.recordedBy.name}
                </span>
              </span>
              {late(one)}
              {correctOf(one)}
            </li>
          ))}
        </ul>
      )}
      {removal.question}
      {target !== null && (
        <VitalsDialog
          tenantId={tenantId}
          target={target}
          around={around}
          onClose={() => {
            setTarget(null);
          }}
        />
      )}
    </Panel>
  );
}
