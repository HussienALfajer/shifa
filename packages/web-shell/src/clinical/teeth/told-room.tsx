// «شرح للمريض» (slice B-01-07; spec B-01b criteria 7–10; design/screens/dental-chart/explain-*): a dark
// room over the page with the mouth alone in it: the whole of it, then each tooth as it is now and
// after its treatment, in plain words, and at the end what was told. No price, no clinical note and no
// other patient is here, nothing is written from here, and leaving gives back the page as it was.
import { patientWide, shownOf, standing, treatedMarks } from '@shifa/dental-chart';
import {
  firstLook,
  marksOf,
  mouthWords,
  nearer,
  type ToldLook,
  ToldMouth,
  useDrawing,
} from '@shifa/mouth';
import { Button, cn } from '@shifa/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useBelowDesktop } from '../../auth/media.ts';
import { type DentalText, sayOf } from './text.ts';
import { toldKey } from './told-dialog.tsx';
import { FullScreen, PILL, Play, Story, Summary, Turner, Views } from './told-parts.tsx';
import type { Telling } from './use-reading.ts';

export function ToldRoom({
  telling,
  inVisit,
  text,
  onClose,
}: {
  telling: Telling;
  /** It was opened from the visit; else from the patient's file. */
  inVisit: boolean;
  text: DentalText;
  onClose: () => void;
}) {
  const { mouth, list, first } = telling;
  const { drawing, onFail } = useDrawing();
  const isFlat = drawing === 'flat';
  const isWide = !useBelowDesktop();
  const [at, setAt] = useState(() =>
    first === null ? -1 : list.findIndex((t) => toldKey(t) === toldKey(first)),
  );
  const [isEnded, setEnded] = useState(false);
  const story = list[at] ?? null;
  const [look, put] = useState<ToldLook>(() => firstLook(story));
  const setLook = (change: Partial<ToldLook>) => {
    put((held) => ({ ...held, ...change }));
  };
  const { teeth, records } = mouth;
  const now = useMemo(() => marksOf(teeth, shownOf(records, 'existing')), [teeth, records]);
  const after = useMemo(() => treatedMarks(marksOf(teeth, standing(records))), [teeth, records]);
  const words = useMemo(() => {
    const { mouth: name, building, right, left } = mouthWords(sayOf(text));
    return { mouth: name, building, right, left, now: text('time_now'), after: text('time_after') };
  }, [text]);
  const wide = useMemo(() => patientWide(mouth).map((w) => w.text), [mouth]);

  const dialog = useRef<HTMLDialogElement>(null);
  const room = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const own = dialog.current;
    // Over the whole page, the visit's bar and its keys too: nothing is recorded from here.
    if (own !== null && !own.open) own.showModal();
    return () => {
      own?.close();
    };
  }, []);

  const go = (next: number | null) => {
    const isPast = next !== null && next >= list.length;
    const to = next === null || isPast ? -1 : next;
    setEnded(isPast);
    setAt(to);
    put(firstLook(list[to] ?? null));
  };
  const split = story !== null && story.after !== null && look.time === 'both';
  // At the end the words alone fill a flat screen.
  const hasStage = !(isFlat && isEnded);
  const shared = { look, setLook, text };
  const hint = isEnded ? 'roomHintDone' : isFlat ? 'roomHintFlat' : 'roomHint';
  return (
    <dialog
      ref={dialog}
      aria-label={text('tell')}
      data-testid="told-room"
      data-theme="dark"
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none border-0 p-0 font-ui text-text-default"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div
        ref={room}
        className="told-room flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 md:p-5"
      >
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" className={PILL} onClick={onClose}>
            {text(inVisit ? 'roomBack' : 'roomBackChart')}
          </Button>
          <p
            className={cn(
              'm-0 min-w-0 flex-1 text-data leading-body text-text-muted max-md:order-last max-md:basis-full',
              // On a phone that line is the story's.
              story !== null && 'max-md:hidden',
            )}
          >
            {list.length === 0 && isFlat ? '' : text(hint)}
          </p>
          <FullScreen of={room} text={text} />
        </div>
        <div className="told-scene relative flex min-h-0 flex-1 flex-col gap-3 rounded-overlay border border-border-default p-3">
          {hasStage && (
            <div className="told-place min-h-0 flex-1">
              <ToldMouth
                drawing={drawing}
                teeth={teeth}
                now={now}
                after={after}
                story={story}
                look={look}
                words={words}
                onPress={(n) => {
                  const next = list.findIndex((t) => t.tooth === n);
                  if (next >= 0 && next !== at) go(next);
                }}
                onTurned={() => {
                  setLook({ byHand: true, spin: false });
                }}
                onZoom={(by) => {
                  put((held) => ({ ...held, zoom: nearer(held.zoom, by) }));
                }}
                onSpun={() => {
                  setLook({ spin: false });
                }}
                onFail={onFail}
              />
            </div>
          )}
          {!isFlat && !(split && isWide) && <Turner {...shared} />}
          <div
            className={cn(
              'flex min-w-0 flex-col gap-3 rounded-overlay border border-border-default bg-bg-surface/60 px-4 py-3',
              !hasStage && 'my-auto',
            )}
          >
            {story !== null ? (
              <Story {...shared} story={story} isFlat={isFlat} />
            ) : isEnded ? (
              <Summary list={list} wide={wide} text={text} />
            ) : (
              !isFlat && <Views {...shared} />
            )}
            <Play list={list} at={at} isEnded={isEnded} isFlat={isFlat} text={text} onStory={go} />
          </div>
        </div>
      </div>
    </dialog>
  );
}
