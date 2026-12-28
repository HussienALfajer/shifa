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
export function useTyped(onNumber: (n: number) => void): [string, (digit: string) => void] {
  const [typed, setTyped] = useState('');
  useEffect(() => {
    if (typed === '') return undefined;
    const clock = setTimeout(() => {
      setTyped('');
    }, 1500);
    return () => {
      clearTimeout(clock);
    };
  }, [typed]);
  return [
    typed,
    (digit) => {
      if (typed === '') setTyped(digit);
      else {
        setTyped('');
        onNumber(Number(typed + digit));
      }
    },
  ];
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
  if (/^\d$/.test(e.key)) entry.enter(Number(e.key));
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
