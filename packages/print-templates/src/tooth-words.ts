// A tooth and a part of the mouth by the names the clinic's screens give them (the `dental` texts of
// packages/i18n; a test holds the two together), for the papers that name a tooth in the dentist's
// words (slice B-02-02).
import type { Area } from '@shifa/dental-chart';

/** By the last digit: the name before the side, and whether it takes the feminine. */
const FAMILY: readonly (readonly [name: string, feminine: boolean])[] = [
  ['', false],
  ['الثنية', true],
  ['الرباعية', true],
  ['الناب', false],
  ['الضاحك الأول', false],
  ['الضاحك الثاني', false],
  ['الرحى الأولى', true],
  ['الرحى الثانية', true],
  ['الرحى الثالثة', true],
];
const MILK: typeof FAMILY = [...FAMILY.slice(0, 4), ...FAMILY.slice(6, 8)];

const quadrantOf = (n: number) => Math.floor(n / 10);
const isUpper = (n: number) => [1, 2, 5, 6].includes(quadrantOf(n));
const isRight = (n: number) => [1, 4, 5, 8].includes(quadrantOf(n));
const jaw = (n: number, feminine: boolean) =>
  `${isUpper(n) ? 'العلوي' : 'السفلي'}${feminine ? 'ة' : ''}`;
const side = (n: number, feminine: boolean) =>
  isRight(n) ? (feminine ? 'اليمنى' : 'الأيمن') : feminine ? 'اليسرى' : 'الأيسر';

/** «الرحى الأولى السفلية اليمنى», «الناب اللبني العلوي الأيسر». */
export function toothText(n: number): string {
  const milk = quadrantOf(n) > 4;
  const [name, feminine] = (milk ? MILK : FAMILY)[n % 10] ?? ['', false];
  const kind = milk ? [`اللبني${feminine ? 'ة' : ''}`] : [];
  return [name, ...kind, jaw(n, feminine), side(n, feminine)].join(' ');
}

export const AREA_TEXT: Readonly<Record<Area, string>> = {
  mouth: 'الفم كله',
  upper: 'الفك العلوي',
  lower: 'الفك السفلي',
  q1: 'الربع العلوي الأيمن',
  q2: 'الربع العلوي الأيسر',
  q3: 'الربع السفلي الأيسر',
  q4: 'الربع السفلي الأيمن',
};

/** From the patient's right to their left, as a mouth is read. */
const placeInArch = (n: number) => (isRight(n) ? -(n % 10) : n % 10);

/** Its two ends and where it stands: «35 إلى 37», «السفلي الأيسر» (or «السفلي» over the middle). */
export function bridgeWords(teeth: readonly number[]): { from: number; to: number; place: string } {
  const all = teeth.toSorted((a, b) => placeInArch(a) - placeInArch(b));
  const [from = 0] = all;
  const to = all.at(-1) ?? from;
  const place =
    isRight(from) === isRight(to) ? `${jaw(from, false)} ${side(from, false)}` : jaw(from, false);
  return { from, to, place };
}
