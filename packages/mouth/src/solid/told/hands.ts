// A pull turns the mouth, two fingers or the wheel bring it nearer, a press finds a tooth.
export interface HandEvents {
  /** How it is turned when a pull begins. */
  readonly from: () => { readonly yaw: number; readonly pitch: number };
  readonly turn: (yaw: number, pitch: number) => void;
  readonly started: () => void;
  readonly press: (e: MouseEvent) => void;
  /** So many times nearer. */
  readonly zoom: (by: number) => void;
}
interface Point {
  readonly x: number;
  readonly y: number;
}
/** A finger moves this much without meaning it. */
const STILL = 6;

/** Listens until what is given back is called. */
export function listenToHands(sheet: HTMLElement, on: HandEvents): () => void {
  let grab: (Point & { yaw: number; pitch: number; moved: boolean }) | null = null;
  /** The finger was lifted where it was put down: a press, once the browser says `click`. Acting
   * sooner changes the page under the finger, and the same tap then presses what came there. */
  let pressed = false;
  const fingers = new Map<number, Point>();
  const apart = () => {
    const [a, b] = [...fingers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const stop = new AbortController();
  const listen = <K extends keyof HTMLElementEventMap>(
    kind: K,
    hear: (e: HTMLElementEventMap[K]) => void,
    passive = true,
  ) => {
    sheet.addEventListener(kind, hear, { signal: stop.signal, passive });
  };
  const at = (e: PointerEvent): Point => ({ x: e.clientX, y: e.clientY });
  listen('pointerdown', (e) => {
    pressed = false;
    fingers.set(e.pointerId, at(e));
    // Its end has to be heard of, wherever the finger is lifted.
    sheet.setPointerCapture(e.pointerId);
    const { yaw, pitch } = on.from();
    // A second finger makes it a pinch: neither a press nor a pull.
    grab = fingers.size > 1 ? null : { yaw, pitch, ...at(e), moved: false };
  });
  listen('pointermove', (e) => {
    if (fingers.size > 1 && fingers.has(e.pointerId)) {
      const old = apart();
      fingers.set(e.pointerId, at(e));
      if (old > 0) on.zoom(apart() / old);
      return;
    }
    if (!grab) return;
    const [dx, dy] = [e.clientX - grab.x, e.clientY - grab.y];
    if (!grab.moved && Math.hypot(dx, dy) <= STILL) return;
    if (!grab.moved) {
      grab.moved = true;
      on.started();
    }
    on.turn(grab.yaw + dx * 0.4, grab.pitch + dy * 0.35);
  });
  listen('pointerup', (e) => {
    fingers.delete(e.pointerId);
    pressed = grab !== null && !grab.moved;
    grab = null;
  });
  listen('pointercancel', (e) => {
    fingers.delete(e.pointerId);
    grab = null;
  });
  listen('click', (e) => {
    if (pressed) on.press(e);
    pressed = false;
  });
  listen(
    'wheel',
    (e) => {
      e.preventDefault();
      on.zoom(Math.exp(-e.deltaY * 0.0015));
    },
    false,
  );
  return () => {
    stop.abort();
  };
}
