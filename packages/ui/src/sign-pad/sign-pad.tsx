// SignPad (slice B-02-03), as on the approved drawings of treatment plans (design/screens/
// dental-plans, owner, 2026-12-29): the box a finger, a pen or a mouse signs in, with a line to sign
// on and one press that clears it. It holds strokes, not a picture: the points in the box's own
// units, so what is kept is the same whatever the screen's width, and paper draws it sharp. Whether
// the ink is enough to be a signature is the caller's rule. Drawing has no way by keyboard: the
// screen beside it offers one that needs none («أكّد شفهيًا»).
import { type PointerEvent, useLayoutEffect, useRef } from 'react';
import { Button } from '../button/button.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';

/** One line drawn without lifting: x, y, x, y… in a box of 600 by 180. */
export interface SignPadStroke {
  readonly points: readonly number[];
}

export interface SignPadProps {
  /** Whose signature it is («توقيع المريض»); shown under the box. */
  label: string;
  /** Read by a patient, under a text that is large. */
  large?: boolean | undefined;
  value: readonly SignPadStroke[];
  onValueChange: (strokes: readonly SignPadStroke[]) => void;
  className?: string | undefined;
}

const BOX = { width: 600, height: 180 } as const;
/** A pen held still trembles: a nearer point says nothing new. */
const STEP = 2;
/** Far more than a name needs, and never more than is kept. */
const MOST = { strokes: 60, points: 5_000, numbersOfStroke: 2_000 } as const;

const WORDS: Record<
  Direction,
  { clear: string; name: (label: string, signed: boolean) => string }
> = {
  rtl: {
    clear: 'امسح التوقيع',
    name: (label, signed) => `${label}، ${signed ? 'موقّع' : 'لم يوقّع بعد'}`,
  },
  ltr: {
    clear: 'Clear',
    name: (label, signed) => `${label}, ${signed ? 'signed' : 'not signed yet'}`,
  },
};

const within = (value: number, most: number) => Math.min(most, Math.max(0, Math.round(value)));
const pathOf = ({ points }: SignPadStroke) => {
  const [x = 0, y = 0, ...rest] = points;
  // One point is a dot: a line of no length with round ends.
  return `M${String(x)} ${String(y)}L${(rest.length === 0 ? [x, y] : rest).join(' ')}`;
};
const pointsIn = (strokes: readonly SignPadStroke[]) =>
  strokes.reduce((sum, s) => sum + s.points.length / 2, 0);

export function SignPad({ label, large = false, value, onValueChange, className }: SignPadProps) {
  const words = WORDS[useDirection()];
  /** What is drawn so far: several moves may come before the next render. */
  const drawn = useRef(value);
  /** The one pointer that draws. */
  const pen = useRef<number | null>(null);
  useLayoutEffect(() => {
    drawn.current = value;
  }, [value]);

  const put = (strokes: readonly SignPadStroke[]) => {
    drawn.current = strokes;
    onValueChange(strokes);
  };
  const placeOf = (
    box: SVGSVGElement,
    { clientX, clientY }: { clientX: number; clientY: number },
  ) => {
    const { left, top, width, height } = box.getBoundingClientRect();
    return [
      within(((clientX - left) / width) * BOX.width, BOX.width),
      within(((clientY - top) / height) * BOX.height, BOX.height),
    ] as const;
  };
  const begin = (e: PointerEvent<SVGSVGElement>) => {
    if (pen.current !== null || e.button !== 0) return;
    if (drawn.current.length >= MOST.strokes || pointsIn(drawn.current) >= MOST.points) return;
    pen.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // The pointer is gone already: the stroke ends with its first point.
    }
    put([...drawn.current, { points: placeOf(e.currentTarget, e) }]);
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (pen.current !== e.pointerId) return;
    const last = drawn.current.at(-1);
    if (last === undefined) return;
    const points = [...last.points];
    let room = Math.min(
      MOST.numbersOfStroke - points.length,
      (MOST.points - pointsIn(drawn.current)) * 2,
    );
    const between = e.nativeEvent.getCoalescedEvents();
    for (const step of between.length === 0 ? [e.nativeEvent] : between) {
      const [x, y] = placeOf(e.currentTarget, step);
      const [fromX = x, fromY = y] = points.slice(-2);
      if (room < 2 || Math.hypot(x - fromX, y - fromY) < STEP) continue;
      points.push(x, y);
      room -= 2;
    }
    if (points.length > last.points.length) put([...drawn.current.slice(0, -1), { points }]);
  };
  const end = (e: PointerEvent<SVGSVGElement>) => {
    if (pen.current === e.pointerId) pen.current = null;
  };

  const signed = value.length > 0;
  return (
    <div data-slot="sign-pad" className={cn('flex min-w-0 flex-col gap-1', className)}>
      <svg
        viewBox={`0 0 ${String(BOX.width)} ${String(BOX.height)}`}
        role="img"
        aria-label={words.name(label, signed)}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="block w-full cursor-crosshair touch-none rounded-input border border-border-strong bg-bg-surface select-none"
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
      >
        <line
          x1="40"
          x2="560"
          y1="142"
          y2="142"
          strokeWidth="1.5"
          strokeDasharray="4 6"
          className="stroke-border-strong"
        />
        {value.map((stroke, i) => (
          <path
            key={String(i)}
            d={pathOf(stroke)}
            strokeWidth="3"
            className="stroke-text-default"
          />
        ))}
      </svg>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span
          className={cn(
            large ? 'text-body text-text-default' : 'text-caption text-text-muted',
            // Last: a size after it would take it away.
            'leading-body',
          )}
        >
          {label}
        </span>
        <Button
          size="sm"
          variant="ghost"
          disabled={!signed}
          onClick={() => {
            put([]);
          }}
        >
          {words.clear}
        </Button>
      </div>
    </div>
  );
}
