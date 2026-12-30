// The appointment's detail (slice A-04-07 part 3), as the owner approved `A04Detail` on
// 2026-11-30: a route-free Drawer opened from the calendar's blocks, the chart card's rows and
// «مواعيد تحتاج نقلاً». `GET /appointments/:id` once per opening (never in the background); loading
// and not found here, the appointment itself in detail-body.tsx. «نقل» and «موعد جديد للمريض» open
// the booking Drawer in its place. The answer carries no zone of its own: the caller gives the
// branch's (calendar and list answers name it), else the clinic default.
import { Button, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { BookAppointment, type BookPatient } from '../book/book-appointment.tsx';
import { DEFAULT_ZONE } from '../book/use-booking.ts';
import { type AppointmentDetail, Missing, useDetail } from '../data.ts';
import { SideFrame } from '../frame.tsx';
import { useAppointmentText, zoneWord } from '../text.ts';
import { dayIn } from '../time.ts';
import { DetailBody } from './detail-body.tsx';

export interface AppointmentDrawerProps {
  branchId: string;
  id: string;
  /** The branch's zone, from the answer that listed the appointment. */
  zone?: string | undefined;
  /** Its time went by under a leave or a closure: no absence of the patient. */
  missedByClinic?: boolean | undefined;
  onClose: () => void;
}

type Booking =
  | { kind: 'move'; detail: AppointmentDetail }
  | { kind: 'new'; patient: BookPatient }
  /** The place a cancelled appointment freed, for someone else (A-09-06). */
  | { kind: 'freed'; detail: AppointmentDetail };

export function AppointmentDrawer({
  branchId,
  id,
  zone = DEFAULT_ZONE,
  missedByClinic = false,
  onClose,
}: AppointmentDrawerProps) {
  const text = useAppointmentText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const detail = useDetail(tenantId, id);
  const [booking, setBooking] = useState<Booking | null>(null);

  if (booking?.kind === 'freed') {
    const { doctor, type, start } = booking.detail;
    return (
      <BookAppointment
        // Where it was, which is not always where it was opened from.
        branchId={booking.detail.branchId}
        defaults={{ doctorId: doctor.memberId, typeId: type.id, start, date: dayIn(start, zone) }}
        onClose={onClose}
      />
    );
  }
  if (booking) {
    return booking.kind === 'move' ? (
      <BookAppointment
        branchId={booking.detail.branchId}
        reschedule={booking.detail}
        patient={booking.detail.patient}
        onClose={onClose}
      />
    ) : (
      <BookAppointment branchId={branchId} patient={booking.patient} onClose={onClose} />
    );
  }

  let body;
  if (detail.isPending) {
    body = (
      <SkeletonGroup label={text('openingDetail')}>
        <SkeletonText lines={4} />
      </SkeletonGroup>
    );
  } else if (detail.isError) {
    const missing = detail.error instanceof Missing;
    body = (
      <EmptyState
        icon={missing ? 'magnifying-glass' : 'warning'}
        title={missing ? text('detailNotFoundTitle') : text('nmErrorTitle')}
        description={missing ? text('detailNotFoundText') : text('nmErrorText')}
        actions={
          <Button variant="primary" onClick={missing ? onClose : () => void detail.refetch()}>
            {missing ? text('goBack') : text('retry')}
          </Button>
        }
      />
    );
  } else {
    body = (
      <DetailBody
        d={detail.data}
        zone={zone}
        missedByClinic={missedByClinic}
        tenantId={tenantId}
        onReload={() => void detail.refetch()}
        onMove={(d) => {
          setBooking({ kind: 'move', detail: d });
        }}
        onNew={(patient) => {
          setBooking({ kind: 'new', patient });
        }}
        onFreed={(d) => {
          setBooking({ kind: 'freed', detail: d });
        }}
        onClose={onClose}
      />
    );
  }
  return (
    <SideFrame
      testId="appointment-detail"
      title={text('detailTitle')}
      description={
        detail.isPending ? text('openingDetail') : text('bookSub', { zone: zoneWord(text, zone) })
      }
      onClose={onClose}
    >
      {body}
    </SideFrame>
  );
}
