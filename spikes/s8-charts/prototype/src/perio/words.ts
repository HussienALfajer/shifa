import { surfaceName } from '../words.ts';
import type { Side, SiteKey, SiteName } from './model.ts';

export const SITE_WORD: Readonly<Record<SiteName, string>> = {
  D: 'الوحشي',
  C: 'الوسط',
  M: 'الإنسي',
};
/** The same words as the surfaces of a tooth: one name for one side. */
export const sideWord = (side: Side, n: number) => surfaceName(n, side === 'buccal' ? 'B' : 'L');
/** So many places, as Arabic counts them. */
export const placesOf = (n: number) =>
  n === 0
    ? 'لا شيء'
    : n === 1
      ? 'موضع واحد'
      : n === 2
        ? 'موضعان'
        : `${String(n)} ${n % 100 >= 3 && n % 100 <= 10 ? 'مواضع' : 'موضعًا'}`;
/** «في» and so many places. */
export const inPlaces = (n: number) => `في ${n === 2 ? 'موضعين' : placesOf(n)}`;
export const place = (s: SiteKey) =>
  `السن ${String(s.n)}، ${sideWord(s.side, s.n)}، ${SITE_WORD[s.site]}`;
