// Where the registration form opens (slice A-03-09; criterion 31): the wide Drawer (550 px) over
// the page on a desktop or tablet, a full page on a phone. It reads the clinic's fields and
// doctors, starts each form fresh (a new id, a new draft), and after a registration shows the
// saved chart with its file number, «فتح الملف», «تسجيل آخر» and «فرد آخر من العائلة»
// (criterion 30; improvement 3). An edit goes back to the chart with the answer.
import {
  Button,
  Callout,
  Drawer,
  DrawerActions,
  DrawerContent,
  IconButton,
  RecordHeader,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useId, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOpenedOnPhone } from '../../auth/media.ts';
import { holds, type PatientChart, patientsKey, useDoctors, useFormFields } from '../data.ts';
import { ageText, RELATION_OF_HOLDER, SEX_WORD, usePatientText } from '../text.ts';
import { blankDraft, draftOf, type NameParts, withDefaults } from './draft.ts';
import { PatientForm, type Saved } from './patient-form.tsx';

export { splitName } from './draft.ts';

export type FormTarget =
  | { kind: 'new'; name?: NameParts; phone?: string }
  | { kind: 'edit'; chart: PatientChart };

/** The drawer on a wide screen, the whole page on a phone; both named for the tests and journeys. */
function Frame({
  phone,
  title,
  description,
  onClose,
  children,
}: {
  phone: boolean;
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const text = usePatientText();
  const titleId = useId();
  if (phone) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="patient-form"
        className="fixed inset-0 z-20 flex flex-col overflow-auto bg-bg-surface font-ui text-text-default"
      >
        <div className="flex items-start gap-2 border-b border-border-default px-4 py-3">
          <IconButton
            icon="arrow-back"
            label={text('backToPatients')}
            variant="ghost"
            onClick={onClose}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <h2 id={titleId} className="m-0 text-heading-sm leading-heading font-semibold">
              {title}
            </h2>
            <p className="m-0 text-caption leading-body text-text-muted">{description}</p>
          </div>
        </div>
        <div className="flex flex-1 flex-col px-4 pt-4 pb-6">{children}</div>
      </div>
    );
  }
  return (
    <Drawer
      open
      side="end"
      size="wide"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent
        data-testid="patient-form"
        title={title}
        description={description}
        closeLabel={text('close')}
      >
        {children}
      </DrawerContent>
    </Drawer>
  );
}

function SavedView({
  chart,
  onAnother,
  onFamily,
  onOpen,
}: {
  chart: PatientChart;
  onAnother: () => void;
  onFamily: () => void;
  onOpen: () => void;
}) {
  const text = usePatientText();
  const branch = chart.registeredBranch?.name;
  const relation = chart.relation === null ? null : text(RELATION_OF_HOLDER[chart.relation]);
  const where = branch === undefined ? text('savedNow') : text('savedNowIn', { branch });
  return (
    <div className="flex flex-col gap-4">
      <Callout
        tone="success"
        icon="check-circle"
        title={text('savedTitle', { number: chart.fileNumber })}
      >
        {text('savedText')}
      </Callout>
      <RecordHeader
        compact
        title={chart.displayName}
        idLabel={text('fileLabel')}
        idValue={String(chart.fileNumber)}
        badges={[
          { label: text(SEX_WORD[chart.sex]) },
          { label: ageText(text, chart.birthDate, chart.birthDateEstimated), icon: 'calendar' },
        ]}
        meta={relation === null ? where : `${relation} · ${where}`}
      />
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="ghost" startIcon="users" onClick={onFamily}>
          {text('anotherOfFamily')}
        </Button>
        <Button variant="secondary" startIcon="plus" onClick={onAnother}>
          {text('registerAnother')}
        </Button>
        <Button variant="primary" startIcon="file-text" onClick={onOpen}>
          {text('openChart')}
        </Button>
      </div>
    </div>
  );
}

export function PatientFormHost({
  target,
  onTarget,
  onClose,
  onOpenChart,
  onEdited,
  onReload,
  onGone,
}: {
  target: FormTarget;
  onTarget: (next: FormTarget) => void;
  onClose: () => void;
  onOpenChart: (id: string) => void;
  /** An edit saved: the chart's new summary. */
  onEdited?: (chart: PatientChart) => void;
  /** A stale edit: read the chart again (the form starts again from it). */
  onReload?: () => void;
  /** The chart was archived, merged or hidden meanwhile. */
  onGone?: () => void;
}) {
  const text = usePatientText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const queryClient = useQueryClient();
  const phone = useOpenedOnPhone();
  const fields = useFormFields(tenantId);
  const doctors = useDoctors(tenantId, holds(session, 'patients.manage'));
  const [saved, setSaved] = useState<PatientChart | null>(null);
  const [round, setRound] = useState(0);
  const editing = target.kind === 'edit' ? target.chart : null;
  const restart = (next: FormTarget) => {
    setSaved(null);
    setRound((r) => r + 1);
    onTarget(next);
  };
  const done = ({ kind, chart }: Saved) => {
    // The count, the recent list and the read log; never the chart on screen: reading it again
    // writes another audited opening the member did not ask for (review B2).
    void queryClient.invalidateQueries({
      queryKey: patientsKey(tenantId),
      predicate: (query) => query.queryKey[3] !== 'chart',
    });
    if (kind === 'updated') onEdited?.(chart);
    else setSaved(chart);
  };
  const ready = fields.isFetched || fields.isError;
  const start = editing
    ? draftOf(editing)
    : withDefaults(
        blankDraft(
          target.kind === 'new' ? target.name : undefined,
          target.kind === 'new' ? target.phone : undefined,
        ),
        fields.data ?? [],
      );
  const title = editing ? text('editTitle') : text('newTitle');
  const description = editing ? text('editSub', { name: editing.displayName }) : text('newSub');
  return (
    <Frame phone={phone} title={title} description={description} onClose={onClose}>
      {saved !== null ? (
        <SavedView
          chart={saved}
          onAnother={() => {
            restart({ kind: 'new' });
          }}
          onFamily={() => {
            restart({ kind: 'new', phone: saved.contactPhone });
          }}
          onOpen={() => {
            onOpenChart(saved.id);
          }}
        />
      ) : ready ? (
        <PatientForm
          key={`${String(round)}-${editing?.updatedAt ?? ''}`}
          start={start}
          editing={editing}
          fields={fields.data ?? []}
          doctors={doctors.data}
          doctorsFailed={doctors.isError}
          onSaved={done}
          onOpenChart={onOpenChart}
          onCancel={onClose}
          onReload={() => onReload?.()}
          onGone={() => {
            onClose();
            onGone?.();
          }}
          onFieldsStale={() => {
            void fields.refetch();
          }}
          footer={(actions) =>
            phone ? (
              <div className="sticky bottom-0 -mx-4 -mb-6 mt-auto flex flex-wrap items-center gap-3 border-t border-border-default bg-bg-surface px-4 py-3">
                {actions}
              </div>
            ) : (
              <DrawerActions className="items-center">{actions}</DrawerActions>
            )
          }
        />
      ) : (
        <SkeletonGroup label={text('formLoading')}>
          <SkeletonText lines={8} />
        </SkeletonGroup>
      )}
    </Frame>
  );
}
