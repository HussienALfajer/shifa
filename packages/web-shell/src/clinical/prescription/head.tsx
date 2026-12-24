// The top of the prescription (slice A-08-06; `A08Prescription`): whose it is, every alert of the chart in
// sight while drugs are written, and whether the draft is saved. The save state is told aloud only
// when something is wrong.
import { Button, cn, Icon, type IconName, RecordHeader } from '@shifa/ui';
import { useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { AlertChips } from '../alerts.tsx';
import type { Visit } from '../data.ts';
import type { KeptOnDevice } from '../device/use-open-page.ts';
import { HistoryEditor } from '../history/editor.tsx';
import { CARDS } from '../history/model.ts';
import { useHistoryWrites } from '../history/use-history-writes.ts';
import { ageOfHead, momentOn, useClinicalText } from '../text.ts';
import type { PrescriptionPage } from './data.ts';
import type { DraftView } from './draft-saver.ts';
import { useRxText } from './text.ts';

export function RxHeader({ page }: { page: PrescriptionPage }) {
  const text = useRxText();
  const clinical = useClinicalText();
  const { patient, lastWeight } = page;
  const age = ageOfHead(clinical, patient);
  return (
    <>
      <h1 className="sr-only">{text('rx')}</h1>
      <RecordHeader
        title={patient.displayName}
        idLabel={clinical('fileLabel')}
        idValue={String(patient.fileNumber)}
        compact
        badges={[
          { label: clinical(patient.sex === 'female' ? 'sexFemale' : 'sexMale') },
          patient.age.estimated
            ? { label: age, tip: clinical('ageAboutTip') }
            : { label: age, icon: 'calendar' },
          ...(lastWeight === null
            ? []
            : [{ label: text('weightBadge', { value: lastWeight.value }) }]),
        ]}
      />
    </>
  );
}

interface Mark {
  icon: IconName;
  words: string;
  look: string;
  aloud: boolean;
}

function useMark({ visit, view, writing, online, kept }: SaveFacts): Mark {
  const text = useRxText();
  const { state } = view;
  const good = 'text-status-success-fg';
  const plain = 'text-text-muted';
  const wary = 'text-status-warning-fg';
  const bad = 'text-status-danger-fg';
  if (state.kind === 'refused')
    return { icon: 'warning', words: text('saveRefused'), look: bad, aloud: true };
  if (!writing) return { icon: 'eye', words: text('saveReading'), look: plain, aloud: false };
  if (state.kind === 'stale')
    return { icon: 'warning', words: text('saveStale'), look: bad, aloud: true };
  if (state.kind === 'incomplete')
    return { icon: 'pencil', words: text('saveIncomplete'), look: wary, aloud: false };
  if (state.kind === 'saved') {
    const time = { time: momentOn(state.at, visit) };
    if (!online)
      return {
        icon: 'wifi-slash',
        words: text('saveSavedOffline', time),
        look: wary,
        aloud: true,
      };
    if (view.lines.length === 0 && view.advice.trim() === '')
      return { icon: 'pencil', words: text('saveItself'), look: plain, aloud: false };
    return { icon: 'cloud-check', words: text('saveSaved', time), look: good, aloud: false };
  }
  const at = kept.at();
  if (!online)
    return {
      icon: 'wifi-slash',
      words:
        at === null
          ? text('saveOffline')
          : text('saveKept', { time: momentOn(new Date(at).toISOString(), visit) }),
      look: wary,
      aloud: true,
    };
  if (state.kind === 'waiting')
    return {
      icon: 'warning',
      words: text(at === null ? 'saveWaiting' : 'saveKeptWaiting'),
      look: wary,
      aloud: true,
    };
  return { icon: 'clock', words: text('saveSaving'), look: plain, aloud: false };
}

interface SaveFacts {
  visit: Visit;
  view: DraftView;
  writing: boolean;
  online: boolean;
  kept: KeptOnDevice;
}

/** «سجّل الحساسية الآن»: without leaving the prescription; then everything is checked again. */
function RecordAllergy({
  tenantId,
  patientId,
  onChanged,
}: {
  tenantId: string;
  patientId: string;
  onChanged: () => void;
}) {
  const text = useRxText();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const writes = useHistoryWrites({
    tenantId,
    patientId,
    onChanged,
    reread: () => Promise.resolve(),
  });
  const card = CARDS.find((c) => c.id === 'allergy');
  if (card === undefined) return null;
  return (
    <>
      <Button
        size="sm"
        startIcon="plus"
        disabled={!online}
        onClick={() => {
          setOpen(true);
        }}
      >
        {text('recordAllergy')}
      </Button>
      {open && (
        <HistoryEditor
          tenantId={tenantId}
          card={card}
          item={null}
          noKnownAllergy={false}
          writes={writes}
          quiet
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

export function AlertsAndSave({
  tenantId,
  page,
  onChanged,
  ...facts
}: SaveFacts & {
  tenantId: string;
  page: PrescriptionPage;
  /** An allergy was recorded: the draft and its check are read again. */
  onChanged: () => void;
}) {
  const clinical = useClinicalText();
  const { view, writing } = facts;
  const mark = useMark(facts);
  return (
    <div className="sticky top-0 z-1 -mx-4 flex flex-wrap items-center gap-3 bg-bg-app px-4 py-2">
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-wrap items-center gap-2">
        <span aria-hidden="true" className="text-caption font-medium text-text-muted">
          {clinical('alertsLabel')}
        </span>
        <AlertChips alerts={page.alerts} />
        {writing && view.summary.allergyState === 'not_recorded' && (
          <RecordAllergy tenantId={tenantId} patientId={page.patient.id} onChanged={onChanged} />
        )}
      </div>
      <span
        data-testid="save-state"
        data-state={view.state.kind}
        className={cn('inline-flex items-center gap-2 text-data leading-body', mark.look)}
      >
        <Icon name={mark.icon} />
        {mark.words}
      </span>
      <span role="status" className="sr-only">
        {mark.aloud ? mark.words : ''}
      </span>
    </div>
  );
}
