// The screen of teeth and gums: recorded in the clinic's light, explained in a dark room.
import { useMemo, useRef, useState } from 'react';
import { isPrimary } from '../art/tooth.ts';
import { BridgeMaker } from '../dental/bridge-maker.tsx';
import { addBridge, archTeeth, type Chart, isGone, record } from '../dental/model.ts';
import type { Face } from '../jaw/lens.ts';
import type { Content, View } from '../jaw/stage.ts';
import { type Exam, keyOf, path, sitesOf, worse } from '../perio/model.ts';
import { type Before, useEntry } from '../perio/use-entry.ts';
import { surfaceName } from '../words.ts';
import { Bar } from './bar.tsx';
import { Dock, FIRST_LOOK, type Look } from './explain.tsx';
import { GumCard } from './gum-card.tsx';
import { Names, Twin } from './overlay.tsx';
import { marks, only, type Shown, treated } from './records.ts';
import { StageView } from './stage-view.tsx';
import { stories } from './stories.ts';
import { GumStrip, TeethStrip } from './strip.tsx';
import { onSurface, type Tool, Tools } from './tools.tsx';
import { ToothCard } from './tooth-card.tsx';
import { mouthStops, Tour } from './tour.tsx';
import { gumKey, useDark, useHeight, useKeys, useRoom, useTyped } from './use-page.ts';
import { useTeeth } from './use-teeth.ts';

const NONE: Exam = {};
const NO_TEETH: readonly number[] = [];
/** Room between the jaws and what lies over them, in pixels. */
const GAP = 24;

const WIDE_LINE = 'اختر أداة ثم اضغط السن، أو اضغط سنًا لترى ما عليه.';
const PHONE_LINE = {
  shut: 'اضغط السن لتسجّل عليه.',
  open: 'اختر ما تسجّله، ثم السطح.',
} as const;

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
  const [metGums, setMetGums] = useState(opens === 'gums');
  const [told, setTold] = useState<string | undefined>(undefined);
  const [look, setLook] = useState<Look>(FIRST_LOOK);
  const [over, setOver] = useState('');
  const [lens, setLens] = useState<HTMLCanvasElement | null>(null);
  const [dock, dockHeight] = useHeight();

  const teeth = useTeeth(chart, onChart);
  const whole = useMemo(
    () =>
      [true, false].flatMap((upper) =>
        path(
          archTeeth(chart, upper).filter(
            (n) => !isPrimary(n) && !skipped.includes(n) && !isGone(record(chart, n)),
          ),
        ),
      ),
    [chart, skipped],
  );
  const entry = useEntry({ exam, whole, past: examPast, onPast: onExamPast, onExam, onSkip });
  const n = gums ? (entry.at?.n ?? entry.bleedAt?.n ?? teeth.n) : teeth.n;
  const old = compare ? before : NONE;
  const deeper = useMemo(() => worse(exam, old, whole), [exam, old, whole]);
  const list = useMemo(() => stories(chart, exam), [chart, exam]);
  const story = explain ? list.find((s) => s.id === told) : undefined;

  const content = useMemo<Content>(
    () => ({
      rec: marks(explain ? chart : only(chart, shown)),
      after: marks(treated(chart)),
      exam,
      worse: new Set(deeper.map(keyOf)),
      skipped,
    }),
    [chart, exam, deeper, skipped, shown, explain],
  );
  const { site: at, surface } = { site: entry.at, surface: teeth.surface };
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
    }),
    [explain, look, gums, n, teeth.span, at, story, lens, face, foot],
  );

  useDark(explain);

  const tell = (id: string | undefined) => {
    setTold(id);
    // The way the jaw is turned is asked anew each time.
    setLook({ ...FIRST_LOOK, turn: { ...FIRST_LOOK.turn }, pockets: look.pockets });
  };
  const enter = (to: boolean) => {
    setExplain(to);
    setSheet(false);
    setTour(false);
    tell(undefined);
  };
  const toGums = (to: boolean) => {
    setGums(to);
    // What the gum part is for is told once, when it is first opened.
    setTour(to && !metGums);
    if (to) setMetGums(true);
    setSheet(false);
    setLook({ ...look, pockets: to });
    teeth.takeTool(undefined);
    if (!to) teeth.choose(n);
  };
  const toTooth = (tooth: number) => {
    const first = sitesOf(tooth).map((site) => ({ n: tooth, side: 'buccal' as const, site }));
    if (whole.some((s) => s.n === tooth)) {
      entry.go(first.find((s) => exam[keyOf(s)]?.[entry.field] === undefined) ?? first[0]);
      return true;
    }
    return false;
  };
  const undo = () => {
    if (gums) entry.undo();
    else {
      onUndo();
      teeth.say('أُلغي آخر تسجيل.');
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
      else teeth.takeTool(undefined);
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
      if (!gums) teeth.press(tooth, s, phone && teeth.tool !== 'bridge');
      if (phone && teeth.tool !== 'bridge') setSheet(true);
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
      setLook((old) => ({ ...old, byHand: true }));
    },
  };
  const takeTool = (t: Tool | undefined) => {
    // On a phone the open sheet is one tooth: what goes on the whole tooth goes there at once.
    if (phone && t && t !== 'bridge' && !onSurface(t) && teeth.n !== undefined) {
      teeth.apply(teeth.n, undefined, t);
      return;
    }
    if (phone && t === 'bridge') setSheet(false);
    teeth.takeTool(t);
  };

  const line = (
    <p className="line" aria-live="polite">
      {typed === '' ? (
        gums ? (
          over || 'اضغط سنًا على الرسم، ثم أدخل الأرقام بالترتيب.'
        ) : (
          teeth.said || over || (phone ? PHONE_LINE[sheet ? 'open' : 'shut'] : WIDE_LINE)
        )
      ) : (
        <b dir="ltr">{`${typed}_`}</b>
      )}
    </p>
  );
  const unknown = whole.filter((s) => {
    const v = exam[keyOf(s)];
    return v?.depth !== undefined && v.margin === undefined;
  }).length;
  const card = gums ? (
    <GumCard n={n} exam={exam} before={old} entry={entry} lens={setLens} missingMargins={unknown} />
  ) : teeth.span.length > 1 ? (
    <BridgeMaker
      chart={chart}
      span={teeth.span}
      layer={teeth.layer}
      roles={teeth.roles}
      onRole={teeth.setRole}
      onAdd={(units) => {
        teeth.saveBridge(addBridge(chart, teeth.layer, units));
      }}
      onCancel={teeth.dropBridge}
    />
  ) : (
    <ToothCard
      chart={chart}
      n={n}
      surface={surface}
      lens={setLens}
      onPick={teeth.pick}
      onRemove={teeth.remove}
      onRemoveBridge={teeth.removeBridge}
      onClear={teeth.clear}
      onSwap={teeth.swap}
    />
  );
  const tools = gums ? null : (
    <Tools tool={teeth.tool} layer={teeth.layer} onTool={takeTool} onLayer={teeth.takeLayer} />
  );
  const strip = gums ? (
    <GumStrip
      exam={exam}
      whole={whole}
      before={before}
      beforeDate={beforeDate}
      compare={compare}
      deeper={deeper}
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
          {story?.after && look.time === 'both' ? <Twin foot={foot} /> : null}
        </StageView>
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
            hasExam={Object.keys(exam).length > 0}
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
        <>
          <section className="sheet" data-open={sheet || making} aria-label="السن المختار">
            <button
              type="button"
              className="shut"
              aria-label="إغلاق"
              onClick={() => {
                setSheet(false);
                if (making) teeth.takeTool(undefined);
              }}
            >
              ×
            </button>
            {gums ? null : line}
            {making ? null : tools}
            {card}
          </section>
        </>
      ) : (
        <aside>
          {tools}
          {card}
        </aside>
      )}
    </div>
  );
}
