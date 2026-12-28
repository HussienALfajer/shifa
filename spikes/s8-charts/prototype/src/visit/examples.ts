// The invented visits of the drawings: what was recorded before, and what today adds.

import { recordOn } from '../dental/done.ts';
import { allTeeth, emptyChart, type Layer } from '../dental/model.ts';
import { adultMouth, childMouth, toddlerMouth } from '../examples.ts';
import type { ExtraItem } from './catalogue.ts';
import {
  addExtra,
  type Fact,
  linesOf,
  type Mouth,
  setFact,
  startMouth,
  TODAY,
  withChart,
} from './mouth.ts';

export const DOCTOR = 'د. سمر العلي';
export const ASSISTANT = 'هبة (المساعدة)';
export const before = (over: Partial<Fact> = {}): Fact => ({
  by: DOCTOR,
  date: '12/11/2026',
  now: false,
  ...over,
});
const now = (by: string): Fact => ({ by, date: TODAY, now: true });

/** Every record of a chart, as an earlier signed visit left it. */
function signed(m: Mouth): Mouth {
  const facts: Record<string, readonly Fact[]> = {};
  let id = m.next;
  for (const n of allTeeth(m.chart))
    for (const l of linesOf(m, n)) facts[l.base] = [{ ...before(), id: id++, on: l.surfaces }];
  return { ...m, facts, next: id };
}
const old = (m: Mouth, n: number, item: ExtraItem, detail?: string, layer: Layer = 'existing') =>
  addExtra(m, n, layer, item, before(detail ? { detail } : {}));

const say = (m: Mouth, base: string, change: Partial<Fact>): Mouth => {
  const line = linesOf(m, Number(base.split(':')[0])).find((l) => l.base === base);
  if (!line) throw new Error(`nothing at ${base}`);
  return setFact(m, line, change);
};

export function recordsMouth(): Mouth {
  let m = signed(startMouth(adultMouth()));
  m = old(m, 37, 'mobility', '2');
  m = old(m, 17, 'watch');
  m = old(m, 46, 'apical');
  m = say(m, '48:planned-extracted', { reason: 'انطمار' });
  m = say(m, '46:existing-caries', { detail: 'عميق' });
  m = say(m, '14:planned-filling', { referred: true });
  m = say(m, '16:existing-filling', { detail: 'كومبوزيت', where: 'here' });
  m = say(m, '36:existing-implant', { where: 'here' });
  return {
    ...m,
    notes: { 46: 'ألم ليلي منذ أسبوع، يزداد مع البارد.' },
    diagnoses: { 46: ['التهاب لب غير ردود'] },
    ended: [
      {
        kind: 'wrong',
        n: 26,
        words: 'نخر، إنسي',
        why: 'السن المقصود 16',
        by: DOCTOR,
        date: '12/11/2026',
      },
    ],
  };
}
const put = (m: Mouth, n: number, s: readonly ('O' | 'M' | 'D' | 'B')[], by: string): Mouth =>
  withChart(m, recordOn(m.chart, n, 'existing', 'caries', s), now(by));

/** Two records wait on the device. */
export const waitingMouth = (): Mouth =>
  put(put(recordsMouth(), 47, ['O'], DOCTOR), 37, ['O', 'D'], DOCTOR);
/** The assistant wrote on 47 while the dentist did. */
export const conflictMouth = (): Mouth => put(recordsMouth(), 47, ['O', 'M'], DOCTOR);
export const theirs = (m: Mouth): Mouth =>
  withChart(m, recordOn(m.chart, 47, 'existing', 'filling', ['O']), now(ASSISTANT));
export const assistantMouth = (): Mouth => put(recordsMouth(), 47, ['O'], ASSISTANT);
export const emptyMouth = (): Mouth => startMouth(emptyChart('permanent'));
export const mixedMouth = (): Mouth => {
  let m = signed(startMouth(childMouth()));
  m = old(m, 75, 'steel');
  m = old(m, 75, 'pulpotomy');
  m = old(m, 36, 'sealant');
  return say(m, '74:planned-extracted', { reason: 'نخر لا يُرمَّم' });
};
export const primaryMouth = (): Mouth => signed(startMouth(toddlerMouth()));
