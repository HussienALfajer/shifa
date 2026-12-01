// «أنواع المواعيد» (slice A-04-08 part 2; `A04Types` rows "Cards", "Starter sets", "Archive,
// restore"; criteria 3, 21; gaps 29, 32; improvements 31–33): the clinic's types as cards drawn as
// their calendar block, active or archived («الفعّالة (6)», «المؤرشفة (1)»); a clinic with none
// starts from a specialty's starter set (`types_exist` reads the list again); archive asks first
// (booked appointments keep the type, nothing moves) and can be undone; restore. A support session
// reads. States: list, archivedShown, none, add, edit, limit, nameTaken, archiveAsk, archived,
// support, loading, error.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  EmptyState,
  SegmentedControl,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useActiveClinic } from '../../account/data.ts';
import { useShell } from '../../providers.tsx';
import { todayIn } from '../format.ts';
import { SchedulingFrame, type SchedulingPlace } from '../frame.tsx';
import { FailureNotice } from '../notices.tsx';
import { type Failure, send } from '../outcome.ts';
import { type AppointmentType, typesKey, useTypes, useZoneOf } from '../setup-data.ts';
import { type SchedulingText, useSchedulingText } from '../text.ts';
import { TypeCard } from './type-card.tsx';
import { TypeForm } from './type-form.tsx';

type StarterSet = 'general' | 'dental' | 'orthopedics';
const STARTERS = [
  { set: 'general', title: 'starterGeneral', list: 'starterGeneralText' },
  { set: 'dental', title: 'starterDental', list: 'starterDentalText' },
  { set: 'orthopedics', title: 'starterOrthopedics', list: 'starterOrthopedicsText' },
] as const;

type Notice =
  | { kind: 'saved'; type: AppointmentType; added: boolean }
  | { kind: 'archived'; type: AppointmentType }
  | { kind: 'restored'; type: AppointmentType }
  | { kind: 'starter'; set: StarterSet }
  | { kind: 'typesExist' }
  | { kind: 'changed' }
  | { kind: 'restoreTaken'; name: string }
  | { kind: 'failure'; failure: Failure };

function NoticeView({
  notice,
  text,
  timeZone,
  onReload,
  onUndo,
}: {
  notice: Notice;
  text: SchedulingText;
  timeZone: string;
  onReload: () => void;
  onUndo: (t: AppointmentType) => void;
}) {
  switch (notice.kind) {
    case 'saved':
      return (
        <Callout
          tone="success"
          icon="check-circle"
          data-notice="type-saved"
          title={text(notice.added ? 'typeAddedTitle' : 'typeSavedTitle', {
            name: notice.type.name,
          })}
        >
          {notice.added
            ? text('typeAddedText')
            : text('typeSavedText', { count: notice.type.futureCount })}
        </Callout>
      );
    case 'archived':
      return (
        <Callout
          tone="success"
          icon="archive"
          data-notice="type-archived"
          title={text('typeArchivedTitle', { name: notice.type.name })}
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                onUndo(notice.type);
              }}
            >
              {text('undoArchive')}
            </Button>
          }
        >
          {text('typeArchivedText')}
        </Callout>
      );
    case 'restored':
      return (
        <Callout tone="success" icon="check-circle" data-notice="type-restored">
          {text('typeRestoredTitle', { name: notice.type.name })}
        </Callout>
      );
    case 'starter':
      return (
        <Callout
          tone="success"
          icon="check-circle"
          data-notice="starter"
          title={text('starterAddedTitle', {
            set: text(STARTERS.find((s) => s.set === notice.set)?.title ?? 'starterGeneral'),
          })}
        >
          {text('starterAddedText')}
        </Callout>
      );
    case 'typesExist':
      return (
        <Callout tone="warning" title={text('typesExistTitle')} data-notice="types-exist">
          {text('typesExistText')}
        </Callout>
      );
    case 'changed':
      return (
        <Callout tone="warning" title={text('changedTitle')} data-notice="changed">
          {text('changedText')}
        </Callout>
      );
    case 'restoreTaken':
      return (
        <Callout tone="danger" data-notice="restore-taken">
          {text('restoreTaken', { name: notice.name })}
        </Callout>
      );
    case 'failure':
      return <FailureNotice failure={notice.failure} onReload={onReload} timeZone={timeZone} />;
  }
}

function Types({ place }: { place: SchedulingPlace }) {
  const text = useSchedulingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const clinic = useActiveClinic(place.session);
  const zoneOf = useZoneOf(place.tenantId);
  const [archived, setArchived] = useState(false);
  const active = useTypes(place.tenantId, false);
  const old = useTypes(place.tenantId, true, archived);
  const list = archived ? old : active;
  const [open, setOpen] = useState<{ editing: AppointmentType | null } | null>(null);
  const [asking, setAsking] = useState<AppointmentType | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const describe = useId();
  const timeZone = zoneOf(place.branchId);
  const today = todayIn(timeZone);
  const readOnly = place.access.readOnly;
  const branches = clinic?.branches ?? [];
  const branchNames = new Map(branches.map((b) => [b.id, b.name]));
  const reload = () => {
    void queryClient.invalidateQueries({ queryKey: typesKey(place.tenantId) });
  };

  /** A write that answers the type: archive or restore. */
  async function flip(t: AppointmentType, to: 'archive' | 'restore') {
    setAsking(null);
    setNotice(null);
    const path =
      to === 'archive'
        ? '/scheduling/appointment-types/{id}/archive'
        : '/scheduling/appointment-types/{id}/restore';
    const result = await send(() =>
      shell.api.POST(path, {
        params: { path: { id: t.id } },
        body: { expectedUpdatedAt: t.updatedAt },
      }),
    );
    reload();
    if (result.ok) {
      setNotice(
        to === 'archive'
          ? { kind: 'archived', type: result.data }
          : { kind: 'restored', type: result.data },
      );
      return;
    }
    const f = result.failure;
    if (f.kind === 'refused' && (f.code === 'already_archived' || f.code === 'not_archived')) {
      setNotice({ kind: 'changed' });
    } else if (f.kind === 'refused' && f.code === 'name_taken') {
      setNotice({ kind: 'restoreTaken', name: f.existingName ?? t.name });
    } else setNotice({ kind: 'failure', failure: f });
  }

  async function starter(set: StarterSet) {
    setNotice(null);
    setBusy(set);
    const result = await send(() =>
      shell.api.POST('/scheduling/appointment-types/starter', { body: { set } }),
    );
    setBusy(null);
    reload();
    if (result.ok) setNotice({ kind: 'starter', set });
    else if (result.failure.kind === 'refused' && result.failure.code === 'types_exist') {
      setNotice({ kind: 'typesExist' });
    } else setNotice({ kind: 'failure', failure: result.failure });
  }

  const counts = active.data?.counts ?? { active: 0, archived: 0 };
  const items = list.data?.items ?? [];
  const none = !archived && active.data !== undefined && counts.active + counts.archived === 0;
  const colourCounts: Partial<Record<AppointmentType['colour'], number>> = {};
  for (const t of active.data?.items ?? [])
    colourCounts[t.colour] = (colourCounts[t.colour] ?? 0) + 1;

  return (
    <>
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            startIcon="plus"
            onClick={() => {
              setNotice(null);
              setOpen({ editing: null });
            }}
          >
            {text('typeAdd')}
          </Button>
        </div>
      )}
      {notice && (
        <NoticeView
          notice={notice}
          text={text}
          timeZone={timeZone}
          onReload={reload}
          onUndo={(t) => void flip(t, 'restore')}
        />
      )}
      {list.isError ? (
        <Callout
          tone="danger"
          title={text('typesLoadFailed')}
          action={
            <Button size="sm" variant="secondary" onClick={() => void list.refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('loadFailedText')}
        </Callout>
      ) : list.isPending ? (
        <SkeletonGroup label={text('typesLoading')}>
          <SkeletonText lines={6} />
        </SkeletonGroup>
      ) : none ? (
        <section className="flex flex-col gap-4 rounded-surface border border-border-default bg-bg-surface p-(--shifa-card-padding)">
          <EmptyState
            icon="calendar-plus"
            headingLevel={2}
            title={text('typesNoneTitle')}
            description={text('typesNoneText')}
          />
          {!readOnly && (
            <div className="flex flex-col gap-2">
              <h3 className="m-0 text-heading-xs font-semibold">{text('starterTitle')}</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {STARTERS.map((s) => (
                  <div
                    key={s.set}
                    className="flex flex-col items-start gap-2 rounded-control border border-border-default p-3"
                  >
                    <Button
                      variant="secondary"
                      loading={busy === s.set}
                      aria-describedby={`${describe}-${s.set}`}
                      onClick={() => void starter(s.set)}
                    >
                      {text(s.title)}
                    </Button>
                    <span id={`${describe}-${s.set}`} className="text-caption text-text-muted">
                      {text(s.list)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        <>
          <SegmentedControl
            aria-label={text('state')}
            value={archived ? 'archived' : 'active'}
            items={[
              { value: 'active', label: text('stateActive', { count: counts.active }) },
              { value: 'archived', label: text('stateArchived', { count: counts.archived }) },
            ]}
            onValueChange={(v) => {
              setArchived(v === 'archived');
            }}
          />
          <h2 className="sr-only">{text('typesTitle')}</h2>
          <div
            role="list"
            aria-label={text('typesTitle')}
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {items.map((t) => (
              <TypeCard
                key={t.id}
                type={t}
                ctx={{
                  text,
                  today,
                  timeZone,
                  branchNames,
                  canEdit: !readOnly,
                  onEdit: (x) => {
                    setNotice(null);
                    setOpen({ editing: x });
                  },
                  onArchive: (x) => {
                    setNotice(null);
                    setAsking(x);
                  },
                  onRestore: (x) => void flip(x, 'restore'),
                }}
              />
            ))}
          </div>
          <p className="m-0 text-caption text-text-muted">
            {archived ? text('typesArchivedFoot') : text('typesFoot')}
          </p>
        </>
      )}
      {open && (
        <TypeForm
          tenantId={place.tenantId}
          branchIds={branches.map((b) => b.id)}
          branchNames={branchNames}
          timeZone={timeZone}
          editing={open.editing}
          colourCounts={colourCounts}
          onClose={() => {
            setOpen(null);
          }}
          onReload={() => {
            setOpen(null);
            reload();
          }}
          onSaved={(type, added) => {
            setOpen(null);
            setNotice({ kind: 'saved', type, added });
            reload();
          }}
        />
      )}
      {asking && (
        <AlertDialog
          open
          onOpenChange={(o) => {
            if (!o) setAsking(null);
          }}
        >
          <AlertDialogContent
            tone="info"
            title={text('archiveAsk', { name: asking.name })}
            description={text('typeArchiveText', { count: asking.futureCount })}
          >
            <AlertDialogCancel>{text('back')}</AlertDialogCancel>
            <AlertDialogAction variant="primary" onAction={() => flip(asking, 'archive')}>
              {text('archiveAction')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}

export function TypesPage() {
  const text = useSchedulingText();
  return (
    <SchedulingFrame
      tab="types"
      own={false}
      title={() => text('typesTitle')}
      subtitle={() => text('typesLine')}
    >
      {(place) => <Types place={place} />}
    </SchedulingFrame>
  );
}
