// The whole mouth in one drawing: the patient's right is at the left, as every dental chart has it.
import { type KeyboardEvent, type MouseEvent, type PointerEvent, useRef } from 'react';
import { isUpper, toothArt } from '../art/tooth.ts';
import { ITEM_NAME, plannedName, toothName } from '../words.ts';
import { archTeeth, bridgesAt, type Chart, entries, isGone, record } from './model.ts';
import { CheekView, TopView, type View } from './tooth-view.tsx';

const GAP = 5;
const MIDDLE = 14;
/** Narrow teeth still get a column a finger can hit. */
const SMALLEST = 31;
const HEIGHT = 900;
const Y = {
  upper: { neck: 188, top: 352, number: 432 },
  lower: { neck: 712, top: 548, number: 476 },
} as const;

interface Seat {
  n: number;
  x: number;
  half: number;
}

function layout(chart: Chart) {
  const arches = [true, false].map((upper) => {
    const teeth = archTeeth(chart, upper);
    const halves = teeth.map((n) => Math.max(SMALLEST, toothArt(n).half) + GAP);
    const middle = teeth.length / 2;
    const left = halves.slice(0, middle).reduce((sum, h) => sum + 2 * h, 0);
    let x = -left - MIDDLE / 2;
    return teeth.map((n, i): Seat => {
      if (i === middle) x += MIDDLE;
      const half = halves[i] ?? SMALLEST;
      const seat = { n, x: x + half, half };
      x += 2 * half;
      return seat;
    });
  });
  const seats = arches.flat();
  const reach = Math.max(...seats.map((s) => Math.abs(s.x) + s.half)) + 6;
  return { seats, reach };
}

function spoken(chart: Chart, n: number): string {
  const lines = entries(record(chart, n)).map((e) =>
    e.layer === 'planned' ? `${plannedName(e.item)} مخطط له` : ITEM_NAME[e.item],
  );
  const bridges = bridgesAt(chart, n).map((b) =>
    b.role === 'pontic' ? 'دمية في جسر' : 'دعامة جسر',
  );
  const all = [...lines, ...bridges];
  return `السن ${String(n)}، ${toothName(n)}${all.length > 0 ? `، ${all.join('، ')}` : ''}`;
}

export function ArchChart({
  chart,
  chosen,
  many,
  view,
  onChoose,
}: {
  chart: Chart;
  chosen: readonly number[];
  /** Each press adds or removes a tooth, for a screen without Ctrl. */
  many: boolean;
  view: View;
  onChoose: (teeth: number[]) => void;
}) {
  const { seats, reach } = layout(chart);
  const anchor = useRef<number | undefined>(undefined);
  const dragged = useRef(false);
  const active = chosen.at(-1) ?? seats[0]?.n;

  const between = (a: number, b: number) => {
    const arch = archTeeth(chart, isUpper(a));
    const [i, j] = [arch.indexOf(a), arch.indexOf(b)].toSorted((p, q) => p - q) as [number, number];
    return i < 0 ? [b] : arch.slice(i, j + 1);
  };
  const press = (event: MouseEvent, n: number) => {
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    const last = chosen.at(-1);
    if (event.shiftKey && last !== undefined) onChoose(between(last, n));
    else if (many || event.ctrlKey || event.metaKey) {
      onChoose(chosen.includes(n) ? chosen.filter((c) => c !== n) : [...chosen, n]);
    } else onChoose([n]);
  };
  const enter = (event: PointerEvent, n: number) => {
    // A drag with the mouse chooses a run of teeth; a finger's drag scrolls the page.
    const from = anchor.current;
    if (event.pointerType !== 'mouse' || event.buttons !== 1 || from === undefined || from === n)
      return;
    dragged.current = true;
    onChoose(between(from, n));
  };
  const keys = (event: KeyboardEvent, n: number) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onChoose([n]);
      return;
    }
    const arch = archTeeth(chart, isUpper(n));
    const i = arch.indexOf(n);
    const other = archTeeth(chart, !isUpper(n));
    const to =
      event.key === 'ArrowRight'
        ? arch[i + 1]
        : event.key === 'ArrowLeft'
          ? arch[i - 1]
          : event.key === 'ArrowUp' || event.key === 'ArrowDown'
            ? other[Math.min(i, other.length - 1)]
            : undefined;
    if (to === undefined) return;
    event.preventDefault();
    onChoose(event.shiftKey ? [...new Set([...chosen, to])] : [to]);
    document.querySelector<SVGGElement>(`[data-tooth="${String(to)}"]`)?.focus();
  };

  return (
    <svg
      viewBox={`${String(-reach)} -34 ${String(2 * reach)} ${String(HEIGHT + 34)}`}
      direction="ltr"
      role="group"
      aria-label="مخطط الأسنان"
      className="chart-fit block h-auto w-full select-none"
    >
      <g fontSize="22" fill="var(--shifa-color-text-muted)">
        <text x={-reach + 8} y="-10">
          يمين المريض
        </text>
        <text x={reach - 8} y="-10" textAnchor="end">
          يسار المريض
        </text>
      </g>
      <path
        d={`M${String(-reach)} 450H${String(reach)}M0 -20V${String(HEIGHT)}`}
        stroke="var(--shifa-color-border-default)"
        strokeWidth="2"
      />
      {seats.map(({ n, x, half }) => {
        const upper = isUpper(n);
        const y = upper ? Y.upper : Y.lower;
        const art = toothArt(n);
        const tooth = record(chart, n);
        const units = bridgesAt(chart, n).map((b) => ({ layer: b.bridge.layer, role: b.role }));
        const on = chosen.includes(n);
        return (
          <g
            key={n}
            className="chart-tooth"
            data-tooth={n}
            role="button"
            tabIndex={n === active ? 0 : -1}
            aria-pressed={on}
            aria-label={spoken(chart, n)}
            onPointerDown={() => {
              anchor.current = n;
              dragged.current = false;
            }}
            onPointerEnter={(e) => {
              enter(e, n);
            }}
            onClick={(e) => {
              press(e, n);
            }}
            onKeyDown={(e) => {
              keys(e, n);
            }}
          >
            <rect
              className="chart-focus"
              x={x - half + 1}
              y={upper ? 2 : 456}
              width={2 * half - 2}
              height={442}
              rx="12"
              fill="transparent"
              style={on ? { fill: 'var(--shifa-color-selection-default)' } : undefined}
              stroke={on ? 'var(--shifa-color-brand-primary)' : 'none'}
              strokeWidth="2.5"
            />
            <g transform={`translate(${String(x)} ${String(y.neck)})`}>
              <CheekView art={art} tooth={tooth} units={units} view={view} />
            </g>
            <g transform={`translate(${String(x)} ${String(y.top)})`}>
              <TopView art={art} tooth={tooth} units={units} view={view} />
            </g>
            <text
              x={x}
              y={y.number + 6}
              textAnchor="middle"
              fontSize="25"
              fontWeight="600"
              fill={
                isGone(tooth) ? 'var(--shifa-color-text-muted)' : 'var(--shifa-color-text-default)'
              }
            >
              {n}
            </text>
          </g>
        );
      })}
      {chart.bridges
        .filter((b) => view === 'all' || view === b.layer)
        .map((b) => {
          const xs = b.units.map((u) => seats.find((s) => s.n === u.n)?.x ?? 0);
          const [first] = b.units;
          const y = first && isUpper(first.n) ? Y.upper : Y.lower;
          const towards = first && isUpper(first.n) ? 1 : -1;
          const line = (at: number) =>
            `M${String(Math.min(...xs))} ${String(at)}H${String(Math.max(...xs))}`;
          return (
            <path
              key={b.id}
              d={`${line(y.neck + towards * 44)}${line(y.top)}`}
              stroke={b.layer === 'planned' ? 'var(--chart-planned)' : 'var(--chart-existing)'}
              strokeWidth="9"
              strokeLinecap="round"
              opacity=".85"
              pointerEvents="none"
              className={b.layer === 'planned' ? 'chart-dash' : undefined}
            />
          );
        })}
    </svg>
  );
}
