import { isUpper } from '../art/tooth.ts';
import type { Side, SiteKey } from './model.ts';

const SITE_WORD = { D: 'وحشي', C: 'وسط', M: 'إنسي' } as const;
const sideWord = (side: Side, n: number) =>
  side === 'buccal' ? 'دهليزي' : isUpper(n) ? 'حنكي' : 'لساني';
export const place = (s: SiteKey) => `${String(s.n)} ${sideWord(s.side, s.n)} ${SITE_WORD[s.site]}`;
