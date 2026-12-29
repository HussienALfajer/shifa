// The number of a tooth, which is its button in both drawings: one stop of the Tab key for the whole
// mouth, and the arrows go from tooth to tooth as they lie on the sheet.
import { archOf, type Teeth } from '@shifa/dental-chart';
import { isRight } from '@shifa/tooth-art';
import { type KeyboardEvent, useState } from 'react';
import { openGap } from './marks.ts';
import type { MouthProps } from './props.ts';

/** Where a key takes the focus from tooth `n`; null: the key is not for the mouth. */
export function toothAfter(teeth: Teeth, n: number, key: string): number | null {
  const arches = [archOf(teeth, true), archOf(teeth, false)];
  const own = arches.find((a) => a.includes(n));
  if (!own) return null;
  const at = own.indexOf(n);
  switch (key) {
    case 'ArrowRight':
      return own[Math.min(own.length - 1, at + 1)] ?? null;
    case 'ArrowLeft':
      return own[Math.max(0, at - 1)] ?? null;
    case 'ArrowUp':
      return arches[0]?.[at] ?? null;
    case 'ArrowDown':
      return arches[1]?.[at] ?? null;
    case 'Home':
      return own[0] ?? null;
    case 'End':
      return own.at(-1) ?? null;
    default:
      return null;
  }
}

/** The tooth that holds the Tab stop, and the keys for the element around the buttons. */
export function useToothKeys(teeth: Teeth, chosen: readonly number[]) {
  const [last, setLast] = useState<number | null>(null);
  const all = [...archOf(teeth, true), ...archOf(teeth, false)];
  const stop =
    [last, chosen[0]].find((n) => n !== null && n !== undefined && all.includes(n)) ?? all[0];
  return {
    stop,
    onFocus: setLast,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || !(e.target instanceof Element))
        return;
      const from = e.target.closest('[data-tooth]')?.getAttribute('data-tooth');
      const to = from ? toothAfter(teeth, Number(from), e.key) : null;
      if (to === null) return;
      e.preventDefault();
      e.currentTarget.querySelector<HTMLElement>(`[data-tooth="${String(to)}"]`)?.focus();
    },
  };
}

export function ToothButton({
  n,
  mouth: { marks, signs, chosen, labelOf, pieces, onPress },
  stop,
  onFocus,
}: {
  n: number;
  mouth: MouthProps;
  /** Whether it is the mouth's one Tab stop. */
  stop: boolean;
  onFocus: (n: number) => void;
}) {
  const mark = marks[n];
  return (
    <button
      type="button"
      className="mouth-number"
      data-tooth={n}
      data-side={isRight(n) ? 'right' : 'left'}
      data-gone={mark !== undefined && openGap(mark) ? '' : undefined}
      aria-pressed={chosen.includes(n)}
      aria-label={labelOf(n)}
      tabIndex={stop ? 0 : -1}
      onFocus={() => {
        onFocus(n);
      }}
      onClick={() => {
        onPress(n, null);
      }}
    >
      <span className="mouth-digits">{n}</span>
      {signs?.[n] ? (
        <span className="mouth-signs">
          {signs[n].map((s) => (
            <span key={`${s.sign}-${String(s.planned)}`}>{pieces.sign(s)}</span>
          ))}
        </span>
      ) : null}
    </button>
  );
}
