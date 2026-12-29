// The solid mouth of the clinic as the patient's app shows it (OD-335): a still picture whose teeth can
// be pressed. It never turns. In the app the picture is made of parts that come with it, so a cheap
// phone draws no solid shapes; here the product's own drawing stands for that picture.
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { PAINT } from '../../../../../packages/mouth/src/solid/looks.ts';
import { createStage, type Stage } from '../../../../../packages/mouth/src/solid/mouth-stage.ts';
import type { Spot, Spots, ToothSpots } from '../../../../../packages/mouth/src/solid/places.ts';
import type { Surface } from '../art/tooth.ts';
import { allTeeth, type Chart } from '../dental/model.ts';
import { type Marks, marks as marksOf } from '../mouth/records.ts';

// The colours of the patient's legend: one for what needs care, one for whatever was treated.
Object.assign(PAINT, { caries: '#e2570f', crown: '#5f93e2', fill: '#2f6fd0' });

type Badge = 'found' | 'watch' | 'has' | 'plan' | 'gone';
interface Put {
  badge: Badge;
  at: Spot;
  size: number;
}
const SIDES: readonly Surface[] = ['M', 'D', 'B', 'L'];
const between = (a: Spot, b: Spot, by: number): Spot => ({
  x: a.x + (b.x - a.x) * by,
  y: a.y + (b.y - a.y) * by,
});
/** No tooth fills the place yet; what is only planned does not. */
const isEmpty = (m: Marks) => m.gone !== undefined && !m.implant && m.bridge !== 'existing';

/** Paint shows what lies on top. All else is a badge of the legend, inside the tooth's own edge. */
function badgesOf(m: Marks, own: string | undefined, { dots }: ToothSpots, scale: number): Put[] {
  const middle = dots.O;
  const wide = Math.hypot(dots.M.x - dots.D.x, dots.M.y - dots.D.y) / 0.62;
  const planned =
    m.planFill.length > 0 || m.crownPlan || m.canalPlan || m.implantPlan || m.bridge === 'planned';
  const out: Put[] = [];
  const put = (badge: Badge, at: Spot, size: number) => out.push({ badge, at, size: size * scale });
  if (isEmpty(m)) out.push({ badge: 'gone', at: middle, size: wide * 0.86 });
  const side = SIDES.find((s) => m.caries.includes(s));
  const found = own === 'found' || (side !== undefined && !m.caries.includes('O'));
  const pair = planned && (found || own === 'watch' || m.caries.includes('O'));
  if (planned) put('plan', pair ? between(middle, dots.L, 0.5) : middle, 13);
  if (found || own === 'watch')
    put(
      own === 'watch' ? 'watch' : 'found',
      pair || m.out
        ? between(middle, dots.B, 0.55)
        : side && own !== 'found'
          ? between(middle, dots[side], 0.5)
          : middle,
      11,
    );
  const treated = own === 'has';
  if (treated && !m.crown && !m.fill.includes('O') && !planned && !found) put('has', middle, 11);
  return out;
}

interface Still {
  chart: Chart;
  chosen: number | undefined;
  dots: ReadonlyMap<number, string>;
  onTooth: (n: number) => void;
}
/** Each arch in a window of its own, so that they stand close and are as wide as the phone. */
export const StillMouth = (still: Still) => (
  <div className="pa-still" dir="ltr">
    <Arch {...still} jaw="upper" />
    <Arch {...still} jaw="lower" />
  </div>
);
const USUAL = 350;
/** A finger that misses a tooth by less than this means it. */
const NEAR = 26;

function Arch({ jaw, chart, chosen, dots, onTooth }: Still & { jaw: 'upper' | 'lower' }) {
  const host = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [spots, setSpots] = useState<Spots | null>(null);
  useEffect(() => {
    if (!host.current) return;
    const made = createStage(host.current, {
      press: () => undefined,
      placed: setSpots,
      ready: () => undefined,
      lost: () => undefined,
    });
    setStage(made);
    return () => {
      made.end();
    };
  }, []);
  const marks = marksOf(chart);
  const all = allTeeth(chart);
  const seen = JSON.stringify([marks, all]);
  useEffect(() => {
    const own = Object.fromEntries(
      Object.entries(marks).map(([n, m]) => [
        n,
        {
          ...m,
          planFill: [],
          crownPlan: false,
          canal: false,
          canalPlan: false,
          implantPlan: false,
          bridge: m.bridge === 'existing' ? ('existing' as const) : null,
          gone: m.gone ?? null,
        },
      ]),
    );
    stage?.show(
      {
        teeth: { dentition: chart.dentition, milkTeeth: all.filter((n) => n > 50) },
        marks: own,
      },
      { chosen: chosen === undefined ? [] : [chosen], picked: [], lens: null },
    );
    // `seen` stands for the marks and the teeth, which are made anew each time.
  }, [stage, seen, chosen]);
  const mine = all.filter((n) => [1, 2, 5, 6].includes(Math.floor(n / 10)) === (jaw === 'upper'));
  return (
    <div className="pa-window" data-jaw={jaw}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: every tooth is a button of the list below */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: every tooth is a button of the list below */}
      <div
        className="pa-both"
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const far = (n: number) => {
            const at = spots?.get(n)?.dots.O;
            return at
              ? Math.hypot(at.x + box.x - e.clientX, at.y + box.y - e.clientY)
              : Number.POSITIVE_INFINITY;
          };
          const [n] = mine.toSorted((a, b) => far(a) - far(b));
          if (n !== undefined && far(n) < NEAR) onTooth(n);
        }}
      >
        <div ref={host} className="pa-stage" />
        {spots === null
          ? null
          : mine.flatMap((n) => {
              const m = marks[n];
              const at = spots.get(n);
              if (!m || !at) return [];
              const scale = (host.current?.clientWidth ?? USUAL) / USUAL;
              return badgesOf(m, dots.get(n), at, scale).map((b) => (
                <i
                  key={`${String(n)}${b.badge}`}
                  data-still={b.badge}
                  style={
                    {
                      '--size': `${String(b.size)}px`,
                      transform: `translate(${String(b.at.x)}px, ${String(b.at.y)}px) translate(-50%, -50%)`,
                    } as CSSProperties
                  }
                />
              ));
            })}
      </div>
    </div>
  );
}
