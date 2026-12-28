// The screen of teeth and gums: recorded in the clinic's light, explained in a dark room.
import { useEffect, useMemo, useRef, useState } from 'react';
import { archTeeth } from '../dental/model.ts';
import { better, keyOf, sitesOf, worse } from '../perio/model.ts';
import { useEntry } from '../perio/use-entry.ts';
import { FlatMouth } from '../visit/flat-mouth.tsx';
import { FlatTold } from '../visit/flat-told.tsx';
import { surfaceName } from '../words.ts';
import { Bar, Line, teethLine } from './bar.tsx';
import { Beside } from './beside.tsx';
import { Dock, FIRST_LOOK, type Look, lookAt, nearer, Turner } from './explain.tsx';
import { GumCard } from './gum-card.tsx';
import { gumLine } from './gum-line.ts';
import { gumNews } from './gum-today.tsx';
import { Names, Twin } from './overlay.tsx';
import { type MouthProps, NONE } from './props.ts';
import { measuredSites, type Shown, treated } from './records.ts';
import { StageView } from './stage-view.tsx';
import { stories } from './stories.ts';
import { GumStrip, TeethStrip } from './strip.tsx';
import { TeethPanel } from './teeth-panel.tsx';
import type { Tool } from './tools.tsx';
import { mouthStops, Tour } from './tour.tsx';
import {
  gumKey,
  keepKeys,
  useDark,
  useHeight,
  useInSight,
  useKeys,
  useRoom,
  useTyped,
} from './use-page.ts';
import { useStage } from './use-stage.ts';
import { useTeeth } from './use-teeth.ts';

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
  visit,
}: MouthProps) {
  const root = useRef<HTMLDivElement>(null);
  const room = useRoom(root);
  const phone = room === 'phone';
  const [explain, setExplain] = useState(false);
  const [gums, setGums] = useState(opens === 'gums');
  const [shown, setShown] = useState<Shown>('all');
  const [compare, setCompare] = useState(true);
  const [ended, setEnded] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [tour, setTour] = useState(false);
  const [told, setTold] = useState<string | undefined>(undefined);
  const [look, setLook] = useState<Look>(FIRST_LOOK);
  const [over, setOver] = useState('');
  const [lens, setLens] = useState<HTMLCanvasElement | null>(null);
  const [dock, dockHeight] = useHeight();

  const teeth = useTeeth(
    chart,
    (next, at) => {
      // What was just recorded is never hidden by the filter under the mouth.
      if (at && shown !== 'all' && shown !== at) setShown('all');
      onChart(next);
    },
    visit !== undefined,
  );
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
    if (visit) return visit.told;
    const all = stories(chart, exam, before, skipped);
    // From the gum, the gum is told first.
    return gums ? [...all.filter((s) => s.gum), ...all.filter((s) => !s.gum)] : all;
  }, [chart, exam, before, skipped, gums, visit?.told]);
  const story = explain ? list.find((s) => s.id === told) : undefined;

  const { content, view, foot } = useStage({
    chart,
    exam,
    before,
    deeper,
    skipped,
    shown,
    visit,
    explain,
    look,
    gums,
    n,
    teeth,
    site: entry.at,
    story,
    lens,
    room,
    dockHeight,
  });

  useDark(explain);

  const tell = (id: string | undefined, end = false) => {
    setEnded(end);
    setTold(id);
    setLook(lookAt(list, id, gums, look.pockets));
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
    if (there && visit?.many) visit.onMany(number);
    else teeth.choose(there ? number : undefined);
    if (!there) teeth.say(`لا سن برقم ${String(number)} في هذا الفم.`);
  });
  useKeys((e) => {
    // A note is being written, or a question is open: the keys belong to it.
    if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [role$="dialog"]'))
      return;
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
    else type(e.key);
  });

  const hands = {
    press: (tooth: number, s?: Parameters<typeof teeth.pick>[0]) => {
      if (explain) {
        const next = list.find((x) => x.n === tooth && x.id !== told);
        if (next) tell(next.id);
        return;
      }
      if (visit?.many) {
        visit.onMany(tooth);
        return;
      }
      if (gums && !toTooth(tooth)) return;
      // A tooth on a phone is smaller than a finger: the press only opens it, large.
      if (!gums) teeth.press(tooth, phone || visit?.readOnly ? undefined : s);
      if (phone && !teeth.bridging) setSheet(true);
    },
    near: (s: Parameters<typeof teeth.pick>[0]) => {
      if (!gums && !visit?.readOnly) teeth.pick(s);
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

  const words = gums
    ? (entry.note === undefined && !entry.last && over) || gumLine(entry, exam)
    : teeth.said || teethLine(teeth, over, phone ? sheet : undefined, visit?.readOnly);
  const line = <Line typed={typed}>{words}</Line>;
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
  ) : visit ? (
    visit.panel({ teeth, lens: setLens, phone, takeTool })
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
      onDry={entry.restIsDry}
    />
  ) : visit ? (
    visit.strip(shown, setShown, { teeth, phone })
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
      onMouseDown={keepKeys}
    >
      <Bar
        explain={explain}
        tell={
          visit && {
            now: () => {
              // The chosen tooth is told at once; of the whole mouth it is first chosen what is told.
              if (tale) enter(true, tale.id);
              else
                visit.onTell(() => {
                  enter(true);
                });
            },
          }
        }
        gums={visit || chart.dentition === 'primary' ? undefined : gums}
        line={phone && sheet ? null : line}
        canUndo={visit?.readOnly ? undefined : gums ? entry.canUndo : canUndo}
        tour={tour}
        hint={ended ? 'هذا ما شُرح.' : visit?.flat ? 'اضغط «التالي» لتنتقل بين الأسنان.' : undefined}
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
        {visit?.flat && story ? (
          <FlatTold
            now={visit.paint(chart, 'existing')}
            after={treated(visit.paint(chart, 'all'))}
            n={story.n}
            buried={story.buried === true}
            time={look.time}
          />
        ) : visit?.flat ? (
          <FlatMouth
            chart={visit.paint(chart, explain ? 'existing' : shown)}
            view={view}
            signs={explain ? NONE : visit.signs(shown)}
            press={hands.press}
          />
        ) : (
          <StageView content={content} view={view} hands={hands}>
            {explain ? null : <Names />}
            {split ? <Twin foot={foot} was={story.was} now={story.gum?.depth} /> : null}
          </StageView>
        )}
        {explain && !visit?.flat && !(split && room === 'wide') ? (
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
            ended={ended}
            plain={visit?.flat === true}
            {...(visit ? { also: visit.also } : {})}
            onStory={(s, end) => {
              tell(s?.id, end && visit !== undefined);
            }}
            onLook={(change) => {
              setLook({ ...look, ...change });
            }}
          />
        ) : (
          strip
        )}
      </div>
      {explain ? null : (
        <Beside
          phone={phone}
          open={sheet || making}
          line={line}
          onUndo={!visit?.readOnly && canUndo && !gums ? undo : undefined}
          onShut={() => {
            setSheet(false);
            if (making) teeth.drop();
          }}
        >
          {panel}
        </Beside>
      )}
    </div>
  );
}
