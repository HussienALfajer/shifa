// A doctor's week in the branch (slice A-04-08 part 1; `A04Hours` rows "A doctor's week" and
// "Save"; criteria 4, 5, 21–23, 26–29; gaps 20–23, improvements 22–27): the card with the doctor,
// their other branch and the week's badge; «الحالي / من 2/1» and «المعتاد / مؤقت» when a scheduled
// change or a temporary week exists; the step, the overbooking cap, «يسري من» and «حتى»; «الأسبوع
// في لمحة» with the other branch hatched; the seven days; the save bar. States: loading, error,
// not set (templates), edited, sameDay, branchOverlap, affected, saved, scheduled, temporary,
// offline, stale, support read only.
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  DatePicker,
  NumberInput,
  SegmentedControl,
  Select,
  SkeletonGroup,
  SkeletonText,
  WeekStrip,
  type WeekStripSegment,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { type Schedule, type ScheduleDoctor, scheduleKey, useSchedule } from '../data.ts';
import { longDate, shortDate, todayIn, WEEKDAYS } from '../format.ts';
import type { SchedulingPlace } from '../frame.tsx';
import { hoursText, type SchedulingText, useSchedulingText, WEEKDAY_WORD } from '../text.ts';
import { AffectedQuestion, Templates, WeekNotices } from './editor-parts.tsx';
import { useWeekSave } from './use-week-save.ts';
import { WeekDays } from './week-days.tsx';
import {
  copyDay,
  draftOf,
  fingerprint,
  fromOtherDoctor,
  fromTemplate,
  newShift,
  OVERBOOK_MAX,
  STEPS,
  type WeekDraft,
  weekTotals,
} from './week-draft.ts';

type Version = 'current' | 'pending' | 'temporary';

function firstVersion(s: Schedule): Version {
  if (s.temporary) return 'temporary';
  if (s.current) return 'current';
  return s.pending ? 'pending' : 'current';
}

const weekOf = (s: Schedule, v: Version) =>
  v === 'pending' ? s.pending : v === 'temporary' ? s.temporary : s.current;

function badge(text: SchedulingText, s: Schedule, today: string) {
  if (s.pending) {
    return {
      tone: 'info' as const,
      label: text('badgePending', { date: shortDate(s.pending.effectiveFrom, today) }),
    };
  }
  if (s.temporary?.effectiveUntil) {
    return {
      tone: 'warning' as const,
      label: text('badgeTemporary', { date: shortDate(s.temporary.effectiveUntil, today) }),
    };
  }
  if (s.current) {
    return {
      tone: 'success' as const,
      label: text('badgeCurrent', { date: shortDate(s.current.effectiveFrom, today) }),
    };
  }
  return null;
}

/** The other branch's shifts as one line («فرع الجميلية: الثلاثاء 17:00–20:00»). */
function otherLine(text: SchedulingText, s: Schedule): string {
  return s.otherBranches
    .map(
      (b) =>
        `${b.branchName}: ${b.shifts
          .map((x) => `${text(WEEKDAY_WORD[x.weekday] ?? 'daySat')} ${x.start}–${x.end}`)
          .join('، ')}`,
    )
    .join(' · ');
}

interface Props {
  place: SchedulingPlace;
  memberId: string;
  doctorName: string;
  others: readonly ScheduleDoctor[];
}

export function WeekEditor(props: Props) {
  const text = useSchedulingText();
  const { place, memberId } = props;
  const query = useSchedule(place.tenantId, place.branchId, memberId);
  // Here, not in the editor: the notice of a save outlives the editor drawn again from its answer.
  const flow = useWeekSave(
    { tenantId: place.tenantId, branchId: place.branchId, memberId },
    query.data,
  );
  const frame = (body: ReactNode) => (
    <Card className="min-w-0 flex-1">
      <CardBody>
        <div className="flex flex-col gap-5">{body}</div>
      </CardBody>
    </Card>
  );
  if (query.isPending) {
    return frame(
      <SkeletonGroup label={text('weekLoading')}>
        <SkeletonText lines={8} />
      </SkeletonGroup>,
    );
  }
  if (!query.data) {
    return frame(
      <div className="flex flex-col items-start gap-3">
        <p className="m-0 text-data">{text('weekFailed')}</p>
        <Button variant="primary" onClick={() => void query.refetch()}>
          {text('retry')}
        </Button>
      </div>,
    );
  }
  return frame(
    <Editor key={query.data.updatedAt ?? 'new'} {...props} schedule={query.data} flow={flow} />,
  );
}

function Editor({
  place,
  doctorName,
  others,
  schedule,
  flow,
}: Props & { schedule: Schedule; flow: ReturnType<typeof useWeekSave> }) {
  const text = useSchedulingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const today = todayIn(schedule.timeZone);
  const readOnly = place.access.readOnly;
  const [version, setVersion] = useState<Version>(() => firstVersion(schedule));
  const start = () => draftOf(schedule, weekOf(schedule, version), today);
  const [draft, setDraft] = useState<WeekDraft>(start);
  const [base, setBase] = useState(() => fingerprint(draft));
  const dirty = fingerprint(draft) !== base;
  const unset = !schedule.current && !schedule.pending && !schedule.temporary;
  const [started, setStarted] = useState(!unset);

  const change = (next: WeekDraft) => {
    setDraft(next);
    flow.clearProblems();
  };
  const choose = (v: Version) => {
    setVersion(v);
    const next = draftOf(schedule, weekOf(schedule, v), today);
    setDraft(next);
    setBase(fingerprint(next));
    flow.clearProblems();
  };
  async function copyDoctor(id: string) {
    const other = await queryClient.query({
      queryKey: scheduleKey(place.tenantId, place.branchId, id),
      queryFn: async () => {
        const { data } = await shell.api.GET('/scheduling/schedules/{id}', {
          params: { path: { id }, query: { branchId: place.branchId } },
        });
        if (!data) throw new Error('GET /scheduling/schedules/:id failed');
        return data;
      },
    });
    change(fromOtherDoctor(draft, other));
    setStarted(true);
  }

  const versions: { value: Version; label: string }[] = [];
  if (schedule.current) {
    versions.push({
      value: 'current',
      label: schedule.temporary ? text('versionUsual') : text('versionCurrent'),
    });
  }
  if (schedule.pending) {
    versions.push({
      value: 'pending',
      label: text('versionFrom', { date: shortDate(schedule.pending.effectiveFrom, today) }),
    });
  }
  if (schedule.temporary?.effectiveUntil) {
    versions.push({
      value: 'temporary',
      label: text('versionTemporary', {
        range: `${shortDate(schedule.temporary.effectiveFrom, today)}–${shortDate(schedule.temporary.effectiveUntil, today)}`,
      }),
    });
  }
  const mark = badge(text, schedule, today);
  const totals = weekTotals(draft.shifts);
  const overlapText = new Map<string, string>();
  if (flow.overlapAt && flow.notice?.kind === 'overlap') {
    const o = flow.notice.overlap;
    overlapText.set(
      flow.overlapAt,
      text('overlapLine', { range: `${o.otherStart}–${o.otherEnd}`, branch: o.otherBranchName }),
    );
  }
  const strip: WeekStripSegment[][] = WEEKDAYS.map((d) => [
    ...draft.shifts
      .filter((s) => s.weekday === d && s.start !== null && s.end !== null)
      .map(
        (s): WeekStripSegment => ({
          from: s.start ?? '',
          to: s.end === '00:00' ? '24:00' : (s.end ?? ''),
          kind:
            flow.problems.has(s.key) || flow.overlapAt === s.key
              ? 'conflict'
              : s.mode === 'queue'
                ? 'queue'
                : 'slot',
        }),
      ),
    ...schedule.otherBranches.flatMap((b) =>
      b.shifts
        .filter((x) => x.weekday === d)
        .map((x): WeekStripSegment => ({ from: x.start, to: x.end, kind: 'other' })),
    ),
  ]);
  const otherName = schedule.otherBranches[0]?.branchName;

  return (
    <section aria-label={text('weekOf', { name: doctorName })} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={doctorName} size="md" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="m-0 text-heading-sm leading-heading font-semibold">
            {`${doctorName} · ${place.branchName}`}
          </h2>
          <p className="m-0 text-data leading-body text-text-muted">
            {schedule.otherBranches.length > 0
              ? text('alsoWorks', { other: otherLine(text, schedule) })
              : unset
                ? text('noDaysYet')
                : text('oneBranch')}
          </p>
        </div>
        {mark && (
          <Badge tone={mark.tone} icon="clock">
            {mark.label}
          </Badge>
        )}
      </div>
      <WeekNotices
        notice={flow.notice}
        pending={schedule.pending}
        temporary={schedule.temporary}
        today={today}
        timeZone={schedule.timeZone}
        readOnly={readOnly}
        doctorName={doctorName}
        onCancelPending={() => void flow.cancelPending()}
        onReload={flow.reload}
      />
      {!started && !readOnly ? (
        <Templates
          doctorName={doctorName}
          others={others}
          onTemplate={(name) => {
            change(fromTemplate(draft, name));
            setStarted(true);
          }}
          onCopyDoctor={(id) => void copyDoctor(id)}
        />
      ) : (
        <>
          {versions.length > 1 && (
            <SegmentedControl
              aria-label={text('whichWeek')}
              value={version}
              items={versions}
              onValueChange={(v) => {
                choose(v as Version);
              }}
            />
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Select
              label={text('step')}
              hint={text('stepHint')}
              value={String(draft.stepMinutes)}
              disabled={readOnly}
              items={STEPS.map((n) => ({
                value: String(n),
                label: text('minutesCount', { count: n }),
              }))}
              onValueChange={(v) => {
                if (v !== null) change({ ...draft, stepMinutes: Number(v) });
              }}
            />
            <NumberInput
              label={text('overbook')}
              hint={text('overbookHint')}
              unit={text('overbookUnit')}
              min={0}
              max={OVERBOOK_MAX}
              value={draft.overbookLimit}
              disabled={readOnly}
              onValueChange={(v) => {
                change({ ...draft, overbookLimit: v ?? 0 });
              }}
            />
            <DatePicker
              label={text('effectiveFrom')}
              hint={text('effectiveFromHint')}
              min={today}
              value={draft.from}
              disabled={readOnly}
              error={flow.notice?.kind === 'effectiveDate' ? text('effectiveDateShort') : undefined}
              onValueChange={(v) => {
                if (v !== null) change({ ...draft, from: v });
              }}
            />
            <DatePicker
              label={text('effectiveUntil')}
              hint={text('effectiveUntilHint')}
              min={draft.from}
              value={draft.until}
              disabled={readOnly}
              onValueChange={(v) => {
                change({ ...draft, until: v });
              }}
            />
          </div>
          <WeekStrip
            days={strip}
            otherLabel={otherName ? text('otherBranchLegend', { branch: otherName }) : undefined}
            summary={
              totals.days === 0
                ? text('noHoursYet')
                : text('weekSum', {
                    days: text('daysCount', { count: totals.days }),
                    hours: hoursText(text, totals.minutes),
                  })
            }
          />
          <WeekDays
            shifts={draft.shifts}
            step={draft.stepMinutes}
            overbook={draft.overbookLimit}
            problems={flow.problems}
            overlapText={overlapText}
            readOnly={readOnly}
            onChange={(key, part) => {
              change({
                ...draft,
                shifts: draft.shifts.map((s) => (s.key === key ? { ...s, ...part } : s)),
              });
            }}
            onRemove={(key) => {
              change({ ...draft, shifts: draft.shifts.filter((s) => s.key !== key) });
            }}
            onAdd={(weekday) => {
              change({ ...draft, shifts: [...draft.shifts, newShift(draft, weekday)] });
            }}
            onToggle={(weekday, on) => {
              const kept = draft.shifts.filter((s) => s.weekday !== weekday);
              change({ ...draft, shifts: on ? [...kept, newShift(draft, weekday)] : kept });
            }}
            onCopy={(weekday, to) => {
              change(copyDay(draft, weekday, to));
            }}
          />
          {!readOnly && (
            <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-border-default bg-bg-surface pt-4">
              <span className="flex-1 text-caption text-text-muted">
                {dirty ? text('unsaved', { date: longDate(draft.from, today) }) : text('noChanges')}
              </span>
              <Button
                variant="ghost"
                disabled={!dirty || flow.busy}
                onClick={() => {
                  const fresh = start();
                  setDraft(fresh);
                  setBase(fingerprint(fresh));
                  flow.clearProblems();
                }}
              >
                {text('undo')}
              </Button>
              <Button
                variant="primary"
                loading={flow.busy}
                disabled={!dirty && !unset}
                onClick={() => void flow.save(draft)}
              >
                {text('saveWeek')}
              </Button>
            </div>
          )}
        </>
      )}
      {flow.asking && (
        <AffectedQuestion
          preview={flow.asking.preview}
          from={flow.asking.draft.from}
          today={today}
          onSave={flow.confirm}
          onClose={flow.dismissAsk}
        />
      )}
    </section>
  );
}
