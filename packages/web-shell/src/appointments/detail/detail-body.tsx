// The appointment opened (slice A-04-07 part 3; `A04Detail`): who, the status, «إضافي», the source,
// when (or the queue number and its expected time), the doctor, type, room and note, the actions
// `allowed` gives (detail-actions.tsx), «فتح الملف» and «سجل الموعد». A change's answer is the
// detail itself, so the Drawer redraws from it (A-04-05 change 1); `stale` names who changed it;
// a cancelled, past or already confirmed appointment is read again.
import { Avatar, Badge, Button, Callout, DescriptionList, Icon } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useBelowDesktop } from '../../auth/media.ts';
import { InvoiceButton } from '../../billing/invoice/entry.tsx';
import { isSupport } from '../../guard.ts';
import { MessagesCard } from '../../messaging/history/messages-card.tsx';
import { sendsMessages } from '../../messaging/reception-data.ts';
import { type Answered, REPLY_MARK, ReplyBox } from '../../messaging/replies/reply-box.tsx';
import { useMessagingText } from '../../messaging/text.ts';
import { OnlineNotices, useOnlineRows } from '../../online-requests/detail-online.tsx';
import { holds } from '../../patients/data.ts';
import { nationalPhone } from '../../patients/format.ts';
import { ageText, SEX_WORD, usePatientText } from '../../patients/text.ts';
import type { BookPatient } from '../book/book-appointment.tsx';
import {
  type AppointmentDetail,
  appointmentsKey,
  detailKey,
  lengthOf,
  type Result,
} from '../data.ts';
import { telUrl } from '../links.ts';
import { statusLook } from '../status.ts';
import { joined, longDay, REASON_WORD, SOURCE_WORD, useAppointmentText } from '../text.ts';
import { dayIn, fullDate, wallClock } from '../time.ts';
import { DetailActions } from './detail-actions.tsx';
import { DetailNotices, DetailQueueActions } from './detail-queue.tsx';
import { historyLine, historyWhen } from './history.ts';

const RELOAD = new Set(['appointment_cancelled', 'appointment_past', 'conflict', 'not_found']);
/** Arrived today: the status carries the ticket number («في الانتظار · الرقم 14»). */
const ARRIVED = new Set<AppointmentDetail['status']>(['waiting', 'in_room', 'done']);

export function DetailBody({
  d,
  zone,
  missedByClinic,
  tenantId,
  onReload,
  onMove,
  onNew,
  onFreed,
  onClose,
}: {
  d: AppointmentDetail;
  zone: string;
  /** Its time went by under a leave or a closure: no absence of the patient. */
  missedByClinic: boolean;
  tenantId: string;
  onReload: () => void;
  onMove: (d: AppointmentDetail) => void;
  onNew: (patient: BookPatient) => void;
  /** Books the place this appointment freed for someone else (A-09-06). */
  onFreed: (d: AppointmentDetail) => void;
  onClose: () => void;
}) {
  const text = useAppointmentText();
  const patientText = usePatientText();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const belowDesktop = useBelowDesktop();
  const [stale, setStale] = useState<{ name: string | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [answered, setAnswered] = useState<Answered | null>(null);
  const messaging = useMessagingText();
  const look = statusLook(d.status);
  const cancelled = d.status === 'cancelled';
  const { allowed } = d;
  const nothing = !allowed.confirm && !allowed.reschedule && !allowed.cancel;
  const past = !cancelled && !allowed.confirm && !allowed.reschedule && allowed.cancel;
  const phone = d.patient.contactPhone;
  // «موعد جديد للمريض» for a member who books, never in a support session (`allowed` is all
  // false for a cancelled appointment, so it cannot say).
  const session = useSignedIn();
  const canBook = holds(session, 'appointments.manage') && !isSupport(session);

  /** A change answered: redraw from it, or say why not. */
  function changed(result: Result<AppointmentDetail>) {
    setFailed(false);
    setStale(null);
    if (result.kind === 'ok') {
      queryClient.setQueryData(detailKey(tenantId, d.id), result.value);
      void queryClient.invalidateQueries({
        queryKey: appointmentsKey(tenantId),
        predicate: (q) => q.queryKey[3] !== 'detail',
      });
      return true;
    }
    if (result.kind === 'noAnswer') setFailed(true);
    else if (result.code === 'stale') setStale({ name: result.stale?.updatedByName ?? null });
    else if (RELOAD.has(result.code)) onReload();
    else setFailed(true);
    return false;
  }

  const onlineRows = useOnlineRows(d);
  const q = d.queue;
  const day = longDay(text, dayIn(d.start, zone));
  const line = joined(
    text('fileNumber', { number: d.patient.fileNumber }),
    patientText(SEX_WORD[d.patient.sex]),
    ageText(patientText, d.patient.birthDate, false),
    phone === null ? '' : nationalPhone(phone),
  );
  const history = d.history.map((h) => ({
    what: historyLine(text, h, zone).what,
    when: historyWhen(text, h, zone),
  }));

  return (
    <>
      {stale && (
        <Callout
          tone="warning"
          title={
            stale.name === null
              ? text('staleTitleNoName')
              : text('staleTitle', { name: stale.name })
          }
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setStale(null);
                onReload();
              }}
            >
              {text('loadLatest')}
            </Button>
          }
        >
          {text('staleText')}
        </Callout>
      )}
      {failed && <Callout tone="danger">{text('changeFailed')}</Callout>}
      {cancelled && answered !== 'accepted' && (
        <Callout tone="info" icon="x-circle" title={text('cancelledTitle')}>
          {d.cancelledByName === null
            ? text('cancelledTextNoName', {
                reason: d.cancelReason === null ? '' : text(REASON_WORD[d.cancelReason]),
                at:
                  d.cancelledAt === null
                    ? ''
                    : `${fullDate(dayIn(d.cancelledAt, zone))} ${wallClock(d.cancelledAt, zone)}`,
              })
            : text('cancelledText', {
                reason: d.cancelReason === null ? '' : text(REASON_WORD[d.cancelReason]),
                name: d.cancelledByName,
                at:
                  d.cancelledAt === null
                    ? ''
                    : `${fullDate(dayIn(d.cancelledAt, zone))} ${wallClock(d.cancelledAt, zone)}`,
              })}
        </Callout>
      )}
      <OnlineNotices d={d} zone={zone} tenantId={tenantId} onReload={onReload} />
      {d.reply === null && !missedByClinic && <DetailNotices d={d} zone={zone} />}
      {past && (
        <Callout tone="info" icon="clock" title={text('pastAppointmentTitle')}>
          {text(missedByClinic ? 'pastMissedText' : 'pastDetailText')}
        </Callout>
      )}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={d.patient.displayName} size="md" />
          <div className="flex min-w-0 flex-1 flex-col">
            <strong className="text-body font-semibold">{d.patient.displayName}</strong>
            <span className="text-caption text-text-muted">{line}</span>
          </div>
          {phone !== null && belowDesktop && !(d.reply !== null && sendsMessages(session)) && (
            <a
              href={telUrl(phone)}
              className={buttonLinkClass('secondary')}
              aria-label={text('callName', { name: d.patient.displayName })}
            >
              <Icon name="phone" />
              {text('call')}
            </a>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={look.tone} size="md">
            {q && ARRIVED.has(d.status)
              ? text('statusNumber', { status: text(look.word), number: q.number })
              : d.status === 'confirmed' && d.confirmedVia === 'patient'
                ? messaging('markConfirmedWhatsapp')
                : text(look.word)}
          </Badge>
          {d.reply !== null && (
            <Badge tone={REPLY_MARK[d.reply].tone} icon={REPLY_MARK[d.reply].icon} size="md">
              {messaging(REPLY_MARK[d.reply].word)}
            </Badge>
          )}
          {d.patient.noShowCount > 0 && (
            <Badge tone="warning" size="md">
              {text('noShowTimes', { count: d.patient.noShowCount })}
            </Badge>
          )}
          {d.overbooked && (
            <Badge tone="warning" size="md">
              {text('extraMark')}
            </Badge>
          )}
          <Badge tone="outline" size="md" icon={d.source === 'phone' ? 'phone' : 'user'}>
            {text(SOURCE_WORD[d.source])}
          </Badge>
        </div>
        <p className="m-0 flex flex-wrap items-baseline gap-2">
          <span className="text-data">{`${day} ·`}</span>
          <b className="text-heading-md tabular-nums">
            {q ? (
              text('queueNumber', { number: q.number })
            ) : (
              <bdi dir="ltr">{`${wallClock(d.start, zone)}–${wallClock(d.end, zone)}`}</bdi>
            )}
          </b>
          {q && (
            <span className="text-caption text-text-muted">
              {d.status === 'waiting' && q.ahead !== null
                ? text('aheadExpected', { ahead: q.ahead, time: wallClock(q.expectedAt, zone) })
                : text('expectedAt', { time: wallClock(q.expectedAt, zone) })}
            </span>
          )}
        </p>
      </div>
      <ReplyBox
        d={d}
        zone={zone}
        tenantId={tenantId}
        answered={answered}
        onAnswered={setAnswered}
        onDetail={(value) => {
          changed({ kind: 'ok', value });
        }}
        onReload={onReload}
        onFreed={
          canBook
            ? () => {
                onFreed(d);
              }
            : undefined
        }
      />
      {/* What the patient asked comes first. */}
      {d.reply !== null && !missedByClinic && <DetailNotices d={d} zone={zone} />}
      <DescriptionList
        aria-label={text('sectionAppointment')}
        sections={[
          {
            id: 'a',
            rows: [
              { id: 'd', label: text('labelDoctor'), value: d.doctor.name },
              {
                id: 't',
                label: text('labelType'),
                value: text('typeOption', { name: d.type.name, minutes: lengthOf(d) }),
              },
              ...(d.room ? [{ id: 'r', label: text('labelRoom'), value: d.room.name }] : []),
              ...(d.note ? [{ id: 'n', label: text('labelNote'), value: d.note }] : []),
              ...onlineRows,
            ],
          },
        ]}
      />
      {/* No arrival and no absence of a patient whose doctor was away. */}
      {!cancelled && !missedByClinic && (
        <DetailQueueActions
          d={d}
          zone={zone}
          onChanged={() => {
            onReload();
            void queryClient.invalidateQueries({
              queryKey: appointmentsKey(tenantId),
              predicate: (query) => query.queryKey[3] !== 'detail',
            });
          }}
        />
      )}
      {!cancelled && !nothing && (
        <DetailActions
          d={d}
          zone={zone}
          onChanged={changed}
          onMove={() => {
            onMove(d);
          }}
        />
      )}
      {nothing && !cancelled && !allowed.arrive && !allowed.noShow && (
        <p className="m-0 text-caption text-text-muted">{text('readOnly')}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="ghost"
          size="sm"
          startIcon="file-text"
          onClick={() => {
            onClose();
            void navigate({ to: '/patients/$id', params: { id: d.patient.id } });
          }}
        >
          {text('openChart')}
        </Button>
        {!cancelled && (
          <InvoiceButton
            tenantId={tenantId}
            variant="ghost"
            size="sm"
            target={{
              kind: 'open',
              patientId: d.patient.id,
              branchId: d.branchId,
              doctorMemberId: d.doctor.memberId,
              appointmentId: d.id,
            }}
          />
        )}
        {cancelled && canBook && (
          <Button
            variant="ghost"
            size="sm"
            startIcon="calendar-plus"
            onClick={() => {
              onNew(d.patient);
            }}
          >
            {text('newForPatient')}
          </Button>
        )}
      </div>
      <MessagesCard
        of={{ kind: 'appointment', id: d.id }}
        phone={phone}
        zone={zone}
        headingLevel={3}
        resend={{ appointmentId: d.id, status: d.status, startsAt: d.start }}
      />
      <section aria-label={text('historyTitle')} className="flex flex-col gap-2">
        <h3 className="m-0 text-body font-semibold">{text('historyTitle')}</h3>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {history.map((h, i) => (
            // History lines have no id of their own; their order is fixed (newest first).
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list, never reordered
            <li key={i} className="flex flex-col">
              <span className="text-data">{h.what}</span>
              <span className="text-caption text-text-muted">{h.when}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
