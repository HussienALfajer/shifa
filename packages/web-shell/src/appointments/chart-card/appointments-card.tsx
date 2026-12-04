// «المواعيد» on «ملف المريض» (slice A-04-07 part 3), as the owner approved `A04ChartCard` on
// 2026-11-30: `GET /patients/:id/appointments` (it writes no chart read; the chart is never read
// again for it): up to five upcoming rows that open the detail, the past and cancelled counts with
// the last one (spec gap 16), none, upcoming only, past only, the error line; «موعد جديد» with the
// patient kept when `allowed.book`; «كل المواعيد» (improvement 21). 404: the card is not shown.
import { Badge, Button, Card, CardBody, EmptyState, Icon, RecordList } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { holds } from '../../patients/data.ts';
import { BookAppointment, type BookPatient } from '../book/book-appointment.tsx';
import { DEFAULT_ZONE } from '../book/use-booking.ts';
import { useWorkingBranch } from '../branch.ts';
import { Missing, usePatientAppointments } from '../data.ts';
import { AppointmentDrawer } from '../detail/detail-drawer.tsx';
import { joined, useAppointmentText } from '../text.ts';
import { dayIn, fullDate } from '../time.ts';
import { HistoryPanel } from './history-panel.tsx';
import { rowItem } from './rows.ts';

type Open =
  | { kind: 'detail'; id: string; branchId: string }
  | { kind: 'book' }
  | { kind: 'history' };

export function AppointmentsCard({ patient }: { patient: BookPatient }) {
  const text = useAppointmentText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const branchId = useWorkingBranch() ?? '';
  const card = usePatientAppointments(tenantId, patient.id);
  const [open, setOpen] = useState<Open | null>(null);
  const zone = DEFAULT_ZONE;
  if (card.error instanceof Missing) return null;
  const data = card.data;
  const own = !holds(session, 'schedules.manage') && holds(session, 'schedules.manage_own');
  const upcoming = data?.upcoming ?? [];
  const lastPast = data?.lastPast ?? null;
  const pastCount = data?.pastCount ?? 0;
  const cancelledCount = data?.cancelledCount ?? 0;
  const lastDate = lastPast ? fullDate(dayIn(lastPast.start, zone)) : '';

  let empty;
  if (lastPast) {
    empty = {
      title: text('ccNoUpcomingTitle'),
      description: text('ccNoUpcomingText', { date: lastDate, doctor: lastPast.doctorName }),
      icon: 'calendar' as const,
    };
  } else {
    empty = {
      title: text('ccNoneTitle'),
      description: text('ccNoneText'),
      icon: 'calendar' as const,
    };
  }

  return (
    <Card>
      <CardBody>
        <section aria-labelledby="appointments-card" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h2
                id="appointments-card"
                className="m-0 text-heading-sm leading-heading font-semibold"
              >
                {text('ccTitle')}
              </h2>
              <p className="m-0 text-data leading-body text-text-muted">
                {own ? text('ccSubDoctor') : text('ccSub', { count: upcoming.length })}
              </p>
            </div>
            {data !== undefined && data.noShowCount > 0 && (
              <Badge tone="warning">{text('noShowTimes', { count: data.noShowCount })}</Badge>
            )}
            {data?.allowed.book === true && branchId !== '' && (
              <Button
                variant="secondary"
                size="sm"
                startIcon="calendar-plus"
                onClick={() => {
                  setOpen({ kind: 'book' });
                }}
              >
                {text('ccNew')}
              </Button>
            )}
          </div>
          {card.isError ? (
            <p className="m-0 text-data text-status-danger-fg">{text('ccError')}</p>
          ) : upcoming.length === 0 && !card.isPending ? (
            <EmptyState
              size="panel"
              icon={empty.icon}
              title={empty.title}
              description={empty.description}
            />
          ) : (
            <RecordList
              aria-label={text('ccUpcoming')}
              layout="stack"
              size="sm"
              loading={card.isPending}
              loadingRows={2}
              items={upcoming.map((row, i) => rowItem(text, row, zone, i))}
              onOpen={(id, event) => {
                event.preventDefault();
                const row = upcoming.find((r) => r.appointment?.id === id);
                if (row?.appointment) {
                  setOpen({ kind: 'detail', id, branchId: row.appointment.branchId });
                }
              }}
            />
          )}
          {pastCount + cancelledCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-data text-text-muted">
              <Icon name="clock" />
              <span className="flex-1">
                {joined(
                  text('ccPast', { count: pastCount }),
                  cancelledCount > 0 ? text('ccCancelled', { count: cancelledCount }) : '',
                  lastPast ? text('ccLast', { date: lastDate, doctor: lastPast.doctorName }) : '',
                )}
              </span>
              <Button
                variant="ghost"
                size="sm"
                endIcon="arrow-forward"
                onClick={() => {
                  setOpen({ kind: 'history' });
                }}
              >
                {text('ccAll')}
              </Button>
            </div>
          )}
        </section>
        {open?.kind === 'detail' && (
          <AppointmentDrawer
            branchId={open.branchId}
            id={open.id}
            zone={zone}
            onClose={() => {
              setOpen(null);
              void card.refetch();
            }}
          />
        )}
        {open?.kind === 'book' && (
          <BookAppointment
            branchId={branchId}
            patient={patient}
            onClose={() => {
              setOpen(null);
              void card.refetch();
            }}
          />
        )}
        {open?.kind === 'history' && (
          <HistoryPanel
            patient={patient}
            zone={zone}
            onOpen={(id, branch) => {
              setOpen({ kind: 'detail', id, branchId: branch });
            }}
            onClose={() => {
              setOpen(null);
            }}
          />
        )}
      </CardBody>
    </Card>
  );
}
