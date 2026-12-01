// A room as a row of «الغرف والكراسي» (slice A-04-08 part 2; `A04Rooms` row "List"; criterion 2;
// gap 34; improvement 35): its name with its kind's icon and badge, the active types that need it,
// today's bookings (the archive's date for an archived one); the order arrows, «تعديل» and «أرشفة»
// (on a phone only «تعديل»: the rest is in its form), «استعادة» for an archived one.
import type { IconName, RecordListItem } from '@shifa/ui';
import { shortDate, todayIn } from '../format.ts';
import type { SchedulingText } from '../text.ts';
import type { Room } from './room-draft.ts';

export const KIND_LOOK: Record<
  Room['kind'],
  { icon: IconName; word: 'kindRoom' | 'kindChair' | 'kindDevice' }
> = {
  room: { icon: 'house', word: 'kindRoom' },
  chair: { icon: 'stethoscope', word: 'kindChair' },
  device: { icon: 'heart-organ', word: 'kindDevice' },
};

export interface RowContext {
  text: SchedulingText;
  today: string;
  /** The branch's zone. */
  timeZone: string;
  stack: boolean;
  canEdit: boolean;
  onMove: (room: Room, by: -1 | 1) => void;
  onEdit: (room: Room) => void;
  onArchive: (room: Room) => void;
  onRestore: (room: Room) => void;
}

export function roomRow(room: Room, index: number, count: number, ctx: RowContext): RecordListItem {
  const { text } = ctx;
  const look = KIND_LOOK[room.kind];
  const archived = room.archivedAt !== null;
  const types = room.typeNames.length > 0 ? room.typeNames.join('، ') : text('noTypeNeeds');
  // The day it was archived in the branch's zone, not UTC's (review N1).
  const today =
    room.archivedAt !== null
      ? text('roomArchivedOn', {
          date: shortDate(todayIn(ctx.timeZone, Date.parse(room.archivedAt)), ctx.today),
        })
      : text('todayCount', { count: room.todayCount });
  const edit = {
    icon: 'pencil' as const,
    label: text('editNamed', { name: room.name }),
    onClick: () => {
      ctx.onEdit(room);
    },
  };
  const tools =
    !ctx.canEdit || archived
      ? undefined
      : ctx.stack
        ? [edit]
        : [
            {
              icon: 'caret-up' as const,
              label: text('roomUp', { name: room.name }),
              disabled: index === 0,
              onClick: () => {
                ctx.onMove(room, -1);
              },
            },
            {
              icon: 'caret-down' as const,
              label: text('roomDown', { name: room.name }),
              disabled: index === count - 1,
              onClick: () => {
                ctx.onMove(room, 1);
              },
            },
            edit,
            {
              icon: 'archive' as const,
              label: text('archiveNamed', { name: room.name }),
              onClick: () => {
                ctx.onArchive(room);
              },
            },
          ];
  const base: RecordListItem = {
    id: room.id,
    title: room.name,
    icon: look.icon,
    ...(archived ? { dim: true } : {}),
    ...(tools ? { tools } : {}),
    ...(archived && ctx.canEdit
      ? {
          action: {
            label: text('restore'),
            variant: 'secondary' as const,
            onClick: () => {
              ctx.onRestore(room);
            },
          },
        }
      : {}),
  };
  const badge = { badge: text(look.word), tone: 'neutral' as const };
  if (ctx.stack) return { ...base, details: [badge, { text: types }, { text: today }] };
  return { ...base, details: [badge], cells: [{ text: types }, { text: today, kind: 'muted' }] };
}
