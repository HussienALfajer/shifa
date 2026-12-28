// The screen of teeth and gums: recorded in the clinic's light, explained in a dark room.
import { useEffect, useMemo, useRef, useState } from 'react';
import { archTeeth, type Chart } from '../dental/model.ts';
import type { Face } from '../jaw/lens.ts';
import type { Content, View } from '../jaw/stage.ts';
import { better, type Exam, keyOf, sitesOf, worse } from '../perio/model.ts';
import { type Before, useEntry } from '../perio/use-entry.ts';
import { surfaceName } from '../words.ts';
import { Bar, PHONE_LINE, PICKED_LINE, WIDE_LINE } from './bar.tsx';
import { Dock, FIRST_LOOK, type Look, nearer, Turner, towards } from './explain.tsx';
import { GumCard } from './gum-card.tsx';
import { gumLine } from './gum-line.ts';
import { gumNews } from './gum-today.tsx';
import { Names, Twin } from './overlay.tsx';
import { marks, measuredSites, only, type Shown, treated } from './records.ts';
import { StageView } from './stage-view.tsx';
import { stories } from './stories.ts';
import { GumStrip, TeethStrip } from './strip.tsx';
import { TeethPanel } from './teeth-panel.tsx';
import type { Tool } from './tools.tsx';
import { mouthStops, Tour } from './tour.tsx';
import { gumKey, useDark, useHeight, useInSight, useKeys, useRoom, useTyped } from './use-page.ts';
import { useTeeth } from './use-teeth.ts';

const NONE: Exam = {};
const NO_TEETH: readonly number[] = [];
/** Room between the jaws and what lies over them, in pixels. */
const GAP = 24;

export function MouthScreen({
  chart,
  canUndo,
  onChart,
  onUndo,
  exam,
  before,
  beforeDate,
  skipped,
  examPast,
  onExamPast,
  onExam,
  onSkip,
  opens = 'teeth',
  onTour,
  onUnsaved,
}: {
  chart: Chart;
  canUndo: boolean;
  onChart: (next: Chart) => void;
  onUndo: () => void;
  exam: Exam;
  before: Exam;
  beforeDate: string | undefined;
  skipped: readonly number[];
  examPast: readonly Before[];
  onExamPast: (next: readonly Before[]) => void;
  onExam: (next: Exam) => void;
  onSkip: (n: number) => void;
  /** Where the screen opens. */
  opens?: 'teeth' | 'gums';
  /** The walk was asked for. */
  onTour?: () => void;
  /** Something is chosen or asked for, and not recorded. */
  onUnsaved?: (is: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const room = useRoom(root);
  const phone = room === 'phone';
  const [explain, setExplain] = useState(false);
  const [gums, setGums] = useState(opens === 'gums');
  const [shown, setShown] = useState<Shown>('all');
  const [compare, setCompare] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [tour, setTour] = useState(false);
  const [told, setTold] = useState<string | undefined>(undefined);
  const [look, setLook] = useState<Look>(FIRST_LOOK);
  const [over, setOver] = useState('');
  const [lens, setLens] = useState<HTMLCanvasElement | null>(null);
  const [dock, dockHeight] = useHeight();

  const teeth = useTeeth(chart, (next, at) => {
    // What was just recorded is never hidden by the filter under the mouth.
    if (at && shown !== 'all' && shown !== at) setShown('all');
    onChart(next);
  });
  const waits = teeth.asked !== undefined || teeth.surfaces.length > 0 || teeth.span.length > 0;
  useEffect(() => {
    onUnsaved?.(waits);
  }, [onUnsaved, waits]);
  const whole = useMemo(() => measuredSites(chart, skipped), [chart, skipped]);
  const entry = useEntry({ exam, whole, past: examPast, onPast: onExamPast, onExam, onSkip });
  const n = gums ? (entry.at?.n ?? entry.bleedAt?.n ?? teeth.n) : teeth.n;
  const old = compare ? before : NONE;
  const deeper = useMemo(() => worse(exam, old, whole), [exam, old, whole]);
  const lighter = useMemo(() => better(exam, old, whole).length, [exam, old, whole]);
  const list = useMemo(() => {
    const all = stories(chart, exam, before, skipped);
    // From the gum, the gum is told first.
    return gums ? [...all.filter((s) => s.gum), ...all.filter((s) => !s.gum)] : all;
  }, [chart, exam, before, skipped, gums]);
  const story = explain ? list.find((s) => s.id === told) : undefined;

  const content = useMemo<Content>(
    () => ({
      rec: marks(explain ? chart : only(chart, shown)),
      after: marks(treated(chart)),
      exam,
      old: before,
      worse: new Set(deeper.map(keyOf)),
      skipped,
    }),
    [chart, exam, before, deeper, skipped, shown, explain],
  );
  const { site: at, surface } = { site: entry.at, surface: teeth.surfaces.at(-1) };
  const front = n !== undefined && n % 10 <= 3;
  const face: Face = gums
    ? at?.side === 'lingual'
      ? 'tongue'
      : 'cheek'
    : surface === 'B' || (front && surface !== 'O' && surface !== 'L')
      ? 'cheek'
      : surface === 'L'
        ? 'tongue'
        : 'top';
  const foot = explain && room === 'wide' ? dockHeight + GAP : 0;
  const view = useMemo<View>(
    () => ({
      mode: explain ? 'explain' : 'record',
      gums: explain ? look.pockets && !story : gums,
      chosen: n,
      picked: teeth.surfaces,
      also: gums ? NO_TEETH : teeth.span,
      site: at,
      story,
      clear: explain && !story && look.clear,
      open: story !== undefined && look.open,
      time: look.time,
      lens,
      face,
      foot,
      turn: look.turn,
      zoom: look.zoom,
      spin: look.spin,
    }),
    [explain, look, gums, n, teeth.surfaces, teeth.span, at, story, lens, face, foot],
  );

  useDark(explain);

  const tell = (id: string | undefined) => {
    setTold(id);
    // The way the jaw is turned is asked anew each time.
    const next = list.find((s) => s.id === id);
    // With nothing wrong to show now, the plan is what there is to see.
    const both = next?.after !== undefined && next.tone === 'planned';
    // The whole mouth is first seen from the side of its deepest pocket.
    const worst = gums && next === undefined ? list.find((s) => s.gum)?.n : undefined;
    setLook({
      ...FIRST_LOOK,
      turn: worst === undefined ? { ...FIRST_LOOK.turn } : towards(worst),
      pockets: look.pockets,
      time: both ? 'both' : 'now',
      open: both && next.inside,
    });
  };
  const enter = (to: boolean, first?: string) => {
    setExplain(to);
    setSheet(false);
    setTour(false);
    teeth.drop();
    tell(first);
  };
  const toGums = (to: boolean) => {
    setGums(to);
    setTour(false);
    setSheet(false);
    setLook({ ...look, pockets: to });
    teeth.drop();
    if (!to) teeth.choose(n);
  };
  // The mouth, the numbers and the keys have to be in sight together.
  useInSight(root, gums && !explain && !phone);
  const toTooth = (tooth: number) => {
    const first = sitesOf(tooth).map((site) => ({ n: tooth, side: 'buccal' as const, site }));
    if (!whole.some((s) => s.n === tooth)) return false;
    entry.go(first.find((s) => exam[keyOf(s)]?.[entry.field] === undefined) ?? first[0]);
    return true;
  };
  const undo = () => {
    if (gums) entry.undo();
    else {
      onUndo();
      teeth.undone();
    }
  };
  const [typed, type] = useTyped((number) => {
    const there = archTeeth(chart, true).concat(archTeeth(chart, false)).includes(number);
    teeth.choose(there ? number : undefined);
    if (!there) teeth.say(`لا سن برقم ${String(number)} في هذا الفم.`);
  });
  useKeys((e) => {
    if (e.key === 'Escape') {
      if (tour) setTour(false);
      else if (explain) enter(false);
      else if (sheet) setSheet(false);
      else teeth.drop();
      return;
    }
    if (explain) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (gums)
      gumKey(e, {
        ...entry,
        goOn: () => {
          entry.go(entry.resume);
        },
      });
    else if (/^\d$/.test(e.key)) type(e.key);
  });

  const hands = {
    press: (tooth: number, s?: Parameters<typeof teeth.pick>[0]) => {
      if (explain) {
        const next = list.find((x) => x.n === tooth && x.id !== told);
        if (next) tell(next.id);
        return;
      }
      if (gums && !toTooth(tooth)) return;
      // A tooth on a phone is smaller than a finger: the press only opens it, large.
      if (!gums) teeth.press(tooth, phone ? undefined : s);
      if (phone && !teeth.bridging) setSheet(true);
    },
    near: (s: Parameters<typeof teeth.pick>[0]) => {
      if (!gums) teeth.pick(s);
    },
    hover: (
      found: { n: number; surface: Parameters<typeof teeth.pick>[0] | undefined } | undefined,
    ) => {
      const name = found?.surface && !gums ? `، السطح ${surfaceName(found.n, found.surface)}` : '';
      setOver(found ? `السن ${String(found.n)}${name}` : '');
    },
    turned: () => {
      setLook((old) => ({ ...old, byHand: true, spin: false }));
    },
    zoom: (by: number) => {
      setLook((old) => ({ ...old, zoom: nearer(old.zoom, by) }));
    },
    spun: () => {
      setLook((old) => ({ ...old, spin: false }));
    },
  };
  const takeTool = (t: Tool) => {
    // On a phone the sheet covers the mouth, where the teeth of a bridge are pressed.
    if (phone && t === 'bridge') setSheet(false);
    teeth.take(t);
  };
  const tale = gums ? undefined : list.find((s) => s.n === n);

  const line = (
    <p className="line" aria-live="polite">
      {typed === '' ? (
        gums ? (
          over || gumLine(entry, exam)
        ) : (
          teeth.said ||
          (teeth.surfaces.length > 0 ? PICKED_LINE[teeth.layer] : over) ||
          (phone ? PHONE_LINE[sheet ? 'open' : 'shut'] : WIDE_LINE)
        )
      ) : (
        <b dir="ltr">{`${typed}_`}</b>
      )}
    </p>
  );
  const panel = gums ? (
    <GumCard
      n={n}
      chart={chart}
      skipped={skipped}
      whole={whole}
      exam={exam}
      before={old}
      entry={entry}
      phone={phone}
      lens={setLens}
      onExplain={() => {
        enter(true);
      }}
    />
  ) : (
    <TeethPanel
      chart={chart}
      teeth={teeth}
      lens={setLens}
      onTool={takeTool}
      onExplain={
        tale
          ? () => {
              enter(true, tale.id);
            }
          : undefined
      }
    />
  );
  const strip = gums ? (
    <GumStrip
      exam={exam}
      whole={whole}
      before={before}
      beforeDate={beforeDate}
      compare={compare}
      deeper={deeper}
      lighter={lighter}
      skipped={skipped}
      onCompare={() => {
        setCompare(!compare);
      }}
      onSite={(s) => {
        entry.pick(s, 'depth');
      }}
      onTakeBack={entry.takeBack}
    />
  ) : (
    <TeethStrip shown={shown} onShown={setShown} />
  );
  const making = phone && teeth.span.length > 1;
  /** Two pictures side by side: turning buttons would lie on one of them. */
  const split = story && look.time === 'both' && (story.after ?? story.was) !== undefined;

  return (
    <div
      ref={root}
      className="mouth"
      data-mode={explain ? 'explain' : 'record'}
      data-room={room}
      data-gums={gums}
      data-tour-on={tour}
      data-theme={explain ? 'dark' : undefined}
    >
      <Bar
        explain={explain}
        gums={chart.dentition === 'primary' ? undefined : gums}
        line={phone && sheet ? null : line}
        canUndo={gums ? entry.canUndo : canUndo}
        tour={tour}
        onExplain={enter}
        onGums={toGums}
        onUndo={undo}
        onTour={() => {
          setSheet(false);
          if (!tour) onTour?.();
          setTour(!tour);
        }}
      />
      <div className="main">
        <StageView content={content} view={view} hands={hands}>
          {explain ? null : <Names />}
          {split ? <Twin foot={foot} was={story.was} now={story.gum?.depth} /> : null}
        </StageView>
        {explain && !(split && room === 'wide') ? (
          <Turner
            look={look}
            onLook={(change) => {
              setLook({ ...look, ...change });
            }}
          />
        ) : null}
        {tour ? (
          <Tour
            key={String(gums)}
            stops={mouthStops(gums, beforeDate !== undefined)}
            onStop={phone ? setSheet : undefined}
            onEnd={() => {
              setTour(false);
              setSheet(false);
            }}
          />
        ) : null}
        {explain ? (
          <Dock
            dock={dock}
            list={list}
            story={story}
            look={look}
            news={gumNews(exam, before, beforeDate, whole)}
            onStory={(s) => {
              tell(s?.id);
            }}
            onLook={(change) => {
              setLook({ ...look, ...change });
            }}
          />
        ) : (
          strip
        )}
      </div>
      {explain ? null : phone ? (
        <section className="sheet" data-open={sheet || making} aria-label="السن المختار">
          <button
            type="button"
            className="shut"
            aria-label="إغلاق"
            onClick={() => {
              setSheet(false);
              if (making) teeth.drop();
            }}
          >
            ×
          </button>
          {line}
          {panel}
        </section>
      ) : (
        <aside>{panel}</aside>
      )}
    </div>
  );
}
