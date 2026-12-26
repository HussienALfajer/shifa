// «مواعيد تحتاج نقلاً» (slice A-04-07 part 3), as the owner approved `A04NeedsMoving` on 2026-11-30:
// the branch's future appointments that no longer fit, nearest first (spec gap 13), each with its
// cause and when it was added; the filters by cause and by doctor with their counts (improvement
// 17), «نقل إلى …» to the nearest free time after a question (improvement 19), «نقل» (the booking
// Drawer), WhatsApp and the call per row (improvements 18, 20) and «إلغاء» (the detail's cancel);
// a doctor sees only their own. Nothing is cancelled by itself (OD-152). A patient already waiting
// can be neither moved nor cancelled: the row says «في الانتظار» and opens the detail (OD-323).
import { Button, Callout, EmptyState, RecordList, Select, useToast } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { useBelowDesktop } from '../../auth/media.ts';
import { isSupport } from '../../guard.ts';
import { holds } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import { BookAppointment } from '../book/book-appointment.tsx';
import { useWorkingBranch } from '../branch.ts';
import {
  appointmentsKey,
  type NeedsMovingCause,
  type NeedsMovingItem,
  rescheduleAppointment,
  useNeedsMoving,
} from '../data.ts';
import { AppointmentDrawer } from '../detail/detail-drawer.tsx';
import { hasWhatsAppApp, openOutside, telUrl, whatsappMessage, whatsappUrl } from '../links.ts';
import { statusLook } from '../status.ts';
import { CAUSE_WORD, useAppointmentText, weekdayWord, zoneWord } from '../text.ts';
import { dayIn, fullDate, wallClock } from '../time.ts';
import { NearestQuestion } from './nearest-question.tsx';
import { causeLine, nearestWhen, whenOf } from './words.ts';

type Open = { kind: 'move' | 'detail'; item: NeedsMovingItem } | null;

export function NeedsMovingPage() {
  const text = useAppointmentText();
  const session = useSignedIn();
  const clinic = useActiveClinic(session);
  const { shell } = useShell();
  const toast = useToast();
  const queryClient = useQueryClient();
  const belowDesktop = useBelowDesktop();
  const tenantId = session?.tenantId ?? '';
  const branchId = useWorkingBranch() ?? '';
  const own = !holds(session, 'schedules.manage');
  // Writes only for a member who manages appointments, never in a support session (A-02).
  const writes = holds(session, 'appointments.manage') && !isSupport(session);
  const phoned = (item: NeedsMovingItem) => item.patient.contactPhone.trim() !== '';
  const [cause, setCause] = useState<NeedsMovingCause | undefined>(undefined);
  const [doctorId, setDoctorId] = useState<string | undefined>(undefined);
  const list = useNeedsMoving(tenantId, branchId, { cause, doctorId });
  const [asking, setAsking] = useState<NeedsMovingItem | null>(null);
  const [moved, setMoved] = useState<{ item: NeedsMovingItem; when: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<Open>(null);
  const zone = list.data?.timeZone ?? 'Asia/Damascus';
  const items = list.data?.items ?? [];
  const counts = list.data?.counts;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: appointmentsKey(tenantId) });
  };

  /** The message of the appointment as it is, or at its new start after a move. */
  function message(item: NeedsMovingItem, start?: string) {
    const at = start ?? item.start;
    const date = dayIn(at, zone);
    // A queue booking as it is: its number and expected time, not the shift's start.
    const time =
      start === undefined && item.queue
        ? text('queueTime', {
            number: item.queue.number,
            time: wallClock(item.queue.expectedAt, zone),
          })
        : wallClock(at, zone);
    return whatsappMessage((key, facts) => text(key, { ...facts }), {
      name: item.patient.displayName,
      clinic: clinic?.name ?? text('waClinic'),
      weekday: weekdayWord(text, date),
      date: fullDate(date),
      time,
      doctor: item.doctor.name,
      clinicPhone: list.data?.clinicPhone ?? null,
    });
  }
  const tell = (item: NeedsMovingItem, start?: string) => {
    openOutside(whatsappUrl(item.patient.contactPhone, message(item, start), hasWhatsAppApp()));
  };

  async function moveNearest(item: NeedsMovingItem) {
    if (!item.nearest) return;
    const result = await rescheduleAppointment(shell.api, item.id, {
      doctorId: item.doctor.memberId,
      typeId: item.type.id,
      // A queue booking's nearest is a queue occurrence's start: its date and `shiftId` (the
      // shift's wall-clock start) take the next number there; a slot moves to the start itself.
      ...(item.queue
        ? {
            start: null,
            queue: {
              date: dayIn(item.nearest.start, zone),
              shiftId: wallClock(item.nearest.start, zone),
            },
            roomId: null,
          }
        : { start: item.nearest.start, queue: null, roomId: item.nearest.roomId }),
      overbook: false,
      expectedUpdatedAt: item.updatedAt,
    });
    setAsking(null);
    if (result.kind === 'ok') {
      setFailed(false);
      setMoved({ item, when: nearestWhen(text, item.nearest.start, zone) });
      toast.show({ title: text('movedToast'), type: 'success' });
    } else setFailed(true);
    refresh();
  }

  let body;
  if (list.isError) {
    body = (
      <EmptyState
        icon="warning"
        title={text('nmErrorTitle')}
        description={text('nmErrorText')}
        actions={
          <Button variant="primary" onClick={() => void list.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  } else {
    body = (
      <RecordList
        aria-label={text('nmTitle')}
        layout={belowDesktop ? 'stack' : 'table'}
        titleHeader={text('nmColPatient')}
        columns={[
          { header: text('nmColWhen'), weight: 1 },
          { header: text('nmColDoctor'), weight: 0.9 },
        ]}
        loading={list.isPending}
        loadingRows={4}
        empty={{
          title: text('nmNoneTitle'),
          description: text('nmNoneText'),
          icon: 'check-circle',
        }}
        footer={items.length > 0 ? text('nmFoot') : undefined}
        items={items.map((item) => {
          const name = item.patient.displayName;
          // Checked in: the lifecycle refuses a move and a cancel, so the row leads to the detail.
          const here = item.status === 'waiting';
          const movable = !item.past && !here;
          return {
            id: item.id,
            title: name,
            avatarName: name,
            details: [
              ...(here
                ? [{ badge: text(statusLook('waiting').word), tone: statusLook('waiting').tone }]
                : item.past
                  ? [{ badge: text('nmPast'), tone: 'neutral' as const }]
                  : []),
              { badge: causeLine(text, item, zone), tone: 'warning' as const },
            ],
            cells: [{ text: whenOf(text, item, zone) }, { text: item.doctor.name }],
            tools: [
              // One whose time went by is only cancelled: its action, below.
              ...(writes && movable
                ? [
                    {
                      icon: 'calendar' as const,
                      label: text('nmMoveOther', { name }),
                      onClick: () => {
                        setOpen({ kind: 'move', item });
                      },
                    },
                  ]
                : []),
              // WhatsApp and the call only with a phone (the contract: hidden without one).
              ...(phoned(item) && movable
                ? [
                    {
                      icon: 'share' as const,
                      label: text('nmTellWhatsapp', { name }),
                      onClick: () => {
                        tell(item);
                      },
                    },
                  ]
                : []),
              // The first step for one whose time went by, at every width.
              ...((belowDesktop || item.past) && phoned(item)
                ? [
                    {
                      icon: 'phone' as const,
                      label: text('nmCall', { name }),
                      onClick: () => {
                        window.location.href = telUrl(item.patient.contactPhone);
                      },
                    },
                  ]
                : []),
              ...(writes && movable
                ? [
                    {
                      icon: 'x-circle' as const,
                      label: text('nmCancel', { name }),
                      onClick: () => {
                        setOpen({ kind: 'detail', item });
                      },
                    },
                  ]
                : []),
            ],
            ...(!writes
              ? {}
              : {
                  action:
                    item.nearest && movable
                      ? {
                          label: text('nmMoveNearest', {
                            when: nearestWhen(text, item.nearest.start, zone),
                          }),
                          variant: 'secondary' as const,
                          onClick: () => {
                            setAsking(item);
                          },
                        }
                      : {
                          label: text(
                            here ? 'detailTitle' : item.past ? 'cancelAppointment' : 'nmNoNearest',
                          ),
                          variant: 'secondary' as const,
                          onClick: () => {
                            setOpen({ kind: movable ? 'move' : 'detail', item });
                          },
                        },
                }),
          };
        })}
      />
    );
  }

  return (
    <AppFrame
      current="needsMoving"
      title={text('nmTitle')}
      description={
        own
          ? text('nmSubDoctor')
          : text('nmSub', { count: counts?.total ?? 0, zone: zoneWord(text, zone) })
      }
    >
      <Callout tone="info">{text('nmNote')}</Callout>
      {items.some((i) => i.past && i.status !== 'waiting') && (
        <Callout tone="warning">{text('nmPastNote')}</Callout>
      )}
      {items.some((i) => i.status === 'waiting') && (
        <Callout tone="warning">{text('nmWaitingNote')}</Callout>
      )}
      {moved && (
        <Callout
          tone="success"
          icon="check-circle"
          title={text('nmMovedTitle', { name: moved.item.patient.displayName, when: moved.when })}
          action={
            <Button
              variant="secondary"
              size="sm"
              startIcon="share"
              onClick={() => {
                tell(moved.item, moved.item.nearest?.start);
              }}
            >
              {text('tellWhatsapp')}
            </Button>
          }
        >
          {text('nmMovedText', { doctor: moved.item.doctor.name })}
        </Callout>
      )}
      {failed && <Callout tone="danger">{text('changeFailed')}</Callout>}
      {!own &&
        counts &&
        !list.isError &&
        (counts.total > 0 || cause !== undefined || doctorId !== undefined) && (
          <div className="flex flex-wrap gap-3">
            <Select
              label={text('nmCause')}
              items={[
                { value: 'all', label: text('nmAllCauses', { count: counts.total }) },
                ...counts.byCause.map((c) => ({
                  value: c.cause,
                  label: `${text(CAUSE_WORD[c.cause])} (${String(c.count)})`,
                })),
              ]}
              value={cause ?? 'all'}
              onValueChange={(v) => {
                setCause(counts.byCause.find((c) => c.cause === v)?.cause);
              }}
            />
            <Select
              label={text('nmDoctor')}
              items={[
                { value: 'all', label: text('nmAllDoctors') },
                ...counts.byDoctor.map((d) => ({
                  value: d.memberId,
                  label: `${d.name} (${String(d.count)})`,
                })),
              ]}
              value={doctorId ?? 'all'}
              onValueChange={(v) => {
                setDoctorId(v === 'all' || v === null ? undefined : v);
              }}
            />
          </div>
        )}
      {body}
      {asking?.nearest && (
        <NearestQuestion
          item={asking}
          when={nearestWhen(text, asking.nearest.start, zone)}
          onCancel={() => {
            setAsking(null);
          }}
          onMove={() => moveNearest(asking)}
        />
      )}
      {open?.kind === 'move' && (
        <BookAppointment
          branchId={open.item.branchId}
          reschedule={open.item}
          patient={open.item.patient}
          onClose={() => {
            setOpen(null);
            refresh();
          }}
        />
      )}
      {open?.kind === 'detail' && (
        <AppointmentDrawer
          branchId={open.item.branchId}
          id={open.item.id}
          zone={zone}
          missedByClinic={open.item.past && open.item.status !== 'waiting'}
          onClose={() => {
            setOpen(null);
            refresh();
          }}
        />
      )}
    </AppFrame>
  );
}
