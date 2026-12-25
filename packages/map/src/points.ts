// '@shifa/map/points' (slice A-11a-03): what needs no map drawn, so a page rendered on the server
// takes it without MapLibre.
export interface Point {
  lat: number;
  lng: number;
}

/** Six decimals: about 10 cm. */
export const round = (n: number): number => Math.round(n * 1e6) / 1e6;

/** One press of an arrow key moves the pin about two metres at Syria's latitude. */
const STEP = 0.000_02;
const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [STEP, 0],
  ArrowDown: [-STEP, 0],
  ArrowLeft: [0, -STEP],
  ArrowRight: [0, STEP],
};

/** The place after an arrow key, ten steps further with Shift; null for another key. */
export function moved(from: Point, key: string, big: boolean): Point | null {
  const step = ARROWS[key];
  if (step === undefined) return null;
  const by = big ? 10 : 1;
  return { lat: round(from.lat + step[0] * by), lng: round(from.lng + step[1] * by) };
}

const IN_APP = /FBAN|FBAV|FB_IAB|Instagram/i;

/**
 * «الاتجاهات» (spec A-11a criterion 11): the phone's own map app, opened by a plain link so it
 * works without scripts. Android takes `geo:`, but browsers inside Facebook and Instagram refuse
 * it, so they and computers get a web address; an iPhone opens Apple's maps.
 */
export function mapsLink({ lat, lng }: Point, userAgent = ''): string {
  const at = `${String(lat)},${String(lng)}`;
  if (/iPhone|iPad|iPod/i.test(userAgent)) return `https://maps.apple.com/?daddr=${at}`;
  if (/Android/i.test(userAgent) && !IN_APP.test(userAgent)) return `geo:${at}?q=${at}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(at)}`;
}
