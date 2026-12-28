// What the page around the mouth gives it: its width, a measured part, the keys.
import { type RefObject, useEffect, useRef, useState } from 'react';

export type Room = 'wide' | 'middle' | 'phone';
/** The room the screen really has; a frame can be narrower than the window. */
export function useRoom(box: RefObject<HTMLElement | null>): Room {
  const [room, setRoom] = useState<Room>('wide');
  useEffect(() => {
    if (!box.current) return undefined;
    const watch = new ResizeObserver(([entry]) => {
      const w = entry?.contentRect.width ?? 0;
      setRoom(w > 860 ? 'wide' : w > 640 ? 'middle' : 'phone');
    });
    watch.observe(box.current);
    return () => {
      watch.disconnect();
    };
  }, [box]);
  return room;
}
/** The height of an element that comes and goes; 0 without it. */
export function useHeight(): [(el: HTMLElement | null) => void, number] {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!el) return undefined;
    const watch = new ResizeObserver(() => {
      setHeight(el.offsetHeight);
    });
    watch.observe(el);
    return () => {
      watch.disconnect();
    };
  }, [el]);
  return [setEl, el ? height : 0];
}
export function useKeys(onKey: (e: KeyboardEvent) => void) {
  const latest = useRef(onKey);
  useEffect(() => {
    latest.current = onKey;
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      latest.current(e);
    };
    window.addEventListener('keydown', listen);
    return () => {
      window.removeEventListener('keydown', listen);
    };
  }, []);
}
/** A tooth's number typed as two digits; the first is forgotten after a moment. */
export function useTyped(onNumber: (n: number) => void): [string, (key: string) => void] {
  const [typed, setTyped] = useState('');
  /** Two digits can come before the page is drawn again. */
  const first = useRef('');
  const keep = (digit: string) => {
    first.current = digit;
    setTyped(digit);
  };
  useEffect(() => {
    if (typed === '') return undefined;
    const clock = setTimeout(() => {
      first.current = '';
      setTyped('');
    }, 1500);
    return () => {
      clearTimeout(clock);
    };
  }, [typed]);
  return [
    typed,
    (key) => {
      const digit = digitOf(key);
      if (digit === undefined) return;
      const before = first.current;
      keep(before === '' ? digit : '');
      if (before !== '') onNumber(Number(before + digit));
    },
  ];
}
/** A button pressed with the mouse does not keep the keyboard: Enter or the space bar after it would
 * press it once more, out of sight. Whoever goes from button to button with Tab still has it. */
export function keepKeys(e: { target: EventTarget; preventDefault: () => void }) {
  if (!(e.target instanceof Element) || !e.target.closest('button')) return;
  e.preventDefault();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

/** The digit of a key, on a keyboard that writes ٣ or ۳ as well as 3. */
export function digitOf(key: string): string | undefined {
  if (key.length !== 1) return undefined;
  const code = key.charCodeAt(0);
  const from = [0x30, 0x660, 0x6f0].find((zero) => code >= zero && code < zero + 10);
  return from === undefined ? undefined : String(code - from);
}
/** The keys of the gum exam, wherever the focus is. */
export function gumKey(
  e: KeyboardEvent,
  entry: {
    enter: (d: number) => void;
    setTens: (on: boolean) => void;
    setMinus: (on: boolean) => void;
    tens: boolean;
    minus: boolean;
    field: 'depth' | 'margin';
    back: () => void;
    bleed: () => void;
    move: (by: 1 | -1) => void;
    at: { side: 'buccal' | 'lingual' } | undefined;
    resume: object | undefined;
    goOn: () => void;
  },
) {
  const control = e.target instanceof Element && e.target.closest('button,[role=radio],[role=tab]');
  const busy = control instanceof Element && !control.hasAttribute('data-field');
  const forward = entry.at?.side === 'lingual' ? -1 : 1;
  const digit = digitOf(e.key);
  if (digit !== undefined) entry.enter(Number(digit));
  else if (e.key === '+') entry.setTens(!entry.tens);
  else if (e.key === '-' && entry.field === 'margin') entry.setMinus(!entry.minus);
  else if (e.key === 'Enter' && !busy && entry.resume) entry.goOn();
  else if (e.key === 'Backspace') entry.back();
  else if (e.code === 'KeyB' || (e.key === ' ' && !busy)) entry.bleed();
  else if (e.key === 'ArrowRight' && !busy) entry.move(forward);
  else if (e.key === 'ArrowLeft' && !busy) entry.move(forward === 1 ? -1 : 1);
  else return;
  e.preventDefault();
}

/** Brings a part of the page to the top of the window when it is needed as a whole. */
export function useInSight(box: RefObject<HTMLElement | null>, when: boolean) {
  useEffect(() => {
    if (when) box.current?.scrollIntoView({ block: 'start' });
  }, [box, when]);
}

/** The whole page goes dark while something is explained to the patient. */
export function useDark(explain: boolean) {
  useEffect(() => {
    document.body.toggleAttribute('data-explaining', explain);
    return () => {
      document.body.removeAttribute('data-explaining');
    };
  }, [explain]);
}
