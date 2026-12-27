import { surfaceName } from '../words.ts';
import type { Side, SiteKey, SiteName } from './model.ts';

export const SITE_WORD: Readonly<Record<SiteName, string>> = {
  D: 'الوحشي',
  C: 'الوسط',
  M: 'الإنسي',
};
/** The same words as the surfaces of a tooth: one name for one side. */
export const sideWord = (side: Side, n: number) => surfaceName(n, side === 'buccal' ? 'B' : 'L');
export const place = (s: SiteKey) =>
  `السن ${String(s.n)}، ${sideWord(s.side, s.n)}، ${SITE_WORD[s.site]}`;
