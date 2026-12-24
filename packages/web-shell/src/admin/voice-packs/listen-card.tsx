// «الاستماع إلى النسخة» of «حزم الصوت» (slice A-10-05; drawing `A10VoicePacks`, approved 2026-12-24; spec
// A-10 criteria 9–11, 35, 43, 44): how far the review is, the clip under review beside the list, the
// wrong ones to download, and publishing. A mark is kept at once and the next clip comes up; the
// page stays on the same clip when a mark did not reach the server.
import { VOICE_NUMBERS, VOICE_PACK_RULES } from '@shifa/contracts';
import { Button, Callout, Input, SegmentedControl, Skeleton, useToast } from '@shifa/ui';
import { Panel } from '../../clinical/panel.tsx';
import { ClipList } from './clip-list.tsx';
import { neededOf, type PackClip, type PacksText, usePacksText, type VoicePack } from './data.ts';
import { PlayerCard } from './player-card.tsx';
import { FILTERS, useReview } from './use-review.ts';

/** Clips heard and marked in a minute. */
const A_MINUTE = 15;
/** A name shorter than this is a slip of the hand. */
const NAME_MIN = 3;

function Bars({ pack }: { pack: VoicePack }) {
  const text = usePacksText();
  const { first, last, reviewedFirst } = VOICE_NUMBERS;
  const word = {
    base: text('groupBase'),
    destinations: text('groupDestinations'),
    low: text('groupLow', { from: first, to: reviewedFirst }),
    high: text('groupHigh', { from: reviewedFirst + 1, to: last }),
  };
  return (
    <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0 lg:grid-cols-4">
      {pack.progress.map(({ group, total, approved }) => (
        <li
          key={group}
          data-testid={`progress-${group}`}
          className="flex flex-col gap-1 text-caption leading-body text-text-muted"
        >
          <span>{word[group]}</span>
          <b className="text-data font-semibold tabular-nums text-text-default">
            {text('progress', { done: approved, total })}
          </b>
          <span aria-hidden="true" className="h-2 overflow-hidden rounded-pill bg-border-default">
            <span
              className="block h-full bg-brand-primary"
              style={{ width: `${String(total === 0 ? 0 : (approved / total) * 100)}%` }}
            />
          </span>
          <span>{text(group === 'high' ? 'groupLater' : 'groupNeeded')}</span>
        </li>
      ))}
    </ul>
  );
}

function leftSaid(text: PacksText, needed: number): string {
  if (needed === 0) return text('leftNone');
  const clips = text('clipsOf', { count: needed });
  return needed > A_MINUTE
    ? text('leftMinutes', { clips, minutes: Math.ceil(needed / A_MINUTE) })
    : text('left', { clips });
}

function publishSaid(text: PacksText, pack: VoicePack, needed: number): string {
  if (pack.state === 'published') return text('publishLive');
  if (pack.state === 'superseded') return text('publishOld');
  return needed === 0
    ? text('publishReady')
    : text('publishNeeds', { clips: text('clipsOf', { count: needed }) });
}

export function ListenCard({
  pack,
  earlier,
  liveElsewhere,
  reviewer,
  onReviewer,
  onPublish,
  onStop,
  onOvertaken,
}: {
  pack: VoicePack;
  /** A version before it was published: its marks were kept for the sounds that did not change. */
  earlier: boolean;
  /** Another version is the one clinics hear. */
  liveElsewhere: boolean;
  reviewer: string;
  onReviewer: (name: string) => void;
  onPublish: () => void;
  onStop: (clip: PackClip) => void;
  onOvertaken: () => void;
}) {
  const text = usePacksText();
  const toast = useToast();
  const named = reviewer.trim().length >= NAME_MIN;
  const review = useReview({
    pack,
    reviewer: named ? reviewer.trim() : null,
    onOvertaken,
    onUnheard: () => {
      toast.show({ title: text('listenFailed'), type: 'error' });
    },
  });
  const needed = neededOf(pack);
  const live = pack.state === 'published';
  const blocking = pack.progress
    .filter((g) => g.group !== 'high')
    .reduce((sum, g) => sum + g.wrong, 0);
  const wrong = pack.progress.reduce((sum, g) => sum + g.wrong, 0);
  const download = async () => {
    const done = await review.download();
    toast.show(
      done
        ? { title: text('downloaded'), description: text('downloadedText'), type: 'success' }
        : { title: text('downloadFailed'), type: 'error' },
    );
  };
  return (
    <>
      {review.failed !== null && (
        <Callout tone="danger" icon="warning" title={text('markFailedTitle')}>
          {text(review.failed === 'noAnswer' ? 'markFailedText' : 'markRefusedText')}
        </Callout>
      )}
      {!live && blocking > 0 && (
        <Callout
          tone="warning"
          title={text('wrongTitle', { count: blocking })}
          data-testid="pack-wrong"
        >
          {text('wrongText')}
        </Callout>
      )}
      {pack.state === 'in_review' && earlier && needed > blocking && (
        <Callout
          tone="info"
          title={text('keptTitle', { clips: text('clipsOf', { count: needed - blocking }) })}
        >
          {text('keptText')}
        </Callout>
      )}
      <Panel
        data-testid="pack-listen"
        title={text('listen', { version: pack.version })}
        caption={text('listenText', { left: leftSaid(text, needed) })}
        action={
          <Input
            className="w-(--shifa-width-60) max-w-full"
            label={text('reviewer')}
            value={reviewer}
            maxLength={VOICE_PACK_RULES.reviewerMax}
            autoComplete="off"
            onValueChange={onReviewer}
          />
        }
      >
        <Bars pack={pack} />
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {review.loading ? (
            <Skeleton className="h-(--shifa-width-60) w-full" />
          ) : (
            <PlayerCard
              card={review.card}
              clip={review.clip}
              playing={review.playing}
              durationMs={review.durationMs}
              heard={review.heard}
              named={named}
              busy={review.busy}
              last={review.last}
              onWhy={review.setWhy}
              auto={review.auto}
              onAuto={review.setAuto}
              onPlay={review.play}
              onStop={review.stop}
              onMark={(verdict) => {
                // Clinics hear it now, or may: asked first, as from the list. A mark is of the sound
                // itself, so it also stops the one the published version shares with this one.
                const right = review.clip?.mark?.verdict === 'right' ? review.clip : null;
                const shared =
                  liveElsewhere && (right?.mark?.kept === true || pack.state === 'superseded');
                if (right && verdict === 'wrong' && (live || shared)) onStop(right);
                else void review.mark(verdict);
              }}
              onNext={review.next}
            />
          )}
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SegmentedControl
                aria-label={text('filter')}
                value={review.filter}
                items={FILTERS.map(({ value, word }) => ({ value, label: text(word) }))}
                onValueChange={review.setFilter}
              />
              {wrong > 0 && (
                <Button variant="secondary" size="sm" onClick={() => void download()}>
                  {text('download', { count: wrong })}
                </Button>
              )}
            </div>
            {review.unread ? (
              <Callout
                tone="danger"
                action={
                  <Button variant="secondary" size="sm" onClick={review.reread}>
                    {text('retry')}
                  </Button>
                }
              >
                {text('listFailed')}
              </Callout>
            ) : (
              !review.loading && (
                <ClipList
                  clips={review.clips}
                  total={review.total}
                  current={review.clip?.key ?? null}
                  live={live}
                  named={named}
                  whys={review.whys}
                  hasMore={review.hasMore}
                  busy={review.reading}
                  onChoose={review.choose}
                  onStop={onStop}
                  onMore={review.more}
                />
              )
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 border-t border-border-default pt-4">
          <Button
            variant="primary"
            size="lg"
            startIcon="check"
            disabled={!pack.allowed.includes('publish')}
            onClick={onPublish}
          >
            {text(live ? 'statePublished' : 'publish')}
          </Button>
          <span className="min-w-0 flex-1 basis-(--shifa-width-37-5) text-caption leading-body text-text-muted">
            {publishSaid(text, pack, needed)}
          </span>
        </div>
      </Panel>
    </>
  );
}
