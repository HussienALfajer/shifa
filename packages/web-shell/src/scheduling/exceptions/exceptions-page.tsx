// «الإجازات والاستثناءات» and «إجازاتي» (slice A-04-08 part 1; `A04Exceptions` rows "List" and
// "Edit, remove"; criteria 6, 26, 27, 30; gaps 24–28; improvements 28–30): «إجازة», «فترة
// إضافية», «إغلاق الفرع» (with `schedules.manage`) and «غياب طارئ اليوم»; the upcoming or past
// items in pages of 50 with the kind and doctor filters; edit and remove (the removal asks first
// and says what left «مواعيد تحتاج نقلاً»). «إجازاتي» lists the doctor's own leave and extra shifts
// and the branch's closures read only. States: list, past, none, own, saved, removeAsk, removed,
// loading, error, support read only.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  Pagination,
  RecordList,
  SegmentedControl,
  Select,
} from '@shifa/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useBelowDesktop } from '../../auth/media.ts';
import { useShell } from '../../providers.tsx';
import {
  type ExceptionFilter,
  type ExceptionKind,
  exceptionsKey,
  type ScheduleException,
  schedulingKey,
  useExceptions,
  useScheduleDoctors,
} from '../data.ts';
import { clockIn, todayIn } from '../format.ts';
import { SchedulingFrame, type SchedulingPlace } from '../frame.tsx';
import { FailureNotice, NeedsMovingLink } from '../notices.tsx';
import { type Failure, send } from '../outcome.ts';
import { useSchedulingText, zoneCity } from '../text.ts';
import { draftFrom, type ExceptionDraft, emergencyDraft, newDraft } from './exception-draft.ts';
import { ExceptionForm } from './exception-form.tsx';
import { KIND_LOOK, rowOf, whenText, whoText } from './exception-rows.ts';

const PAGE = 50;

type Open = { draft: ExceptionDraft; editing: ScheduleException | null } | null;
type Notice =
  | { kind: 'saved'; item: ScheduleException; edited: boolean }
  | { kind: 'removed'; item: ScheduleException }
  | { kind: 'failure'; failure: Failure };

function useDoctors(place: SchedulingPlace) {
  const { shell } = useShell();
  const all = useScheduleDoctors(place.tenantId, place.branchId, !place.own);
  const self = useQuery({
    queryKey: [...schedulingKey(place.tenantId), 'self', place.branchId],
    queryFn: async () => {
      const { data } = await shell.api.GET('/scheduling/doctors', {
        params: { query: { branchId: place.branchId } },
      });
      if (!data) throw new Error('GET /scheduling/doctors failed');
      return data.doctors[0] ?? null;
    },
    enabled: place.own,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (place.own) return self.data ? [self.data] : [];
  return all.data?.doctors ?? [];
}

function Exceptions({ place }: { place: SchedulingPlace }) {
  const text = useSchedulingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const stack = useBelowDesktop();
  const [filter, setFilter] = useState<ExceptionFilter>({
    when: 'upcoming',
    kind: null,
    doctorId: null,
    page: 1,
  });
  const list = useExceptions(place.tenantId, place.branchId, filter);
  const doctors = useDoctors(place);
  const [open, setOpen] = useState<Open>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [removing, setRemoving] = useState<ScheduleException | null>(null);
  const timeZone = list.data?.timeZone ?? 'Asia/Damascus';
  const today = todayIn(timeZone);
  const readOnly = place.access.readOnly;
  const manage = !place.own;
  const first = doctors[0]?.memberId ?? null;
  const reload = () => {
    void queryClient.invalidateQueries({ queryKey: exceptionsKey(place.tenantId, place.branchId) });
  };
  const add = (kind: ExceptionKind) => {
    setNotice(null);
    setOpen({ draft: newDraft(kind, today, first, null), editing: null });
  };

  async function remove(item: ScheduleException) {
    const result = await send(() =>
      shell.api.DELETE('/scheduling/exceptions/{id}', {
        params: { path: { id: item.id }, query: { expectedUpdatedAt: item.updatedAt } },
      }),
    );
    setRemoving(null);
    setNotice(
      result.ok
        ? { kind: 'removed', item: result.data }
        : { kind: 'failure', failure: result.failure },
    );
    reload();
  }

  const items = list.data?.items ?? [];
  const canEditRow = (e: ScheduleException) => !readOnly && (manage || e.kind !== 'closure');
  const rows = items.map((e) =>
    rowOf(text, e, {
      today,
      timeZone,
      stack,
      canEdit: canEditRow(e),
      actions: {
        edit: (x) => {
          setNotice(null);
          setOpen({ draft: draftFrom(x, null), editing: x });
        },
        remove: (x) => {
          setNotice(null);
          setRemoving(x);
        },
      },
    }),
  );
  const past = filter.when === 'past';
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE));
  const savedWhen = notice?.kind === 'saved' ? whenText(text, notice.item, today) : '';
  const moved = notice?.kind === 'saved' ? (notice.item.movedToNeedsMoving ?? 0) : 0;
  const returned = notice?.kind === 'removed' ? (notice.item.returnedFromNeedsMoving ?? 0) : 0;

  return (
    <>
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            startIcon="plus"
            disabled={first === null}
            onClick={() => {
              add('leave');
            }}
          >
            {text('addLeave')}
          </Button>
          <Button
            variant="secondary"
            startIcon="calendar-plus"
            disabled={first === null}
            onClick={() => {
              add('extra');
            }}
          >
            {text('addExtra')}
          </Button>
          {manage && (
            <Button
              variant="secondary"
              startIcon="buildings"
              onClick={() => {
                add('closure');
              }}
            >
              {text('addClosure')}
            </Button>
          )}
          <span className="flex-1" />
          <Button
            variant="ghost"
            startIcon="warning"
            disabled={first === null}
            onClick={() => {
              setNotice(null);
              setOpen({ draft: emergencyDraft(today, clockIn(timeZone), first), editing: null });
            }}
          >
            {text('emergency')}
          </Button>
        </div>
      )}
      {notice?.kind === 'saved' && (
        <Callout
          tone="success"
          icon="check-circle"
          data-notice="saved"
          title={text(notice.edited ? 'savedItemTitle' : 'addedItemTitle', {
            kind: text(KIND_LOOK[notice.item.kind].badge),
            who: whoText(text, notice.item),
            date: savedWhen,
          })}
          action={moved > 0 && <NeedsMovingLink count={moved} />}
        >
          {moved > 0 ? text('addedMoved', { count: moved }) : text('nothingCancelled')}
        </Callout>
      )}
      {notice?.kind === 'removed' && (
        <Callout
          tone="success"
          icon="check-circle"
          data-notice="removed"
          title={text('removedTitle', {
            kind: text(KIND_LOOK[notice.item.kind].badge),
            who: whoText(text, notice.item),
          })}
        >
          {returned > 0 ? text('removedReturned', { count: returned }) : text('removedText')}
        </Callout>
      )}
      {notice?.kind === 'failure' && (
        <FailureNotice failure={notice.failure} onReload={reload} timeZone={timeZone} />
      )}
      {list.isError ? (
        <Callout
          tone="danger"
          title={text('exceptionsFailedTitle')}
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
          {/* The list's heading for screen readers: its empty state's h3 needs an h2 above it. */}
          <h2 className="sr-only">{text('exceptionsList')}</h2>
          <div className="flex flex-wrap items-end gap-3">
            <SegmentedControl
              aria-label={text('period')}
              value={filter.when}
              items={[
                { value: 'upcoming', label: text('upcoming') },
                { value: 'past', label: text('past') },
              ]}
              onValueChange={(v) => {
                setFilter({ ...filter, when: v === 'past' ? 'past' : 'upcoming', page: 1 });
              }}
            />
            <Select
              className="w-(--shifa-width-60)"
              label={text('kind')}
              value={filter.kind ?? 'all'}
              items={[
                { value: 'all', label: text('allKinds') },
                { value: 'leave', label: text('kindsLeave') },
                { value: 'extra', label: text('kindsExtra') },
                { value: 'closure', label: text('kindsClosure') },
              ]}
              onValueChange={(v) => {
                const kind = v === 'leave' || v === 'extra' || v === 'closure' ? v : null;
                setFilter({ ...filter, kind, page: 1 });
              }}
            />
            {manage && (
              <Select
                className="w-(--shifa-width-60)"
                label={text('doctor')}
                value={filter.doctorId ?? 'all'}
                items={[
                  { value: 'all', label: text('allDoctorsFilter') },
                  ...doctors.map((d) => ({ value: d.memberId, label: d.name })),
                ]}
                onValueChange={(v) => {
                  setFilter({ ...filter, doctorId: v === 'all' ? null : v, page: 1 });
                }}
              />
            )}
          </div>
          <RecordList
            aria-label={text('exceptionsList')}
            layout={stack ? 'stack' : 'table'}
            titleHeader={text('date')}
            columns={[
              { header: text('doctor'), weight: 0.9 },
              { header: text('details'), weight: 1 },
              { header: text('addedByHeader'), weight: 0.9 },
            ]}
            items={rows}
            loading={list.isPending}
            loadingRows={4}
            empty={{
              title: past ? text('noPastTitle') : text('noneTitle'),
              description: past ? text('noPastText') : text(manage ? 'noneText' : 'noneOwnText'),
              icon: 'calendar',
            }}
            footer={
              items.length === 0 ? undefined : past ? text('pastFooter') : text('upcomingFooter')
            }
          />
          {pages > 1 && (
            <Pagination
              page={filter.page}
              pageSize={PAGE}
              totalItems={list.data?.total ?? 0}
              onPageChange={(page: number) => {
                setFilter({ ...filter, page });
              }}
            />
          )}
        </>
      )}
      {open && (
        <ExceptionForm
          ctx={{
            tenantId: place.tenantId,
            branchId: place.branchId,
            branchName: place.branchName,
            timeZone,
            today,
            doctors,
            own: place.own,
          }}
          start={open.draft}
          editing={open.editing}
          onClose={() => {
            setOpen(null);
          }}
          onReload={() => {
            setOpen(null);
            reload();
          }}
          onSaved={(item) => {
            setNotice({ kind: 'saved', item, edited: open.editing !== null });
            setOpen(null);
            reload();
          }}
        />
      )}
      {removing && (
        <AlertDialog
          open
          onOpenChange={(o) => {
            if (!o) setRemoving(null);
          }}
        >
          <AlertDialogContent
            title={text('removeAsk', {
              kind: text(KIND_LOOK[removing.kind].badge),
              who: whoText(text, removing),
              date: whenText(text, removing, today),
            })}
            description={text(removing.kind === 'extra' ? 'removeExtraText' : 'removeAskText')}
          >
            <AlertDialogCancel>{text('back')}</AlertDialogCancel>
            <AlertDialogAction onAction={() => remove(removing)}>
              {text('removeAction')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
      <p className="m-0 text-caption text-text-muted">
        {manage ? text('exceptionsFoot') : text('ownExceptionsFoot')}
      </p>
    </>
  );
}

function Subtitle({ place }: { place: SchedulingPlace }) {
  const text = useSchedulingText();
  const zone = useQueryClient()
    .getQueriesData<{ timeZone: string }>({
      queryKey: exceptionsKey(place.tenantId, place.branchId),
    })
    .find(([, d]) => d !== undefined)?.[1]?.timeZone;
  const city = zoneCity(text, zone ?? 'Asia/Damascus');
  return place.own
    ? text('myLeaveLine', { zone: city })
    : text('exceptionsLine', { branch: place.branchName, zone: city });
}

export function ExceptionsPage() {
  const text = useSchedulingText();
  return (
    <SchedulingFrame
      tab="exceptions"
      own={false}
      title={() => text('exceptionsTitle')}
      subtitle={(place) => <Subtitle place={place} />}
    >
      {(place) => <Exceptions place={place} />}
    </SchedulingFrame>
  );
}

export function MyLeavePage() {
  const text = useSchedulingText();
  return (
    <SchedulingFrame
      tab="exceptions"
      own
      title={() => text('myLeaveTitle')}
      subtitle={(place) => <Subtitle place={place} />}
    >
      {(place) => <Exceptions place={place} />}
    </SchedulingFrame>
  );
}
