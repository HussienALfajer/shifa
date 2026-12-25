// «ما يُقال لكل غرفة» on «الصوت» (slice A-10-05; drawing `A10Voice`; spec A-10 criteria 2, 3, 36, 37, 39):
// each active room with a ready phrase to choose and hear; the phrase its name says is offered, one
// by one or all at once, and only fills the field; a renamed room and a phrase two rooms share are
// marked to be checked, never refused.
import { Badge, Button, Combobox, cn, PlayButton } from '@shifa/ui';
import { useMemo } from 'react';
import { Panel } from '../../clinical/panel.tsx';
import type { QueueVoice } from '../data.ts';
import { useVoiceText } from '../text.ts';
import { type Draft, suggestions } from './draft.ts';
import type { Listen } from './use-listen.ts';

type Room = Draft['rooms'][number];

function RoomRow({
  room,
  items,
  phraseText,
  volume,
  locked,
  listen,
  onSet,
}: {
  room: Room;
  items: { value: string; label: string }[];
  phraseText: (key: string) => string;
  volume: number;
  locked: boolean;
  listen: Listen;
  onSet: (phraseKey: string | null) => void;
}) {
  const text = useVoiceText();
  const { phraseKey, suggestedKey, renamedFrom, sharedWith } = room;
  return (
    <li
      aria-label={room.name}
      data-testid="voice-room"
      className={cn(
        'grid grid-cols-6 items-center gap-x-4 gap-y-2 border-t border-border-default py-3 lg:grid-cols-12',
        phraseKey === null && 'rounded-input bg-status-warning-bg px-3',
      )}
    >
      <span className="col-span-full flex min-w-0 flex-col gap-0.5 lg:col-span-3">
        <b className="text-body leading-heading font-semibold break-words">{room.name}</b>
        <span className="text-caption leading-body text-text-muted">
          {room.doctorName ?? text('roomNoDoctor')}
        </span>
      </span>
      <div className="col-span-full flex items-end gap-4 lg:col-span-6">
        <Combobox
          className="min-w-0 flex-1"
          label={text('phrase')}
          items={items}
          value={phraseKey}
          placeholder={text('phraseChoose')}
          emptyMessage={text('phraseNone')}
          clearLabel={text('phraseClear', { room: room.name })}
          disabled={locked}
          onValueChange={onSet}
        />
        <PlayButton
          className="shrink-0"
          playing={listen.playing === room.roomId}
          durationMs={listen.durationMs ?? undefined}
          subject={room.name}
          disabled={phraseKey === null || !listen.has(phraseKey)}
          onPlay={() => {
            if (phraseKey !== null) listen.phrase(room.roomId, phraseKey, volume);
          }}
          onStop={listen.stop}
        />
      </div>
      <span className="col-span-full flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted lg:col-span-3">
        {phraseKey === null && <Badge tone="warning">{text('roomNoPhrase')}</Badge>}
        {phraseKey === null && suggestedKey !== null && (
          <>
            <span className="text-text-default">
              {text('suggested', { phrase: phraseText(suggestedKey) })}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={locked}
              onClick={() => {
                onSet(suggestedKey);
              }}
            >
              {text('suggestedUse')}
              <span className="sr-only">: {room.name}</span>
            </Button>
          </>
        )}
        {phraseKey === null && suggestedKey === null && (
          <span className="text-text-default">{text('roomLook')}</span>
        )}
        {renamedFrom !== null && (
          <>
            <Badge tone="warning">{text('renamed')}</Badge>
            <span>{text('renamedFrom', { name: renamedFrom })}</span>
            <Button
              variant="ghost"
              size="sm"
              disabled={locked}
              onClick={() => {
                onSet(phraseKey);
              }}
            >
              {text('renamedRight')}
              <span className="sr-only">: {room.name}</span>
            </Button>
          </>
        )}
        {sharedWith.length > 0 && (
          <Badge tone="warning" className="h-auto whitespace-normal">
            {text('shared', { rooms: sharedWith.map((r) => `«${r.name}»`).join('، ') })}
          </Badge>
        )}
      </span>
    </li>
  );
}

export function RoomsCard({
  draft,
  phrases,
  locked,
  listen,
  onSet,
}: {
  draft: Draft;
  phrases: QueueVoice['phrases'];
  locked: boolean;
  listen: Listen;
  onSet: (rooms: Readonly<Record<string, string | null>>) => void;
}) {
  const text = useVoiceText();
  const items = useMemo(() => phrases.map((p) => ({ value: p.key, label: p.text })), [phrases]);
  const phraseText = (key: string) => phrases.find((p) => p.key === key)?.text ?? key;
  const offered = suggestions(draft.rooms);
  return (
    <Panel
      data-testid="voice-rooms"
      title={text('roomsTitle')}
      caption={text('roomsText', { count: phrases.length })}
      action={
        offered.length > 1 && (
          <Button
            variant="secondary"
            startIcon="check"
            disabled={locked}
            onClick={() => {
              onSet(Object.fromEntries(offered.map((r) => [r.roomId, r.suggestedKey])));
            }}
          >
            {text('suggestedAll', { count: offered.length })}
          </Button>
        )
      }
    >
      {draft.rooms.length === 0 ? (
        <p className="m-0 text-data leading-body text-text-muted">{text('roomsNone')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {draft.rooms.map((room) => (
            <RoomRow
              key={room.roomId}
              room={room}
              items={items}
              phraseText={phraseText}
              volume={draft.volume}
              locked={locked}
              listen={listen}
              onSet={(phraseKey) => {
                onSet({ [room.roomId]: phraseKey });
              }}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}
