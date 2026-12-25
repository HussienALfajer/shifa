// The review of a pack, clip by clip (slice A-10-05; spec A-10 criteria 9, 35, 43, 44): which clip is up,
// whether it was heard to its end, its mark, and the next one. A mark leaves the clip up until the
// server took it; then the list, its counts and the pack change here without reading them again.
import type { VoicePacksKey } from '@shifa/i18n';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { usePlayer } from '../../voice/player.ts';
import {
  type ClipFilter,
  type ClipPages,
  clipsKey,
  loadPackClip,
  type MarkedClip,
  markedIn,
  type PackClip,
  packListKey,
  packWrites,
  useClips,
  usePacksText,
  type Verdict,
  type VoicePack,
  wrongClips,
} from './data.ts';
import type { Why } from './player-card.tsx';
import { saveWrongList } from './wrong-list.ts';

export const FILTERS = [
  { value: 'waiting', word: 'filterWaiting' },
  { value: 'wrong', word: 'filterWrong' },
  { value: 'right', word: 'filterRight' },
  { value: 'all', word: 'filterAll' },
] as const satisfies readonly { value: ClipFilter; word: VoicePacksKey }[];

/** The next page is read this many clips before the end of what is here. */
const AHEAD = 10;

/** The answer of a mark, wherever the clip and its pack are held. */
export async function holdMark(
  queryClient: QueryClient,
  before: PackClip['mark'],
  { clip, pack }: MarkedClip,
): Promise<void> {
  // A page on its way holds the list as it was before this mark.
  await queryClient.cancelQueries({ queryKey: clipsKey(pack.id) });
  for (const { value } of FILTERS) {
    queryClient.setQueryData<ClipPages>(
      [...clipsKey(pack.id), value],
      (held) => held && markedIn(held, value, before, clip),
    );
  }
  queryClient.setQueryData<VoicePack[]>(packListKey, (held) =>
    held?.map((p) => (p.id === pack.id ? pack : p)),
  );
  // One that had not read anything yet begins again.
  void queryClient.refetchQueries({
    queryKey: clipsKey(pack.id),
    type: 'active',
    predicate: (query) => query.state.data === undefined,
  });
}

export function useReview({
  pack,
  reviewer,
  onOvertaken,
  onUnheard,
}: {
  pack: VoicePack;
  /** Null until the listener's name is written. */
  reviewer: string | null;
  onOvertaken: () => void;
  /** The sound could not be played. */
  onUnheard: () => void;
}) {
  const text = usePacksText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const card = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<ClipFilter>('waiting');
  const [chosen, setChosen] = useState<string | null>(null);
  /** The sound that was heard to its end. */
  const [heard, setHeard] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<'noAnswer' | 'overtaken' | null>(null);
  const [auto, setAuto] = useState(false);
  const [lastWrong, setLastWrong] = useState<PackClip | null>(null);
  const [whys, setWhys] = useState<ReadonlyMap<string, Why>>(new Map());
  const player = usePlayer(onUnheard);
  const read = useClips(pack.id, filter);

  const clips = read.data?.pages.flatMap((page) => page.items) ?? [];
  const at = Math.max(
    0,
    clips.findIndex((c) => c.key === chosen),
  );
  const clip = clips[at] ?? null;
  const more = () => {
    if (read.hasNextPage && !read.isFetchingNextPage) void read.fetchNextPage();
  };

  const play = (which: PackClip | null = clip) => {
    if (which === null) return;
    setFailed(null);
    setLastWrong(null);
    const { key, sha256 } = which;
    player.play(
      sha256,
      [{ key: sha256, afterMs: 0, load: () => loadPackClip(shell.api, pack.id, key) }],
      {
        onEnd: () => {
          setHeard(sha256);
        },
      },
    );
  };
  const show = (which: PackClip | null) => {
    player.stop();
    setChosen(which?.key ?? null);
    setHeard(null);
    if (clips.length - clips.findIndex((c) => c.key === which?.key) <= AHEAD) more();
  };
  /** The one after it, from the first again at the end; null when it is alone. */
  const after = () => (clips.length > 1 ? (clips[(at + 1) % clips.length] ?? null) : null);

  const mark = async (verdict: Verdict) => {
    if (clip === null || reviewer === null || busy) return;
    const next = after();
    setBusy(true);
    setFailed(null);
    const outcome = await packWrites(shell.api).mark(pack.id, clip, {
      verdict,
      playedToEnd: heard === clip.sha256,
      reviewer,
    });
    const cut = read.isFetchingNextPage;
    if (outcome.kind === 'ok') await holdMark(queryClient, clip.mark, outcome.value);
    setBusy(false);
    // The button pressed may be closed now: the keys go on working.
    card.current?.focus();
    if (outcome.kind !== 'ok') {
      setFailed(outcome.kind);
      if (outcome.kind === 'overtaken') {
        setHeard(null);
        onOvertaken();
      }
      return;
    }
    show(next);
    if (cut) void read.fetchNextPage();
    if (auto && next !== null) play(next);
    setLastWrong(verdict === 'wrong' ? outcome.value.clip : null);
  };

  return {
    card,
    clip,
    clips,
    total: read.data?.pages[0]?.counts[filter] ?? 0,
    loading: read.isPending,
    unread: read.isError && !read.data,
    reread: () => void read.refetch(),
    hasMore: read.hasNextPage,
    reading: read.isFetchingNextPage,
    more,
    filter,
    setFilter: (value: string) => {
      const asked = FILTERS.find((f) => f.value === value)?.value;
      if (asked === undefined) return;
      player.stop();
      setFilter(asked);
      setChosen(null);
      setHeard(null);
    },
    playing: clip !== null && player.playing === clip.sha256,
    durationMs: player.durationMs,
    heard: clip !== null && heard === clip.sha256,
    play: () => {
      play();
    },
    stop: player.stop,
    choose: (which: PackClip) => {
      show(which);
      setLastWrong(null);
      card.current?.focus();
    },
    next: () => {
      show(after() ?? clip);
      setLastWrong(null);
    },
    mark,
    busy,
    failed,
    auto,
    setAuto,
    last: lastWrong && { clip: lastWrong, why: whys.get(lastWrong.key) ?? null },
    whys,
    setWhy: (why: Why | null) => {
      if (lastWrong === null) return;
      setWhys((held) => {
        const kept = new Map(held);
        if (why === null) kept.delete(lastWrong.key);
        else kept.set(lastWrong.key, why);
        return kept;
      });
    },
    /** Every wrong clip as a file for the generator; false when it could not be read. */
    download: async (): Promise<boolean> => {
      try {
        const wrong = await wrongClips(shell.api, pack.id);
        const why = (key: string) => {
          const word = whys.get(key);
          return word === undefined ? null : text(word);
        };
        saveWrongList(
          pack.version,
          wrong.map((c) => ({ key: c.key, text: c.text, why: why(c.key) })),
        );
        return true;
      } catch {
        return false;
      }
    },
  };
}
