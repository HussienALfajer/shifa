// The invented visits of the drawings: what was recorded before, and what today adds.
import type { Surface } from '../art/tooth.ts';
import { recordOn } from '../dental/done.ts';
import { allTeeth, emptyChart, type Layer } from '../dental/model.ts';
import { adultMouth, childMouth, toddlerMouth } from '../examples.ts';
import { type AnyItem, type ExtraItem, nameOf } from './catalogue.ts';
import {
  addExtra,
  addWide,
  type Fact,
  linesOf,
  type Mouth,
  setFact,
  startMouth,
  TODAY,
  takeOff,
  withChart,
} from './mouth.ts';
import type { Past, Photo } from './past.ts';
import { NOT_SENT, type Release } from './release.ts';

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

const say = (
  m: Mouth,
  base: string,
  change: Partial<Fact>,
  n = Number(base.split(':')[0]),
): Mouth => {
  const line = linesOf(m, n).find((l) => l.base === base);
  if (!line) throw new Error(`nothing at ${base}`);
  return setFact(m, line, change);
};

/** What an earlier visit saw on a tooth, and what took its place. */
const was = (
  n: number,
  item: AnyItem,
  date: string,
  until: string,
  surfaces: readonly Surface[] = [],
  over: Partial<Fact> = {},
  how: NonNullable<Past['how']> = 'treated',
): Past => ({
  line: {
    key: `old-${String(n)}-${item}-${date}`,
    base: '',
    n,
    item,
    layer: 'existing',
    name: nameOf(item, 'existing'),
    surfaces,
    fact: before({ date, ...over }),
  },
  until,
  how,
});
const [FIRST, CHECK, FILLED, IMPLANT] = ['10/03/2022', '05/06/2024', '19/06/2024', '20/02/2025'];

export function recordsMouth(): Mouth {
  let m = signed(startMouth(adultMouth()));
  m = old(m, 37, 'mobility', '2');
  m = old(m, 17, 'watch');
  m = old(m, 46, 'apical');
  m = old(m, 48, 'impacted', 'بالعظم');
  for (const base of ['18:existing-missing', '28:existing-extracted', '11:existing-crown'])
    m = say(m, base, { date: FIRST });
  for (const base of ['25:existing-extracted', '44:existing-missing'])
    m = say(m, base, { date: FIRST });
  m = say(m, 'b1', { date: FIRST, where: 'else' }, 24);
  m = say(m, '48:planned-extracted', { reason: 'انطمار' });
  m = say(m, '46:existing-caries', { detail: 'عميق' });
  m = say(m, '14:planned-filling', { referred: true });
  m = say(m, '16:existing-filling', { detail: 'كومبوزيت', date: FILLED, done: FILLED });
  m = say(m, '36:existing-implant', { date: IMPLANT, done: IMPLANT });
  m = say(m, '36:existing-crown', { date: '12/06/2025', done: '12/06/2025', detail: 'زيركون' });
  m = addWide(m, { item: 'scaling', area: 'الفم كله', layer: 'planned' }, before());
  return {
    ...m,
    notes: { 46: 'ألم ليلي منذ أسبوع، يزداد مع البارد.' },
    diagnoses: { 46: ['التهاب لب غير ردود'] },
    said: {
      'note:46': { by: DOCTOR, date: '12/11/2026' },
      'dx:46': { by: DOCTOR, date: '12/11/2026' },
    },
    past: [
      was(16, 'caries', CHECK, FILLED, ['M', 'O', 'D'], { detail: 'متوسط' }),
      was(36, 'caries', FIRST, CHECK, ['O', 'D'], { detail: 'عميق' }, 'extracted'),
      was(36, 'extracted', CHECK, IMPLANT, [], { done: CHECK }),
    ],
    photos: [
      { id: 1, name: 'صورة شعاعية', kind: 'xray', date: CHECK, by: DOCTOR, teeth: [16] },
      { id: 2, name: 'صورة شعاعية', kind: 'xray', date: IMPLANT, by: DOCTOR, teeth: [35, 36, 37] },
      { id: 3, name: 'صورة شعاعية', kind: 'xray', date: '12/11/2026', by: DOCTOR, teeth: [46] },
      {
        id: 4,
        name: 'صورة داخل الفم',
        kind: 'photo',
        date: '12/11/2026',
        by: ASSISTANT,
        teeth: [],
      },
    ],
    ended: [
      {
        kind: 'wrong',
        n: 26,
        words: 'نخر، إنسي',
        why: 'السن المقصود 16',
        by: DOCTOR,
        date: '12/11/2026',
        was: { by: DOCTOR, date: CHECK },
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
  let { chart } = startMouth(childMouth());
  chart = recordOn(chart, 74, 'existing', 'caries', ['O', 'M', 'D']);
  let m = signed(startMouth(chart));
  m = say(m, '54:existing-filling', { done: '12/11/2026', detail: 'زجاجية (GIC)' });
  m = say(m, '74:existing-caries', { detail: 'عميق' });
  m = old(m, 75, 'steel');
  m = old(m, 75, 'pulpotomy');
  m = old(m, 36, 'sealant');
  m = say(m, '74:planned-extracted', { reason: 'نخر لا يمكن ترميمه' });
  return {
    ...m,
    past: [
      was(54, 'caries', '03/05/2026', '12/11/2026', ['O']),
      // The first molar came where the milk tooth never was; the front one changed.
      was(51, 'caries', '14/01/2025', '02/03/2026', ['M'], {}, 'fell'),
    ],
  };
};
export const primaryMouth = (): Mouth => signed(startMouth(toddlerMouth()));

/** After the mouth was sent, one record of it turned out to be wrong. */
export function changedMouth(): Mouth {
  const m = recordsMouth();
  const line = linesOf(m, 23).find((l) => l.item === 'caries');
  return line ? takeOff(m, line, DOCTOR, 'تصبّغ على السطح وليس نخرًا') : m;
}

/** What a signed visit already sent, by the state that is drawn. */
export function sentBefore(id: string, m: Mouth): Release {
  const at = '28/12/2026، 11:08';
  const sent: Release = { state: 'sent', copy: m, at, opened: '28/12/2026، 18:20', versions: 1 };
  if (id === 'sent') return sent;
  if (id === 'changed')
    return { ...sent, copy: recordsMouth(), at: '12/11/2026، 11:08', opened: '12/11/2026، 18:20' };
  if (id === 'withdrawn') return { ...sent, state: 'withdrawn', at: '28/12/2026، 11:20' };
  return NOT_SENT;
}
export const newPhoto = (m: Mouth, n: number, by: string): Photo => ({
  id: m.photos.length + 1,
  name: 'صورة شعاعية',
  kind: 'xray',
  date: TODAY,
  by,
  teeth: [n],
});
