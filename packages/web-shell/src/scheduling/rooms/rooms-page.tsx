// «الغرف والكراسي» (slice A-04-08 part 2; `A04Rooms` rows "List", "Add, rename", "Order",
// "Archive, restore"; criterion 2; gaps 33–35; improvement 35): a branch's rooms, chairs and
// devices by order (their order is the calendar's room columns), with the branch select and each
// branch's count, active or archived; the arrows reorder (`order_changed` reads them again); add
// and rename in a form; archive asks first with the bookings that will need moving and the types
// that need the room, then says how many went to «مواعيد تحتاج نقلاً»; restore. A support session
// reads. States: list, otherBranch, archivedShown, none, add, nameTaken, rename, archiveAsk,
// archived, support, loading, error.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  RecordList,
  SegmentedControl,
  Select,
} from '@shifa/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useActiveClinic } from '../../account/data.ts';
import { useBelowDesktop } from '../../auth/media.ts';
import { useShell } from '../../providers.tsx';
import { schedulingKey } from '../data.ts';
import { todayIn } from '../format.ts';
import { SchedulingFrame, type SchedulingPlace } from '../frame.tsx';
import { FailureNotice, NeedsMovingLink } from '../notices.tsx';
import { type Failure, send } from '../outcome.ts';
import { roomsKey, useRooms, useZoneOf } from '../setup-data.ts';
import { useSchedulingText } from '../text.ts';
import { moveRoom, orderBody, type Room } from './room-draft.ts';
import { RoomForm } from './room-form.tsx';
import { roomRow } from './room-rows.ts';

type Notice =
  | { kind: 'saved'; room: Room; added: boolean }
  | { kind: 'archived'; room: Room }
  | { kind: 'restored'; room: Room }
  | { kind: 'orderChanged' }
  | { kind: 'changed' }
  | { kind: 'restoreTaken'; name: string }
  | { kind: 'failure'; failure: Failure };

function Rooms({ place }: { place: SchedulingPlace }) {
  const text = useSchedulingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const stack = useBelowDesktop();
  const clinic = useActiveClinic(place.session);
  const zoneOf = useZoneOf(place.tenantId);
  const [branchId, setBranchId] = useState(place.branchId);
  const [archived, setArchived] = useState(false);
  const list = useRooms(place.tenantId, branchId, archived);
  const [open, setOpen] = useState<{ editing: Room | null } | null>(null);
  const [asking, setAsking] = useState<Room | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const moving = useRef(false);
  const readOnly = place.access.readOnly;
  const timeZone = zoneOf(branchId);
  const today = todayIn(timeZone);
  const branches = clinic?.branches ?? [];
  const branchName = branches.find((b) => b.id === branchId)?.name ?? place.branchName;
  const counts = list.data?.countsByBranch ?? [];
  const countOf = (id: string) => counts.find((c) => c.branchId === id);
  const items = list.data?.items ?? [];
  const reload = () => {
    void queryClient.invalidateQueries({ queryKey: roomsKey(place.tenantId) });
  };
  const preview = useQuery({
    queryKey: [...schedulingKey(place.tenantId), 'room-archive-preview', asking?.id ?? ''],
    queryFn: async () => {
      const { data } = await shell.api.GET('/scheduling/rooms/{id}/archive-preview', {
        params: { path: { id: asking?.id ?? '' } },
      });
      if (!data) throw new Error('the room archive preview failed');
      return data;
    },
    enabled: asking !== null,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  async function move(room: Room, by: -1 | 1) {
    // One move at a time: a second press before the list is read again would repeat the first.
    if (moving.current) return;
    moving.current = true;
    setNotice(null);
    const ids = moveRoom(
      items.map((r) => r.id),
      room.id,
      by,
    );
    const result = await send(() =>
      shell.api.PUT('/scheduling/rooms/order', { body: orderBody(branchId, ids) }),
    );
    await queryClient
      .invalidateQueries({ queryKey: roomsKey(place.tenantId) })
      .catch(() => undefined);
    moving.current = false;
    if (result.ok) return;
    const f = result.failure;
    setNotice(
      f.kind === 'refused' && f.code === 'order_changed'
        ? { kind: 'orderChanged' }
        : { kind: 'failure', failure: f },
    );
  }

  async function flip(room: Room, to: 'archive' | 'restore') {
    setAsking(null);
    setOpen(null);
    setNotice(null);
    const path =
      to === 'archive' ? '/scheduling/rooms/{id}/archive' : '/scheduling/rooms/{id}/restore';
    const result = await send(() =>
      shell.api.POST(path, {
        params: { path: { id: room.id } },
        body: { expectedUpdatedAt: room.updatedAt },
      }),
    );
    reload();
    if (result.ok) {
      setNotice({ kind: to === 'archive' ? 'archived' : 'restored', room: result.data });
      return;
    }
    const f = result.failure;
    if (f.kind === 'refused' && (f.code === 'already_archived' || f.code === 'not_archived')) {
      setNotice({ kind: 'changed' });
    } else if (f.kind === 'refused' && f.code === 'name_taken') {
      setNotice({ kind: 'restoreTaken', name: f.existingName ?? room.name });
    } else setNotice({ kind: 'failure', failure: f });
  }

  const rows = items.map((r, i) =>
    roomRow(r, i, items.length, {
      text,
      today,
      timeZone,
      stack,
      canEdit: !readOnly,
      onMove: (x, by) => void move(x, by),
      onEdit: (x) => {
        setNotice(null);
        setOpen({ editing: x });
      },
      onArchive: (x) => {
        setNotice(null);
        setAsking(x);
      },
      onRestore: (x) => void flip(x, 'restore'),
    }),
  );
  const moved = notice?.kind === 'archived' ? (notice.room.movedToNeedsMoving ?? 0) : 0;
  const editingAt = open?.editing ? items.findIndex((r) => r.id === open.editing?.id) : -1;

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
            {text('addAction')}
          </Button>
        </div>
      )}
      {notice?.kind === 'saved' && (
        <Callout tone="success" icon="check-circle" data-notice="room-saved">
          {text(notice.added ? 'roomAddedTitle' : 'roomSavedTitle', { name: notice.room.name })}
        </Callout>
      )}
      {notice?.kind === 'restored' && (
        <Callout tone="success" icon="check-circle" data-notice="room-restored">
          {text('roomRestoredTitle', { name: notice.room.name })}
        </Callout>
      )}
      {notice?.kind === 'archived' && (
        <Callout
          tone="success"
          icon="archive"
          data-notice="room-archived"
          title={text('roomArchivedTitle', { name: notice.room.name })}
          action={moved > 0 && <NeedsMovingLink count={moved} />}
        >
          {text('roomArchivedMoved', { count: moved })}
        </Callout>
      )}
      {notice?.kind === 'orderChanged' && (
        <Callout tone="warning" title={text('orderChangedTitle')} data-notice="order-changed">
          {text('orderChangedText')}
        </Callout>
      )}
      {notice?.kind === 'changed' && (
        <Callout tone="warning" title={text('changedTitle')} data-notice="changed">
          {text('changedText')}
        </Callout>
      )}
      {notice?.kind === 'restoreTaken' && (
        <Callout tone="danger" data-notice="restore-taken">
          {text('restoreTaken', { name: notice.name })}
        </Callout>
      )}
      {notice?.kind === 'failure' && (
        <FailureNotice failure={notice.failure} onReload={reload} timeZone={timeZone} />
      )}
      {list.isError ? (
        <Callout
          tone="danger"
          title={text('roomsLoadFailed')}
          action={
            <Button size="sm" variant="secondary" onClick={() => void list.refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('loadFailedText')}
        </Callout>
      ) : (
        <>
          <h2 className="sr-only">{text('roomsTitle')}</h2>
          <div className="flex flex-wrap items-end gap-3">
            {branches.length > 1 && (
              <Select
                className="w-(--shifa-width-60)"
                label={text('branch')}
                value={branchId}
                items={branches.map((b) => ({
                  value: b.id,
                  label: `${b.name} (${String(countOf(b.id)?.active ?? 0)})`,
                }))}
                onValueChange={(v) => {
                  if (v === null) return;
                  setNotice(null);
                  setBranchId(v);
                }}
              />
            )}
            <SegmentedControl
              aria-label={text('state')}
              value={archived ? 'archived' : 'active'}
              items={[
                { value: 'active', label: text('stateActivePlain') },
                {
                  value: 'archived',
                  label: text('stateArchived', { count: countOf(branchId)?.archived ?? 0 }),
                },
              ]}
              onValueChange={(v) => {
                setArchived(v === 'archived');
              }}
            />
          </div>
          <RecordList
            aria-label={text('roomsTitle')}
            layout={stack ? 'stack' : 'table'}
            titleHeader={text('fieldName')}
            columns={[
              { header: text('roomsColTypes'), weight: 1.2 },
              { header: text('day'), weight: 0.8 },
            ]}
            items={rows}
            loading={list.isPending}
            loadingRows={4}
            empty={{
              title: text('roomsNoneTitle'),
              description: text('roomsNoneText'),
              icon: 'house',
            }}
            footer={
              items.length === 0
                ? undefined
                : archived
                  ? text('roomsArchivedFoot')
                  : text('roomsFoot')
            }
          />
        </>
      )}
      <p className="m-0 text-caption text-text-muted">{text('roomsRule')}</p>
      {open && (
        <RoomForm
          key={open.editing?.id ?? 'new'}
          branchId={branchId}
          branchName={branchName}
          timeZone={timeZone}
          editing={open.editing}
          first={editingAt === 0}
          last={editingAt === items.length - 1}
          onMove={(room, by) => {
            setOpen(null);
            void move(room, by);
          }}
          onArchive={(room) => {
            setOpen(null);
            setAsking(room);
          }}
          onClose={() => {
            setOpen(null);
          }}
          onReload={() => {
            setOpen(null);
            reload();
          }}
          onSaved={(room, added) => {
            setOpen(null);
            setNotice({ kind: 'saved', room, added });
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
            description={
              preview.data
                ? [
                    text('roomArchiveMoved', { count: preview.data.futureCount }),
                    preview.data.typeNames.length > 0
                      ? text('roomArchiveTypes', { names: preview.data.typeNames.join('، ') })
                      : '',
                    text('roomArchiveNever'),
                  ]
                    .filter((x) => x !== '')
                    .join(' ')
                : text(preview.isError ? 'roomArchiveFailed' : 'roomArchiveLoading')
            }
          >
            <AlertDialogCancel>{text('back')}</AlertDialogCancel>
            {/* Archived only once the bookings and types it touches are shown (review N2). */}
            {preview.data !== undefined && (
              <AlertDialogAction variant="primary" onAction={() => flip(asking, 'archive')}>
                {text('archiveAction')}
              </AlertDialogAction>
            )}
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}

/** With several branches the select names the branch; one branch is named here. */
function Subtitle({ place }: { place: SchedulingPlace }) {
  const text = useSchedulingText();
  const clinic = useActiveClinic(place.session);
  return (clinic?.branches.length ?? 1) > 1
    ? text('roomsLineAny')
    : text('roomsLine', { branch: place.branchName });
}

export function RoomsPage() {
  const text = useSchedulingText();
  return (
    <SchedulingFrame
      tab="rooms"
      own={false}
      title={() => text('roomsTitle')}
      subtitle={(place) => <Subtitle place={place} />}
    >
      {(place) => <Rooms place={place} />}
    </SchedulingFrame>
  );
}
