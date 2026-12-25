// QueueCard «بطاقة دور الطبيب» (A-05-01), as the owner approved the sheet on 2026-12-01 ("Shifa
// Screens · Clinic web", page "Proposals", A05SheetQueueCard): one doctor's queue of today's shift
// on «الدور اليوم». The head (avatar, doctor, shift and mode, room, waiting count, a state badge,
// the card menu), the delay line, «في الغرفة» with the number large in the locked in-room colours,
// «التالي: 13» naming the number it will call (improvement 1; busy while the server answers) and
// «إعادة نداء» with its count (improvement 6), the waiting list in the server's order (number,
// name, file, type, arrival, marks in words, the expected time with «~»), «لم يحضروا بعد» with
// «حضر» and the no-shows with their undo, the footer counts.
//
// The card only shows and reports: every press goes to a callback and the screen asks the server.
// Read only (accounting, a support session) shows no control; an ended shift keeps only the undo
// of a no-show. A mark is a word with its colour, never colour alone; an emergency also draws a
// line at the row's start. A wait past 45 minutes gets its own mark (improvement 5).
import { Avatar } from '../avatar/avatar.tsx';
import { Badge } from '../badge/badge.tsx';
import { Button } from '../button/button.tsx';
import { IconButton } from '../icon-button/icon-button.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger, Submenu } from '../menu/menu.tsx';
import { useDirection } from '../providers/direction-provider.tsx';
import { asText, BookedRow, SECTION, VitalsPress, WaitingRow } from './queue-rows.tsx';
import type { QueueCardAction, QueueCardProps } from './types.ts';
import { QUEUE_WORDS } from './words.ts';

export type {
  QueueBookedEntry,
  QueueCardAction,
  QueueCardProps,
  QueueInRoom,
  QueueMark,
  QueueRoomOption,
  QueueRowAction,
  QueueVitals,
  QueueWaitingEntry,
} from './types.ts';

const ROOM = 'room:';

export function QueueCard({
  doctor,
  avatarName,
  shift,
  room,
  waitingCount,
  badge,
  delay,
  inRoom,
  roomEmpty,
  callNotice,
  waiting,
  more,
  waitingEmpty,
  booked = [],
  bookedTitle,
  done,
  noShow,
  footnote,
  ended = false,
  readOnly = false,
  busy = false,
  shortcut,
  rooms,
  roomValue,
  onRoomChange,
  onNext,
  onRecall,
  onEditDelay,
  onArrive,
  onUndoNoShow,
  onNotHere,
  onRowAction,
  onCardAction,
  onVitals,
  headingLevel = 3,
  className,
}: QueueCardProps) {
  const words = QUEUE_WORDS[useDirection()];
  const Heading = `h${String(headingLevel)}` as 'h2' | 'h3' | 'h4';
  const live = !ended;
  const act = live && !readOnly;
  const firstNumber = waiting[0] === undefined ? undefined : asText(waiting[0].number);
  const nextLabel =
    firstNumber !== undefined ? words.nextNumber(firstNumber) : inRoom ? words.finish : words.next;
  const inRoomNumber = inRoom === undefined ? undefined : asText(inRoom.number);
  const booked_title = bookedTitle ?? words.notYet(booked.length);

  return (
    <section
      data-slot="queue-card"
      aria-label={words.card(doctor)}
      className={cn(
        'flex min-w-0 flex-col overflow-hidden rounded-surface border border-(--shifa-card-border) bg-(--shifa-card-bg) font-ui text-text-default shadow-card',
        delay !== undefined && 'border-status-warning-border',
        ended && 'bg-bg-surface-raised shadow-none',
        className,
      )}
    >
      <header className="flex items-start gap-3 px-4 pt-4 pb-3 in-data-[density=compact]:px-3 in-data-[density=compact]:pt-3 in-data-[density=compact]:pb-2">
        <Avatar name={avatarName ?? doctor.replace(/^د\.\s*/, '')} size="md" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Heading className="m-0 text-body font-semibold">{doctor}</Heading>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-text-muted">
            <span>{shift}</span>
            <span aria-hidden="true">·</span>
            <span>{room}</span>
            {waitingCount !== undefined && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {words.waiting} <b className="text-text-default tabular-nums">{waitingCount}</b>
                </span>
              </>
            )}
          </div>
        </div>
        {badge !== undefined && <Badge tone={badge.tone}>{badge.label}</Badge>}
        {act && (
          <Menu
            onAction={(value) => {
              if (value.startsWith(ROOM)) onRoomChange?.(value.slice(ROOM.length));
              else onCardAction?.(value as QueueCardAction);
            }}
          >
            <MenuTrigger
              icon="dots"
              variant="ghost"
              size="sm"
              aria-label={words.cardMenu(doctor)}
            />
            <MenuContent title={doctor}>
              {rooms !== undefined && rooms.length > 0 && (
                <>
                  <Submenu label={words.roomToday} icon="house">
                    {rooms.map((r) => (
                      <MenuItem
                        key={r.value}
                        value={`${ROOM}${r.value}`}
                        icon={r.value === roomValue ? 'check' : undefined}
                      >
                        {r.label}
                      </MenuItem>
                    ))}
                  </Submenu>
                  <MenuSeparator />
                </>
              )}
              <MenuItem value="walk-in" icon="plus">
                {words.cardAction['walk-in']}
              </MenuItem>
              <MenuItem value="delay" icon="clock">
                {words.cardAction.delay}
              </MenuItem>
              <MenuItem value="back-to-waiting" icon="arrow-back" disabled={inRoom === undefined}>
                {words.cardAction['back-to-waiting']}
              </MenuItem>
              <MenuItem value="print" icon="printer">
                {words.cardAction.print}
              </MenuItem>
            </MenuContent>
          </Menu>
        )}
      </header>

      {delay !== undefined && (
        <div
          role="status"
          className="mx-4 mb-3 flex items-center gap-2 rounded-input border border-status-warning-border bg-status-warning-bg px-3 py-2 text-data text-status-warning-fg"
        >
          <Icon name="clock" />
          <span className="min-w-0 flex-1">{delay}</span>
          {act && (
            <Button variant="ghost" size="sm" aria-label={words.editDelay} onClick={onEditDelay}>
              {words.edit}
            </Button>
          )}
        </div>
      )}

      {inRoom !== undefined && inRoomNumber !== undefined ? (
        <div className="mx-4 flex items-center gap-4 rounded-control bg-queue-in-room-bg px-4 py-3 text-text-default">
          <div
            data-slot="queue-in-room"
            className="min-w-(--shifa-size-control-lg) text-center text-heading-md leading-heading font-bold text-queue-in-room-fg tabular-nums"
          >
            <small className="block text-caption font-medium">{words.inRoom}</small>
            {inRoomNumber}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <strong className="truncate text-data font-semibold">{inRoom.name}</strong>
            {inRoom.detail !== undefined && <span className="text-caption">{inRoom.detail}</span>}
            {inRoom.recallCount !== undefined && inRoom.recallCount > 0 && (
              <span className="text-caption">{words.recalled(inRoom.recallCount)}</span>
            )}
            {inRoom.vitals !== undefined && inRoom.id !== undefined && (
              <VitalsPress
                vitals={inRoom.vitals}
                name={inRoom.name}
                words={words}
                onPress={() => onVitals?.(inRoom.id ?? '')}
              />
            )}
          </div>
        </div>
      ) : (
        roomEmpty !== undefined && (
          <div className="mx-4 rounded-control bg-bg-surface-raised px-4 py-3 text-data text-text-muted">
            {roomEmpty}
          </div>
        )
      )}

      {callNotice !== undefined && callNotice !== null && (
        // Without the calls below it, the notice keeps the space before the lists itself.
        <div className={cn('px-4 pt-3', !act && 'pb-3')}>{callNotice}</div>
      )}

      {act && (
        <div className="flex items-center gap-2 px-4 py-3">
          <Button
            data-queue-next=""
            variant="primary"
            size="lg"
            endIcon="arrow-forward"
            loading={busy}
            disabled={firstNumber === undefined && inRoom === undefined}
            {...(shortcut === undefined ? {} : { 'aria-keyshortcuts': shortcut })}
            onClick={() => {
              if (!busy) onNext?.();
            }}
            className="flex-1"
          >
            {nextLabel}
          </Button>
          <IconButton
            icon="bell"
            label={inRoomNumber === undefined ? words.recall : words.recallNumber(inRoomNumber)}
            tooltip
            disabled={inRoom === undefined}
            onClick={onRecall}
          />
        </div>
      )}

      {waiting.length > 0 ? (
        <>
          <div aria-hidden="true" className={SECTION}>
            <span className="flex-1">{words.order}</span>
            <span>{words.eta}</span>
          </div>
          <ol aria-label={words.waitingAt(doctor)} className="m-0 flex list-none flex-col p-0">
            {waiting.map((entry, i) => (
              <WaitingRow
                key={entry.id}
                entry={entry}
                first={i === 0}
                words={words}
                actions={act}
                onRowAction={onRowAction}
                onNotHere={onNotHere}
                onVitals={onVitals}
              />
            ))}
          </ol>
          {more !== undefined && (
            <div className="border-t border-border-default px-4 py-2 text-caption text-text-muted">
              {more}
            </div>
          )}
        </>
      ) : (
        waitingEmpty !== undefined && (
          <div className="border-t border-border-default p-4 text-data text-text-muted">
            {waitingEmpty}
          </div>
        )
      )}

      {booked.length > 0 && (
        <>
          <div aria-hidden="true" className={SECTION}>
            <span className="flex-1">{booked_title}</span>
            <span>{words.appt}</span>
          </div>
          <ol aria-label={booked_title} className="m-0 flex list-none flex-col p-0">
            {booked.map((entry) => (
              <BookedRow
                key={entry.id}
                entry={entry}
                words={words}
                readOnly={readOnly}
                onArrive={onArrive}
                onUndoNoShow={onUndoNoShow}
              />
            ))}
          </ol>
        </>
      )}

      <footer className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border-default px-4 py-2 text-caption text-text-muted">
        <span>
          {words.done} <b className="text-text-default tabular-nums">{done}</b>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {words.noShow} <b className="text-text-default tabular-nums">{noShow}</b>
        </span>
        {footnote !== undefined && footnote !== '' && <span className="ms-auto">{footnote}</span>}
      </footer>
    </section>
  );
}
