// One map in one element (slice A-11a-03): the branches as pins, or one pin the owner sets by
// pressing the map, dragging it, or with the arrow keys. MapLibre's own stylesheet is 70 KB for
// controls we do not use, so the few rules a bare map needs are here.
import {
  LngLatBounds,
  Map as MapLibre,
  type MapMouseEvent,
  Marker,
  setWorkerUrl,
} from 'maplibre-gl';
import { moved, type Point, round } from './points.ts';
import { mapStyle, readColours } from './style.ts';

export interface MapPin extends Point {
  /** What a screen reader hears: the branch's name. */
  label: string;
}

export interface MapOptions {
  container: HTMLElement;
  pins: readonly MapPin[];
  /** `…/map/tiles/{z}/{x}/{y}`, absolute: the worker has no page to resolve it against. */
  tilesUrl: string;
  /** MapLibre's worker file, as the app's bundler names it. */
  workerUrl: string;
  /** Where to look without a pin. */
  centre?: Point | undefined;
  /** Makes the pin the owner's to set: called with each new place. */
  onMove?: ((to: Point) => void) | undefined;
  /** The name of the pin a press on the map puts, when none was there before. */
  pinLabel?: string | undefined;
  /** A tile could not be read before any was: there is no map to show. */
  onFail?: (() => void) | undefined;
}

export interface OpenMap {
  /** Puts the owner's pin elsewhere, or takes it away with null. */
  setPin: (pin: MapPin | null) => void;
  close: () => void;
}

const RULES = `
.maplibregl-map{position:relative;overflow:hidden}
.maplibregl-map:fullscreen{height:100%;width:100%}
.maplibregl-canvas-container.maplibregl-interactive{cursor:grab;user-select:none;touch-action:none}
.maplibregl-canvas-container.maplibregl-interactive:active{cursor:grabbing}
.maplibregl-canvas{position:absolute;inset:0 auto auto 0}
.maplibregl-canary{background-color:salmon}
.maplibregl-marker{position:absolute;top:0;left:0;will-change:transform}
.maplibregl-control-container{display:none}`;

let ruled = false;
function addRules(): void {
  if (ruled) return;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(RULES);
  document.adoptedStyleSheets.push(sheet);
  ruled = true;
}

/** Aleppo's centre: where the first clinics are. */
export const ALEPPO: Point = { lat: 36.2021, lng: 37.1343 };
const STREET = 16;
const CITY = 12;

function marker(pin: MapPin, colour: string, movable: boolean): Marker {
  const made = new Marker({ color: colour, draggable: movable }).setLngLat([pin.lng, pin.lat]);
  const element = made.getElement();
  element.setAttribute('aria-label', pin.label);
  element.setAttribute('role', movable ? 'button' : 'img');
  if (movable) element.tabIndex = 0;
  else element.removeAttribute('tabindex');
  return made;
}

export function openMap(options: MapOptions): OpenMap {
  const { container, pins, onMove, onFail } = options;
  addRules();
  setWorkerUrl(options.workerUrl);
  const style = getComputedStyle(container);
  const brand = style.getPropertyValue('--shifa-color-brand-primary').trim();
  const first = pins[0];
  const at = first ?? options.centre ?? ALEPPO;
  const map = new MapLibre({
    container,
    style: mapStyle(options.tilesUrl, readColours(container), style.fontFamily),
    center: [at.lng, at.lat],
    zoom: first ? STREET : CITY,
    maxZoom: 18,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
  });
  map.touchZoomRotate.disableRotation();

  // One lost tile on a weak line leaves a gap in a map that is already drawn, no more.
  let settled = false;
  map.on('sourcedata', (event) => {
    const { tile } = event as { tile?: { state?: string } };
    if (tile?.state === 'loaded') settled = true;
  });
  map.on('error', () => {
    if (settled) return;
    settled = true;
    onFail?.();
  });

  if (onMove === undefined) {
    for (const pin of pins) marker(pin, brand, false).addTo(map);
    if (pins.length > 1) {
      const all = new LngLatBounds();
      for (const pin of pins) all.extend([pin.lng, pin.lat]);
      map.fitBounds(all, { padding: 48, maxZoom: STREET, animate: false });
    }
    return {
      setPin: () => undefined,
      close: () => {
        map.remove();
      },
    };
  }

  let own: Marker | null = null;
  const label = options.pinLabel ?? first?.label ?? '';
  const setPin = (pin: MapPin | null) => {
    if (pin === null) {
      own?.remove();
      own = null;
      return;
    }
    if (own) {
      own.setLngLat([pin.lng, pin.lat]);
    } else {
      const made = marker(pin, brand, true).addTo(map);
      made.on('dragend', () => {
        const { lat, lng } = made.getLngLat();
        onMove({ lat: round(lat), lng: round(lng) });
      });
      made.getElement().addEventListener('keydown', (event) => {
        const to = moved(made.getLngLat(), event.key, event.shiftKey);
        if (to === null) return;
        // The map itself also listens to the arrows.
        event.preventDefault();
        event.stopPropagation();
        made.setLngLat([to.lng, to.lat]);
        onMove(to);
      });
      own = made;
    }
    if (!map.getBounds().contains([pin.lng, pin.lat])) {
      map.jumpTo({ center: [pin.lng, pin.lat], zoom: STREET });
    }
  };
  if (first) setPin(first);
  map.on('click', (event: MapMouseEvent) => {
    const to = { lat: round(event.lngLat.lat), lng: round(event.lngLat.lng) };
    setPin({ ...to, label });
    onMove(to);
  });
  return {
    setPin,
    close: () => {
      map.remove();
    },
  };
}
