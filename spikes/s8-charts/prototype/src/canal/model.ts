// What the drawings of B-03b know: the canals of a tooth, every value with its day and its dentist,
// and the rules between them. Whether the treatment is open or over is read from the chart.
import { DOCTOR, TODAY } from '../care/model.ts';

export const OTHER = 'د. باسل الخطيب';
export const FIRST_DAY = '22/12/2026';

export type CanalState = 'found' | 'missing' | 'shaped' | 'medicated' | 'filled';
export const STATES: readonly (readonly [CanalState, string])[] = [
  ['missing', 'مسدودة أو لم توجد'],
  ['found', 'وُجدت'],
  ['shaped', 'حُضّرت'],
  ['medicated', 'فيها دواء'],
  ['filled', 'حُشيت'],
];
/** A dentist's own letters, and the words everybody reads. */
export const CANALS: Readonly<Record<string, string>> = {
  MB: 'الإنسية الدهليزية',
  MB2: 'الإنسية الدهليزية الثانية',
  ML: 'الإنسية اللسانية',
  DB: 'الوحشية الدهليزية',
  DL: 'الوحشية اللسانية',
  D: 'الوحشية',
  P: 'الحنكية',
  B: 'الدهليزية',
  L: 'اللسانية',
};
/** What a lower first molar may have; the usual three stand first. */
export const OFFERED: readonly string[] = ['MB', 'ML', 'D', 'DL', 'DB'];

export type FieldId =
  | 'state'
  | 'length'
  | 'guess'
  | 'apex'
  | 'ray'
  | 'from'
  | 'file'
  | 'taper'
  | 'drug'
  | 'fill'
  | 'sealer';
export interface Value {
  v: string;
  by: string;
  day: string;
  /** It corrects the one under it, with this reason. */
  fixes?: string;
}
export interface Canal {
  id: string;
  /** The letters, or a name that was typed. */
  name: string;
  /** Each field's values, the newest first. */
  has: Readonly<Partial<Record<FieldId, readonly Value[]>>>;
  /** It was no canal: why. */
  gone?: string;
}
export const nameOf = (c: Pick<Canal, 'name'>) =>
  CANALS[c.name] ? `القناة ${CANALS[c.name] ?? ''}` : `القناة «${c.name}»`;
export const newest = (c: Canal, f: FieldId): Value | undefined => c.has[f]?.[0];
export const valueOf = (c: Canal, f: FieldId) => newest(c, f)?.v ?? '';
/** The value of an earlier day that stands under today's. */
export const underOf = (c: Canal, f: FieldId): Value | undefined =>
  newest(c, f)?.day === TODAY ? c.has[f]?.[1] : undefined;

/** Today's word of a dentist replaces only that dentist's own of today; everything else stays under
 * it. The same value measured again is a value of today; only an empty one takes it off. */
export function written(c: Canal, f: FieldId, v: string, by = DOCTOR): Canal {
  const all = c.has[f] ?? [];
  const own = all[0]?.day === TODAY && all[0].by === by;
  const old = own ? all.slice(1) : all;
  const fixes = own ? all[0]?.fixes : undefined;
  const next = v === '' ? old : [{ v, by, day: TODAY, ...(fixes ? { fixes } : {}) }, ...old];
  return { ...c, has: { ...c.has, [f]: next } };
}
/** What this visit wrote in a field, and what an earlier one did. */
export const todayOf = (c: Canal, f: FieldId) => (newest(c, f)?.day === TODAY ? valueOf(c, f) : '');
export const earlierOf = (c: Canal, f: FieldId): Value | undefined =>
  newest(c, f)?.day === TODAY ? undefined : newest(c, f);
export function corrected(c: Canal, f: FieldId, why: string): Canal {
  const [now, ...rest] = c.has[f] ?? [];
  return now ? { ...c, has: { ...c.has, [f]: [{ ...now, fixes: why }, ...rest] } } : c;
}

export interface Session {
  day: string;
  by: string;
  numb: string;
  dam: string;
  wash: string;
  cover: string;
  next: string;
}
export const NEW_SESSION: Session = {
  day: TODAY,
  by: DOCTOR,
  numb: '',
  dam: '',
  wash: '',
  cover: '',
  next: '',
};
/** Read from the chart (B-03b criterion 5); only stopping is a dentist's own word. */
export type Phase =
  | 'none'
  | 'open'
  | 'finished'
  | 'stopped'
  | 'unfinished'
  | 'pull'
  | 'over'
  | 'mistake';
export const PHASE: Readonly<
  Record<Phase, readonly [string, 'info' | 'success' | 'warning' | 'neutral']>
> = {
  none: ['مخطط له', 'info'],
  open: ['بدأ ولم يكتمل', 'warning'],
  finished: ['اكتمل', 'success'],
  stopped: ['أُوقف قبل أن يكتمل', 'warning'],
  unfinished: ['لم يكتمل', 'warning'],
  pull: ['لم يكتمل، وينتظر القلع', 'warning'],
  over: ['انتهى: قُلع السن', 'neutral'],
  mistake: ['بدأ خطأً', 'neutral'],
};
/** Two dentists wrote on one canal; the patient withdrew the consent. */
export type Asks = 'clash' | 'consent';
export interface Work {
  canals: readonly Canal[];
  before: readonly Session[];
  now: Session;
  phase: Phase;
  stop?: { why: string; left: string };
  why?: string;
  /** What finishing did to the bill: charged now, charged by an earlier finish, or free. */
  bill?: 'now' | 'before' | 'free';
  /** «تم اليوم» without this page. */
  bare?: boolean;
  /** What was answered when the consent had changed between two sessions. */
  consent?: string;
  /** What must be answered before going on; it comes back when the answer is taken back. */
  asks?: readonly Asks[];
}
/** A treatment stands on the tooth. */
export const stands = (w: Work) => !['none', 'mistake'].includes(w.phase);
export const live = (w: Work) => w.canals.filter((c) => c.gone === undefined);
/** A canal that could not be found has nothing to fill. */
export const unfilled = (w: Work) =>
  live(w).filter((c) => !['filled', 'missing'].includes(valueOf(c, 'state')));
export const missing = (w: Work) => live(w).filter((c) => valueOf(c, 'state') === 'missing');
/** How far it is, in words: one that was not found is never counted as filled. */
export function filledWords(w: Work): string {
  const all = live(w);
  const lost = missing(w).length;
  const done = all.filter((c) => valueOf(c, 'state') === 'filled').length;
  const rest = lost === 0 ? '' : lost === 1 ? '، وواحدة لم توجد' : `، و${String(lost)} لم توجد`;
  return `حُشي ${String(done)} من ${String(all.length)}${rest}`;
}
/** Filled, and nobody wrote how long it is. */
export const noLength = (w: Work) =>
  live(w).filter((c) => valueOf(c, 'state') === 'filled' && valueOf(c, 'length') === '');
/** The visit wrote something of its own. */
export const wroteToday = (w: Work) =>
  w.canals.some((c) => Object.values(c.has).some((all) => all[0]?.day === TODAY)) ||
  [w.now.numb, w.now.dam, w.now.wash, w.now.cover, w.now.next].some((v) => v !== '');

/** The question was answered. */
export const answered = (w: Work, ask: Asks): Work => ({
  ...w,
  asks: (w.asks ?? []).filter((a) => a !== ask),
});
export const LOW = 8;
export const HIGH = 35;
/** What a length that cannot be was meant to be, when a dot slipped. */
export function lengthDoubt(text: string): { ask: string; meant?: string } | undefined {
  const n = Number(text);
  if (text === '' || Number.isNaN(n) || (n >= LOW && n <= HIGH)) return undefined;
  const meant = [n / 10, n * 10].find((x) => x >= LOW && x <= HIGH);
  return {
    ask: `الطول ${mm(text)} خارج المعتاد، بين ${String(LOW)} و${String(HIGH)}.`,
    ...(meant === undefined ? {} : { meant: String(Math.round(meant * 10) / 10) }),
  };
}
/** Lengths that cannot be, and were left so. */
export const oddLength = (w: Work) =>
  live(w).filter((c) => lengthDoubt(valueOf(c, 'length')) !== undefined);
export const mm = (v: string) => `\u2066${v}\u2069 مم`;
export const latin = (v: string) => `\u2066${v}\u2069`;

const said = (name: string, v: string) => (v ? [`${name}: ${v}`] : []);
export function sessionWords(s: Session): readonly string[] {
  return [
    ...said('التخدير', s.numb),
    ...said('الحاجز المطاطي', s.dam),
    ...said('الغسل', s.wash),
    ...said('الإغلاق بعد الجلسة', s.cover),
    ...said('للمرة القادمة', s.next),
  ];
}
const FIELD: readonly (readonly [FieldId, string])[] = [
  ['length', 'الطول العامل'],
  ['file', 'آخر مبرد'],
  ['taper', 'الاستدقاق'],
  ['drug', 'الدواء'],
  ['fill', 'طريقة الحشو'],
  ['sealer', 'المعجون'],
];
export const stateName = (v: string) => STATES.find(([s]) => s === v)?.[1] ?? 'لم تُذكر حالتها';
/** Only what today wrote. A canal filled at a length of an earlier day names that day and dentist. */
export const canalLine = (c: Canal) => {
  const state = todayOf(c, 'state');
  const filled = valueOf(c, 'state') === 'filled';
  const old = state === 'filled' ? earlierOf(c, 'length') : undefined;
  return [
    nameOf(c),
    ...(state ? [stateName(state)] : []),
    ...(old ? [`الطول العامل ${mm(old.v)} كما قاسه ${old.by} في ${old.day}`] : []),
    ...FIELD.flatMap(([f, name]) => {
      const fits = f === 'drug' ? !filled : f === 'fill' || f === 'sealer' ? filled : true;
      const v = fits ? todayOf(c, f) : '';
      return v ? [`${name} ${f === 'length' ? mm(v) : latin(v)}`] : [];
    }),
  ].join('، ');
};
/** The lines that a press adds to the note: canal by canal, then the session. */
export function noteOf(tooth: string, w: Work): readonly string[] {
  if (!wroteToday(w)) return [];
  const today = live(w).filter((c) => Object.values(c.has).some((all) => all[0]?.day === TODAY));
  const rest = sessionWords(w.now);
  return [
    `سحب عصب السن ${tooth}، ${PHASE[w.phase][0]}.`,
    ...today.map((c) => `${canalLine(c)}.`),
    ...(rest.length > 0 ? [`${rest.join('، ')}.`] : []),
  ];
}

const at = (v: string): Value => ({ v, by: OTHER, day: FIRST_DAY });
const canal = (
  name: string,
  length: string,
  file: string,
  state: CanalState = 'medicated',
): Canal => ({
  id: name,
  name,
  has: {
    state: [at(state)],
    length: [at(length)],
    apex: [at(length)],
    file: [at(file)],
    taper: [at('04')],
    drug: [at('هيدروكسيد الكالسيوم')],
    from: [at('حدبة الجهة نفسها')],
  },
});
export const FIRST: Session = {
  day: FIRST_DAY,
  by: OTHER,
  numb: 'إحصار سفلي، أمبولة واحدة',
  dam: 'نعم',
  wash: 'هيبوكلوريت',
  cover: 'حشوة مؤقتة',
  next: 'ابحث عن قناة رابعة في الجذر الوحشي',
};
export const SECOND: Work = {
  canals: [canal('MB', '19.5', '25'), canal('ML', '19', '25'), canal('D', '20.5', '30')],
  before: [FIRST],
  now: NEW_SESSION,
  phase: 'open',
};
export const START: Work = { canals: [], before: [], now: NEW_SESSION, phase: 'open' };
export const PLANNED: Work = { ...START, phase: 'none' };
/** Finished, stopped or closed by mistake, taken back before the visit is signed. */
export function reopened(w: Work): Work {
  if (w.bare && w.canals.length === 0) return PLANNED;
  return {
    canals: w.canals,
    before: w.before,
    now: w.now,
    phase: 'open',
    ...(w.consent ? { consent: w.consent } : {}),
    ...(w.asks ? { asks: w.asks } : {}),
    ...(w.bill === 'before' ? { bill: 'before' as const } : {}),
  };
}
export const finished = (w: Work, free = false): Work => ({
  ...w,
  phase: 'finished',
  bill: w.bill === 'before' ? 'before' : free ? 'free' : 'now',
});
/** Everything filled today. */
export const FILLED: Work = {
  ...SECOND,
  canals: SECOND.canals.map((c) =>
    written(written(written(c, 'state', 'filled'), 'fill', 'قمع واحد'), 'sealer', 'سيراميك حيوي'),
  ),
  now: { ...NEW_SESSION, numb: 'إحصار سفلي', dam: 'نعم', wash: 'هيبوكلوريت، EDTA' },
};
/** Nobody came back: the last session is six weeks old. */
const LATE_DAY = '22/11/2026';
export const LATE: Work = {
  ...SECOND,
  before: [{ ...FIRST, day: LATE_DAY }],
  canals: SECOND.canals.map((c) => ({
    ...c,
    has: Object.fromEntries(
      Object.entries(c.has).map(([f, all]) => [f, all.map((v) => ({ ...v, day: LATE_DAY }))]),
    ),
  })),
};
