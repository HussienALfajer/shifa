// A type's card on «أنواع المواعيد» (slice A-04-08 part 2; `A04Types` row "Cards"; criteria 3,
// 21; improvements 31, 33): the type drawn as its block in «المواعيد» (10:00 to its end, the name,
// «اسم المريض», the buffer after it), its length, who offers it, its rooms with their branch, how
// often it was used and when last; edit and archive, or «استعادة» for an archived one. The block
// is the same picture the form previews in light and dark (improvement 34).
import { Badge, Button, cn, DescriptionList, IconButton } from '@shifa/ui';
import { shortDate, todayIn } from '../format.ts';
import type { AppointmentType } from '../setup-data.ts';
import type { SchedulingText } from '../text.ts';

/** The booking colour's classes (tokens `shifa-color-booking-*`), written out for Tailwind. */
export const HUE: Record<AppointmentType['colour'], string> = {
  teal: 'border-booking-teal-border bg-booking-teal-bg text-booking-teal-fg',
  blue: 'border-booking-blue-border bg-booking-blue-bg text-booking-blue-fg',
  indigo: 'border-booking-indigo-border bg-booking-indigo-bg text-booking-indigo-fg',
  plum: 'border-booking-plum-border bg-booking-plum-bg text-booking-plum-fg',
  rose: 'border-booking-rose-border bg-booking-rose-bg text-booking-rose-fg',
  amber: 'border-booking-amber-border bg-booking-amber-bg text-booking-amber-fg',
  olive: 'border-booking-olive-border bg-booking-olive-bg text-booking-olive-fg',
  slate: 'border-booking-slate-border bg-booking-slate-bg text-booking-slate-fg',
};

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** The type as a calendar block starting at 10:00 (improvement 31). */
export function TypeBlock({
  text,
  name,
  colour,
  duration,
  buffer,
}: {
  text: SchedulingText;
  name: string;
  colour: AppointmentType['colour'];
  duration: number;
  buffer: number;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex flex-col gap-0.5 rounded-control border-s-4 px-3 py-2 text-caption leading-body',
        HUE[colour],
      )}
    >
      <span className="tabular-nums" dir="ltr">
        {`10:00–${clock(600 + duration)}`}
      </span>
      <b className="text-data font-semibold">{name.trim() === '' ? '—' : name}</b>
      <span>{text('patientSample')}</span>
      {buffer > 0 && <span className="opacity-80">{text('bufferBlock', { buffer })}</span>}
    </div>
  );
}

/** «45 د + فاصل 10 د». */
export const lengthText = (text: SchedulingText, t: AppointmentType) =>
  t.bufferMinutes > 0
    ? text('typeLengthBuffer', { duration: t.durationMinutes, buffer: t.bufferMinutes })
    : text('typeLength', { duration: t.durationMinutes });

/** «214 مرة · آخرها اليوم», in the clinic's day (the zone of the first branch shown). */
function usedText(text: SchedulingText, t: AppointmentType, today: string, timeZone: string) {
  const used = text('usedCount', { count: t.usedCount });
  if (t.lastUsedAt === null || t.usedCount === 0) return used;
  const day = new Intl.DateTimeFormat('en-CA', { timeZone }).format(Date.parse(t.lastUsedAt));
  const yesterday = new Date(Date.parse(`${today}T12:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);
  const when =
    day === today
      ? text('whenToday')
      : day === yesterday
        ? text('whenYesterday')
        : shortDate(day, today);
  return text('usedLast', { used, when });
}

export interface CardContext {
  text: SchedulingText;
  today: string;
  timeZone: string;
  /** Branch names by id, to name a room's branch when the clinic has more than one. */
  branchNames: ReadonlyMap<string, string>;
  /** Tools are drawn (not a support session). */
  canEdit: boolean;
  onEdit: (t: AppointmentType) => void;
  onArchive: (t: AppointmentType) => void;
  onRestore: (t: AppointmentType) => void;
}

export function TypeCard({ type: t, ctx }: { type: AppointmentType; ctx: CardContext }) {
  const { text } = ctx;
  const archived = t.archivedAt !== null;
  const doctors = t.doctorIds === null ? text('allDoctorsFilter') : t.doctorNames.join('، ');
  const rooms =
    t.roomNames.length === 0
      ? text('noRoom')
      : t.roomNames
          .map((name, i) => {
            const branch = ctx.branchNames.get(t.roomBranchIds[i] ?? '');
            return ctx.branchNames.size > 1 && branch ? `${name} · ${branch}` : name;
          })
          .join('، ');
  // The day it was archived in the branch's zone, not UTC's (review N1).
  const used =
    t.archivedAt !== null
      ? `${text('usedCount', { count: t.usedCount })} · ${text('typeArchivedOn', {
          date: shortDate(todayIn(ctx.timeZone, Date.parse(t.archivedAt)), ctx.today),
        })}`
      : usedText(text, t, ctx.today, ctx.timeZone);
  return (
    <article
      role="listitem"
      aria-label={t.name}
      className={cn(
        'flex flex-col gap-3 rounded-surface border border-border-default bg-bg-surface p-(--shifa-card-padding)',
        archived && 'opacity-70',
      )}
    >
      <TypeBlock
        text={text}
        name={t.name}
        colour={t.colour}
        duration={t.durationMinutes}
        buffer={t.bufferMinutes}
      />
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="m-0 text-heading-xs font-semibold">{t.name}</h3>
          <span className="text-caption text-text-muted">{lengthText(text, t)}</span>
        </div>
        {archived && (
          <Badge tone="neutral" icon="archive">
            {text('badgeArchived')}
          </Badge>
        )}
        {ctx.canEdit && !archived && (
          <>
            <IconButton
              icon="pencil"
              size="sm"
              variant="ghost"
              label={text('editNamed', { name: t.name })}
              onClick={() => {
                ctx.onEdit(t);
              }}
            />
            <IconButton
              icon="archive"
              size="sm"
              variant="ghost"
              label={text('archiveNamed', { name: t.name })}
              onClick={() => {
                ctx.onArchive(t);
              }}
            />
          </>
        )}
        {ctx.canEdit && archived && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              ctx.onRestore(t);
            }}
          >
            {text('restore')}
          </Button>
        )}
      </div>
      <DescriptionList
        aria-label={t.name}
        sections={[
          {
            id: 'type',
            rows: [
              { id: 'doctors', label: text('typeDoctors'), value: doctors },
              { id: 'rooms', label: text('typeRooms'), value: rooms },
              { id: 'used', label: text('typeUsed'), value: used },
            ],
          },
        ]}
      />
    </article>
  );
}
