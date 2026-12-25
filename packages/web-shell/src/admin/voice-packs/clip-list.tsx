// The clips beside the player (slice A-10-05; drawing `A10VoicePacks`; spec A-10 criteria 11, 43, 44): by
// their mark, each with who marked it and when; «أوقفه» on one that clinics hear now.
import type { VoicePacksKey } from '@shifa/i18n';
import { Badge, type BadgeTone, Button, cn, type IconName } from '@shifa/ui';
import { type ClipPage, type PackClip, usePacksText } from './data.ts';
import { WHYS, type Why } from './player-card.tsx';
import { clipName, dateSaid } from './words.ts';

const LOOK: Record<
  'waiting' | 'right' | 'wrong' | 'stopped',
  { word: VoicePacksKey; tone: BadgeTone; icon: IconName }
> = {
  waiting: { word: 'clipWaiting', tone: 'neutral', icon: 'clock' },
  right: { word: 'clipRight', tone: 'success', icon: 'check' },
  wrong: { word: 'clipWrong', tone: 'danger', icon: 'x' },
  stopped: { word: 'clipStopped', tone: 'danger', icon: 'x' },
};

export function ClipList({
  clips,
  total,
  current,
  live,
  named,
  whys,
  hasMore,
  busy,
  onChoose,
  onStop,
  onMore,
}: {
  clips: ClipPage['items'];
  /** Of the whole list, not of the pages read. */
  total: number;
  current: string | null;
  /** The pack is published: its right clips are heard, and a wrong one is stopped. */
  live: boolean;
  named: boolean;
  /** What was wrong, as said on this page. */
  whys: ReadonlyMap<string, Why>;
  hasMore: boolean;
  busy: boolean;
  onChoose: (clip: PackClip) => void;
  onStop: (clip: PackClip) => void;
  onMore: () => void;
}) {
  const text = usePacksText();
  if (clips.length === 0)
    return (
      <p className="m-0 text-data leading-body text-text-muted" data-testid="clips-none">
        {text('listNone')}
      </p>
    );
  return (
    <>
      {live && !named && (
        <p className="m-0 text-caption leading-body text-text-muted">{text('stopName')}</p>
      )}
      <ul
        aria-label={text('list')}
        data-testid="pack-clips"
        className="m-0 flex max-h-(--shifa-width-120) list-none flex-col overflow-y-auto p-0"
      >
        {clips.map((clip) => {
          const { mark } = clip;
          const state = mark === null ? 'waiting' : mark.verdict;
          const look = LOOK[state === 'wrong' && live ? 'stopped' : state];
          const name = clipName(text, clip);
          const why = WHYS.find((w) => whys.get(clip.key) === w);
          const meta =
            mark === null
              ? text('clipUnheard')
              : [
                  ...(mark.kept ? [text('clipKept')] : []),
                  mark.reviewer,
                  dateSaid(mark.at),
                  ...(why && state === 'wrong' ? [text(why)] : []),
                ].join(' · ');
          return (
            <li
              key={clip.key}
              data-testid="pack-clip"
              data-key={clip.key}
              className={cn(
                'flex flex-wrap items-center gap-2 border-t border-border-default py-1 pe-2 first:border-t-0',
                clip.key === current && 'rounded-input bg-selection-default',
              )}
            >
              <Button
                variant="ghost"
                aria-current={clip.key === current ? 'true' : undefined}
                className="h-auto min-w-0 flex-1 justify-start py-1 text-start whitespace-normal"
                onClick={() => {
                  onChoose(clip);
                }}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="text-data leading-body font-regular text-text-default">
                    <span className="sr-only">{text('keyListen')}: </span>
                    <bdi className="font-semibold">{name}</bdi> · {clip.text}
                  </span>
                  <span className="text-caption leading-body font-regular text-text-muted">
                    {meta}
                  </span>
                </span>
              </Button>
              <Badge size="sm" tone={look.tone} icon={look.icon}>
                {text(look.word)}
              </Badge>
              {live && state === 'right' && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!named}
                  onClick={() => {
                    onStop(clip);
                  }}
                >
                  {text('stop')}
                  <span className="sr-only">: {name}</span>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {hasMore && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-caption leading-body text-text-muted">
            {text('listShown', { shown: clips.length, total })}
          </span>
          <Button variant="secondary" size="sm" loading={busy} onClick={onMore}>
            {text('listMore')}
          </Button>
        </div>
      )}
    </>
  );
}
