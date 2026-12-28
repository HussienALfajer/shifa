// The dark room: what is said to the patient, and the way from one thing to the next.
import type { Turn } from '../jaw/pose.ts';
import type { View } from '../jaw/stage.ts';
import { type GumNews, GumToday } from './gum-today.tsx';
import { type Story, sinceThen } from './stories.ts';

type Time = View['time'];
/** How the mouth is looked at while it is explained. */
export interface Look {
  time: Time;
  turn: Turn;
  /** The jaw was turned by hand, so no view is the chosen one. */
  byHand: boolean;
  /** The gum clear over the whole mouth, or one tooth opened. */
  clear: boolean;
  open: boolean;
  pockets: boolean;
  /** How many times nearer. */
  zoom: number;
  /** The jaw goes once round by itself. */
  spin: boolean;
}
export const FAR = 3;
export const nearer = (zoom: number, by: number) => Math.min(FAR, Math.max(1, zoom * by));
const FRONT: Turn = { yaw: 0, pitch: 3, jaw: 0 };
export const FIRST_LOOK: Look = {
  time: 'now',
  turn: FRONT,
  byHand: false,
  clear: false,
  open: false,
  pockets: false,
  zoom: 1,
  spin: false,
};
/** The treatment is hidden until the tooth or the bone is made clear. */
const deepIn = (s: Story) => s.after !== undefined && (s.inside || s.implant);
/** The side of the mouth where a tooth stands. */
const towards = (n: number): Turn => ({
  yaw: [1, 4].includes(Math.floor(n / 10)) ? 62 : -62,
  pitch: 5,
  jaw: 0,
});
/** Where a story opens; the way the jaw is turned is asked anew each time. */
export function lookAt(
  list: readonly Story[],
  id: string | undefined,
  gums: boolean,
  pockets: boolean,
): Look {
  const next = list.find((s) => s.id === id);
  // With nothing wrong to show now, the plan is what there is to see.
  const both = next?.after !== undefined && next.tone === 'planned';
  // The whole mouth is first seen from the side of its deepest pocket.
  const worst = gums && next === undefined ? list.find((s) => s.gum)?.n : undefined;
  return {
    ...FIRST_LOOK,
    turn: worst === undefined ? { ...FIRST_LOOK.turn } : towards(worst),
    pockets,
    time: both ? 'both' : 'now',
    open: both && deepIn(next),
  };
}
const PAST: readonly { value: Time; name: string }[] = [
  { value: 'now', name: 'الآن' },
  { value: 'both', name: 'قارن بالفحص السابق' },
];
const TIMES: readonly { value: Time; name: string }[] = [
  { value: 'now', name: 'الآن' },
  { value: 'both', name: 'قارن' },
  { value: 'after', name: 'بعد العلاج' },
];
function Told({
  story,
  time,
  open,
  date,
  onTime,
  onOpen,
}: {
  story: Story;
  time: Time;
  /** Of the last gum exam. */
  date: string | undefined;
  /** Undefined where the drawing cannot be opened. */
  open: boolean | undefined;
  onTime: (t: Time) => void;
  onOpen: () => void;
}) {
  const times = story.after ? TIMES : story.was === undefined ? undefined : PAST;
  const { gum, was } = story;
  const then = time === 'both' && gum && was !== undefined && date;
  return (
    <div className="told">
      <div aria-live="polite">
        <h2>
          {story.title} <small>{story.name}</small>
        </h2>
        {time === 'after' || story.now === '' ? null : (
          <p>{then ? sinceThen(was, gum.depth, then, story.implant) : story.now}</p>
        )}
        {(time === 'now' && story.now !== '') || !story.after ? null : <p>{story.after}</p>}
      </div>
      <div className="told-tools">
        {times ? (
          <fieldset className="pair" aria-label="قبل وبعد">
            {times.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={time === t.value}
                onClick={() => {
                  onTime(t.value);
                }}
              >
                {t.name}
              </button>
            ))}
          </fieldset>
        ) : null}
        {open === undefined ? null : (
          <button type="button" className="pill" aria-pressed={open} onClick={onOpen}>
            {story.gum || story.roots ? 'الجذور والعظم' : 'داخل السن'}
          </button>
        )}
      </div>
    </div>
  );
}

function Play({
  list,
  story,
  ended,
  plain,
  onStory,
}: {
  list: readonly Story[];
  story: Story | undefined;
  ended: boolean;
  plain: boolean;
  /** `end`: past the last one. */
  onStory: (s: Story | undefined, end?: boolean) => void;
}) {
  if (list.length === 0) {
    return (
      <p className="told-none">
        {plain ? 'لا شيء مسجّل يحتاج شرحًا.' : 'لا شيء مسجّل يحتاج شرحًا. اسحب الفم لتديره.'}
      </p>
    );
  }
  const i = list.findIndex((s) => s.id === story?.id);
  return (
    <div className="play">
      <button
        type="button"
        className="pill"
        disabled={i <= 0}
        onClick={() => {
          onStory(list[i - 1]);
        }}
      >
        السابق
      </button>
      <div className="stops">
        {list.map((s) => (
          <button
            key={s.id}
            type="button"
            dir="ltr"
            aria-label={`${s.title}، ${s.name}`}
            aria-pressed={story?.id === s.id}
            data-tone={s.tone}
            onClick={() => {
              onStory(s);
            }}
          >
            {s.n}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="pill go"
        onClick={() => {
          onStory(list[i + 1], i === list.length - 1);
        }}
      >
        {story === undefined
          ? ended
            ? 'أعد الشرح'
            : 'ابدأ الشرح'
          : i === list.length - 1
            ? 'انتهى'
            : 'التالي'}
      </button>
      {story ? (
        <button
          type="button"
          className="pill"
          onClick={() => {
            onStory(undefined);
          }}
        >
          الفم كله
        </button>
      ) : null}
    </div>
  );
}

const VIEWS: readonly { name: string; turn: Turn }[] = [
  { name: 'أمام', turn: FRONT },
  { name: 'يمين المريض', turn: { yaw: 62, pitch: 5, jaw: 0 } },
  { name: 'يسار المريض', turn: { yaw: -62, pitch: 5, jaw: 0 } },
  { name: 'من الداخل', turn: { yaw: 180, pitch: 8, jaw: 0 } },
  { name: 'فم مفتوح', turn: { yaw: 0, pitch: 4, jaw: 1 } },
];
function Views({
  turn,
  clear,
  gums,
  onTurn,
  onClear,
  onGums,
}: {
  /** Undefined once the jaw was turned by hand. */
  turn: Turn | undefined;
  clear: boolean;
  gums: boolean | undefined;
  onTurn: (t: Turn) => void;
  onClear: () => void;
  onGums: () => void;
}) {
  return (
    <fieldset className="views" aria-label="زاوية النظر">
      {VIEWS.map((v) => (
        <button
          key={v.name}
          type="button"
          className="pill"
          aria-pressed={turn?.yaw === v.turn.yaw && turn.jaw === v.turn.jaw}
          onClick={() => {
            onTurn({ ...v.turn });
          }}
        >
          {v.name}
        </button>
      ))}
      <button type="button" className="pill" aria-pressed={clear} onClick={onClear}>
        الجذور والعظم
      </button>
      {gums === undefined ? null : (
        <button type="button" className="pill" aria-pressed={gums} onClick={onGums}>
          جيوب اللثة
        </button>
      )}
    </fieldset>
  );
}

/** Turning, coming nearer and going back to the first look, always in reach. */
export function Turner({ look, onLook }: { look: Look; onLook: (change: Partial<Look>) => void }) {
  return (
    <fieldset className="turner" aria-label="تدوير وتكبير">
      <button
        type="button"
        className="pill"
        aria-pressed={look.spin}
        onClick={() => {
          onLook({ spin: !look.spin, byHand: true });
        }}
      >
        {look.spin ? (
          'أوقف الدوران'
        ) : (
          <>
            أدر الفم <bdi dir="ltr">360°</bdi>
          </>
        )}
      </button>
      <button
        type="button"
        className="pill"
        disabled={look.zoom >= FAR}
        onClick={() => {
          onLook({ zoom: nearer(look.zoom, 1.35) });
        }}
      >
        كبّر +
      </button>
      <button
        type="button"
        className="pill"
        disabled={look.zoom <= 1}
        onClick={() => {
          onLook({ zoom: nearer(look.zoom, 1 / 1.35) });
        }}
      >
        صغّر −
      </button>
      <button
        type="button"
        className="pill"
        disabled={!look.byHand && look.zoom === 1}
        onClick={() => {
          onLook({ turn: { ...FRONT }, zoom: 1, spin: false, byHand: false });
        }}
      >
        أعد الوضع
      </button>
    </fieldset>
  );
}

/** What was told, once more in short: what is found, and what is done about it. */
function Summary({ list, also }: { list: readonly Story[]; also: readonly string[] }) {
  return (
    <div className="told-all" aria-live="polite">
      <h2>الخلاصة</h2>
      <ul>
        {list.map((s) => (
          <li key={s.id} data-tone={s.tone}>
            <b>
              {s.name} <small>{`السن ${String(s.n)}`}</small>
            </b>
            <span>{s.after ?? s.now}</span>
          </li>
        ))}
        {also.length > 0 ? (
          <li data-tone="planned">
            <b>الفم كله</b>
            <span>{`${also.join('، ')}.`}</span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/** What lies over the dark stage. */
export function Dock({
  dock,
  list,
  story,
  look,
  news,
  ended = false,
  plain = false,
  also = [],
  onStory,
  onLook,
}: {
  dock: (el: HTMLElement | null) => void;
  list: readonly Story[];
  story: Story | undefined;
  look: Look;
  /** What the gum exam says; undefined without one. */
  news: GumNews | undefined;
  /** Everything was told: what was said, in one list. */
  ended?: boolean;
  /** The flat drawing: nothing to turn or to open. */
  plain?: boolean;
  /** What is for the whole mouth, said at the end. */
  also?: readonly string[];
  onStory: (s: Story | undefined, end?: boolean) => void;
  onLook: (change: Partial<Look>) => void;
}) {
  return (
    <div className="dock" ref={dock}>
      {story ? (
        <Told
          story={story}
          time={look.time}
          open={plain ? undefined : look.open}
          date={news?.since?.date}
          onTime={(time) => {
            onLook(time !== 'now' && deepIn(story) ? { time, open: true } : { time });
          }}
          onOpen={() => {
            onLook({ open: !look.open });
          }}
        />
      ) : ended ? (
        <Summary list={list} also={also} />
      ) : plain ? null : (
        <>
          {news && look.pockets ? <GumToday news={news} /> : null}
          <Views
            turn={look.byHand ? undefined : look.turn}
            clear={look.clear}
            gums={news ? look.pockets : undefined}
            onTurn={(turn) => {
              onLook({ turn, byHand: false, spin: false });
            }}
            onClear={() => {
              onLook({ clear: !look.clear });
            }}
            onGums={() => {
              onLook({ pockets: !look.pockets });
            }}
          />
        </>
      )}
      <Play list={list} story={story} ended={ended} onStory={onStory} plain={plain} />
    </div>
  );
}
