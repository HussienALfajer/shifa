// Which drawing this device gets: the solid mouth, unless it cannot show it, was too slow for it, or
// the person chose the flat one. What was found and what was chosen stay on the device.
import { useSyncExternalStore } from 'react';
import type { Drawing } from './props.ts';

/** `none`: no WebGL, or it was lost. `slow`: it opened too late or answers a press too late. */
export type Failure = 'none' | 'slow';
export interface Device {
  readonly webgl: boolean;
  readonly slow: boolean;
  /** The person's own choice; null: never asked. */
  readonly wish: Drawing | null;
}

/** Nothing makes up for a missing WebGL; who asked for the solid mouth has it on a slow device. */
export function drawingFor({ webgl, slow, wish }: Device): Drawing {
  if (!webgl) return 'flat';
  return wish ?? (slow ? 'flat' : 'solid');
}

/** B-01a criterion 21: a press answers within 200 ms and the chart opens within 3 s. The rest of the
 * page needs its part of both. */
export const BUDGET = { busy: 2500, frame: 140 } as const;
export const tooSlow = (cost: { readonly busy: number; readonly frame: number }) =>
  cost.busy > BUDGET.busy || cost.frame > BUDGET.frame;

export const WISH_KEY = 'shifa.mouth.drawing';
export const SLOW_KEY = 'shifa.mouth.slow';
const CHANGED = 'shifa-mouth-changed';
/** The graphics that were lost once are not trusted again before the page is loaded anew. */
let lost = false;
let webgl: boolean | undefined;

function hasWebgl(): boolean {
  if (webgl !== undefined) return webgl;
  const gl = document.createElement('canvas').getContext('webgl2');
  webgl = gl !== null;
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return webgl;
}
const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode: it holds until the page closes.
    kept.set(key, value);
  }
  dispatchEvent(new Event(CHANGED));
};
const kept = new Map<string, string>();
const stored = (key: string) => read(key) ?? kept.get(key) ?? null;

const choose = (): Drawing => {
  const wish = stored(WISH_KEY);
  return drawingFor({
    webgl: !lost && hasWebgl(),
    slow: stored(SLOW_KEY) === 'yes',
    wish: wish === 'solid' || wish === 'flat' ? wish : null,
  });
};
const listen = (change: () => void) => {
  addEventListener(CHANGED, change);
  addEventListener('storage', change);
  return () => {
    removeEventListener(CHANGED, change);
    removeEventListener('storage', change);
  };
};

const chooseByHand = (wish: Drawing) => {
  write(WISH_KEY, wish);
};
const fail = (why: Failure) => {
  if (why === 'none') lost = true;
  write(SLOW_KEY, why === 'slow' ? 'yes' : (stored(SLOW_KEY) ?? 'no'));
};

/** The drawing to show, the person's own choice of it, and what the solid mouth reports back. */
export function useDrawing(): {
  readonly drawing: Drawing;
  /** Whether there is anything to choose: without WebGL there is not. */
  readonly canChoose: boolean;
  readonly choose: (wish: Drawing) => void;
  readonly onFail: (why: Failure) => void;
} {
  const drawing = useSyncExternalStore(listen, choose, () => 'flat' as const);
  const canChoose = useSyncExternalStore(
    listen,
    () => !lost && hasWebgl(),
    () => false,
  );
  return { drawing, canChoose, choose: chooseByHand, onFail: fail };
}
