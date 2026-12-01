// «أوقات العمل» and «أوقات عملي» (slice A-04-08 part 1; `A04Hours`, contract rows "Doctor list"
// and "A doctor's week"; criteria 4, 5, 21–23, 26–29): the active branch's doctors with the state
// of their week («مضبوط», «لم تُضبط», «مجدول 2/1», «6 أيام · 32 ساعة»; improvement 26) — a list
// on a desktop, a select on a tablet or phone — and the chosen doctor's week editor. A doctor with
// own hours only sees their own week (their member id from GET /scheduling/doctors, which answers
// only themself). States: no doctors (a link to «الفريق» for the owner), loading, error.
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  EmptyState,
  Select,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { isOwner } from '../../account/data.ts';
import { useBelowDesktop } from '../../auth/media.ts';
import { useShell } from '../../providers.tsx';
import { type ScheduleDoctor, schedulingKey, useScheduleDoctors } from '../data.ts';
import { shortDate } from '../format.ts';
import { SchedulingFrame, type SchedulingPlace } from '../frame.tsx';
import { hoursText, type SchedulingText, useSchedulingText, zoneCity } from '../text.ts';
import { WeekEditor } from './week-editor.tsx';

const TONE = { set: 'success', unset: 'warning', scheduled: 'info' } as const;

export function badgeOf(text: SchedulingText, d: ScheduleDoctor): string {
  if (d.status === 'unset') return text('statusUnset');
  if (d.status === 'scheduled' && d.pendingFrom) {
    return text('statusScheduled', { date: shortDate(d.pendingFrom) });
  }
  return text('statusSet');
}

export function sumOf(text: SchedulingText, d: ScheduleDoctor): string {
  if (d.status === 'unset') return text('notInCalendar');
  return `${text('daysCount', { count: d.days })} · ${hoursText(text, d.weeklyMinutes)}`;
}

function Failed({ onRetry, title }: { onRetry: () => void; title: string }) {
  const text = useSchedulingText();
  return (
    <Card>
      <CardBody>
        <EmptyState
          headingLevel={2}
          icon="warning"
          title={title}
          description={text('loadFailedText')}
          actions={
            <Button variant="primary" onClick={onRetry}>
              {text('retry')}
            </Button>
          }
        />
      </CardBody>
    </Card>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <Card>
      <CardBody>
        <SkeletonGroup label={label}>
          <SkeletonText lines={8} />
        </SkeletonGroup>
      </CardBody>
    </Card>
  );
}

function DoctorList({
  doctors,
  branchName,
  chosen,
  onChoose,
}: {
  doctors: readonly ScheduleDoctor[];
  branchName: string;
  chosen: string;
  onChoose: (id: string) => void;
}) {
  const text = useSchedulingText();
  return (
    <div className="flex w-full flex-col gap-2 lg:w-(--shifa-width-72) lg:shrink-0">
      <ul
        aria-label={text('doctorsIn', { branch: branchName })}
        className="m-0 flex list-none flex-col gap-1 rounded-card border border-border-default bg-bg-surface p-2"
      >
        {doctors.map((d) => (
          <li key={d.memberId}>
            <Button
              variant="ghost"
              aria-current={d.memberId === chosen ? 'true' : undefined}
              className="h-auto w-full justify-start gap-3 py-2 text-start aria-[current=true]:bg-selection-default"
              onClick={() => {
                onChoose(d.memberId);
              }}
            >
              <Avatar name={d.name} size="sm" />
              <span className="flex min-w-0 flex-1 flex-col">
                <strong className="truncate font-semibold">{d.name}</strong>
                <span className="text-caption text-text-muted">{sumOf(text, d)}</span>
              </span>
              <Badge tone={TONE[d.status]}>{badgeOf(text, d)}</Badge>
            </Button>
          </li>
        ))}
      </ul>
      <span className="text-caption text-text-muted">{text('doctorsNote')}</span>
    </div>
  );
}

function BranchHours({ place }: { place: SchedulingPlace }) {
  const text = useSchedulingText();
  const navigate = useNavigate();
  const narrow = useBelowDesktop();
  const list = useScheduleDoctors(place.tenantId, place.branchId);
  const [picked, setPicked] = useState<string | null>(null);
  if (list.isPending) return <Loading label={text('hoursLoading')} />;
  if (!list.data) {
    return <Failed title={text('hoursFailedTitle')} onRetry={() => void list.refetch()} />;
  }
  const doctors = list.data.doctors;
  if (doctors.length === 0) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            headingLevel={2}
            icon="users"
            title={text('noDoctorsTitle', { branch: place.branchName })}
            description={text('noDoctorsText')}
            actions={
              isOwner(place.session) && (
                <Button variant="primary" onClick={() => void navigate({ to: '/team' })}>
                  {text('teamLink')}
                </Button>
              )
            }
          />
        </CardBody>
      </Card>
    );
  }
  const chosen = doctors.find((d) => d.memberId === picked) ?? doctors[0];
  if (!chosen) return null;
  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      {!narrow ? (
        <DoctorList
          doctors={doctors}
          branchName={place.branchName}
          chosen={chosen.memberId}
          onChoose={setPicked}
        />
      ) : (
        <Select
          label={text('doctor')}
          value={chosen.memberId}
          items={doctors.map((d) => ({
            value: d.memberId,
            label: `${d.name} · ${badgeOf(text, d)}`,
          }))}
          onValueChange={(v) => {
            if (v !== null) setPicked(v);
          }}
        />
      )}
      <WeekEditor
        key={chosen.memberId}
        place={place}
        memberId={chosen.memberId}
        doctorName={chosen.name}
        others={doctors.filter((d) => d.memberId !== chosen.memberId && d.status !== 'unset')}
      />
    </div>
  );
}

/** The doctor's own member id in the branch: GET /scheduling/doctors answers only them. */
function OwnHours({ place }: { place: SchedulingPlace }) {
  const text = useSchedulingText();
  const { shell } = useShell();
  const self = useQuery({
    queryKey: [...schedulingKey(place.tenantId), 'self', place.branchId],
    queryFn: async () => {
      const { data } = await shell.api.GET('/scheduling/doctors', {
        params: { query: { branchId: place.branchId } },
      });
      if (!data) throw new Error('GET /scheduling/doctors failed');
      return data.doctors[0] ?? null;
    },
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (self.isPending) return <Loading label={text('hoursLoading')} />;
  if (self.data === undefined) {
    return <Failed title={text('hoursFailedTitle')} onRetry={() => void self.refetch()} />;
  }
  if (self.data === null) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            headingLevel={2}
            icon="clock"
            title={text('notDoctorHereTitle', { branch: place.branchName })}
            description={text('notDoctorHereText')}
          />
        </CardBody>
      </Card>
    );
  }
  return (
    <WeekEditor
      place={place}
      memberId={self.data.memberId}
      doctorName={self.data.name}
      others={[]}
    />
  );
}

function Subtitle({ place }: { place: SchedulingPlace }) {
  const text = useSchedulingText();
  const list = useScheduleDoctors(place.tenantId, place.branchId, !place.own);
  const zone = zoneCity(text, list.data?.timeZone ?? 'Asia/Damascus');
  return place.own ? text('myHoursLine') : text('hoursLine', { branch: place.branchName, zone });
}

export function HoursPage() {
  const text = useSchedulingText();
  return (
    <SchedulingFrame
      tab="hours"
      own={false}
      title={() => text('hoursTitle')}
      subtitle={(place) => <Subtitle place={place} />}
    >
      {(place) => <BranchHours place={place} />}
    </SchedulingFrame>
  );
}

export function MyHoursPage() {
  const text = useSchedulingText();
  return (
    <SchedulingFrame
      tab="hours"
      own
      title={() => text('myHoursTitle')}
      subtitle={(place) => <Subtitle place={place} />}
    >
      {(place) => <OwnHours place={place} />}
    </SchedulingFrame>
  );
}
