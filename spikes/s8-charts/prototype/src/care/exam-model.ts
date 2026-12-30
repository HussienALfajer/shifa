// The examination of B-03a: its places, what is said of each, and the rules of the jaw joint and the
// tooth wear. A place starts as not looked at, and is never read as healthy.
import { TODAY } from './model.ts';

export type PartId = 'face' | 'soft' | 'bite' | 'joint' | 'wear';
export interface Place {
  id: string;
  name: string;
  /** Where on it a finding may stand. */
  sides: readonly string[];
}
const SIDES = ['يمين', 'وسط', 'يسار'] as const;
const place = (id: string, name: string, sides: readonly string[] = SIDES): Place => ({
  id,
  name,
  sides,
});
export const FACE: readonly Place[] = [
  place('face', 'الوجه: تناظره وتورمه', ['يمين', 'يسار']),
  place('nodes', 'العقد اللمفاوية في العنق', ['يمين', 'يسار']),
  place('glands', 'الغدد اللعابية', ['يمين', 'يسار']),
];
export const SOFT: readonly Place[] = [
  place('lips', 'الشفتان', ['العليا', 'السفلى']),
  place('cheeks', 'باطن الخدين', ['يمين', 'يسار']),
  place('tongue', 'اللسان', ['الجانب الأيمن', 'الظهر', 'الجانب الأيسر', 'الأسفل']),
  place('floor', 'قاع الفم'),
  place('palate', 'سقف الحلق'),
  place('gums', 'اللثة', ['فوق يمين', 'فوق يسار', 'تحت يمين', 'تحت يسار']),
  place('throat', 'الحلق واللوزتان', ['يمين', 'يسار']),
];
export const PLACES = [...FACE, ...SOFT];
export const placeName = (id: string) => PLACES.find((p) => p.id === id)?.name ?? id;

export interface Found {
  text: string;
  side: string;
  mm: string;
  photo: boolean;
  /** The day it is looked at again, 'no' when it need not be, and '' until that is said. */
  again: string;
}
export type Look = { s: 'well' } | { s: 'found'; f: Found };
export const NEW: Found = { text: '', side: '', mm: '', photo: false, again: '' };
/** A number that may stand below zero keeps its sign on its left, inside an Arabic line too. */
export const mmWords = (v: string) => `\u2066${v}\u2069 مم`;
/** The day it waits for, where it waits. */
export const waitsFor = (f: Found) => (f.again === 'no' ? '' : f.again);
export const foundWords = (id: string, f: Found) =>
  [
    `${placeName(id)}${f.side ? `، ${f.side}` : ''}: ${f.text || 'مشاهدة لم تُكتب'}`,
    f.mm ? mmWords(f.mm) : '',
  ]
    .filter(Boolean)
    .join('، ');

/** A choice of the bite; `usual` is what «الباقي سليم» may write, where there is such a thing. */
export interface BiteRow {
  id: string;
  name: string;
  options: readonly string[];
  usual?: string;
  many?: true;
}
const CLASSES = ['الصنف الأول', 'الصنف الثاني', 'الصنف الثالث', 'لا تُحدَّد'];
export const BITE: readonly BiteRow[] = [
  { id: 'right', name: 'علاقة الأرحاء، يمين', options: CLASSES },
  { id: 'left', name: 'علاقة الأرحاء، يسار', options: CLASSES },
  {
    id: 'cross',
    name: 'عضة معكوسة',
    options: ['لا', 'أمامية', 'خلفية يمين', 'خلفية يسار'],
    usual: 'لا',
    many: true,
  },
  { id: 'open', name: 'عضة مفتوحة', options: ['لا', 'أمامية', 'خلفية'], usual: 'لا' },
  { id: 'grind', name: 'علامات صرير', options: ['لا', 'نعم'], usual: 'لا' },
];
export const BITE_MM = [
  { id: 'overbite', name: 'التغطية العمودية' },
  { id: 'overjet', name: 'البروز الأفقي' },
] as const;

export const JOINT_ASKS = [
  {
    id: 'pain',
    short: 'ألم في الصدغ أو الفك',
    name: 'ألم في الصدغ أو الفك، مرة في الأسبوع أو أكثر',
  },
  {
    id: 'move',
    short: 'ألم عند الفتح أو المضغ',
    name: 'ألم عند فتح الفم أو المضغ، مرة في الأسبوع أو أكثر',
  },
  {
    id: 'lock',
    short: 'يعلق الفك أو لا ينفتح',
    name: 'يعلق الفك أو لا ينفتح، مرة في الأسبوع أو أكثر',
  },
] as const;
export const JOINT_SIGNS = [
  {
    id: 'sound',
    name: 'صوت المفصل',
    options: ['لا', 'طقطقة يمين', 'طقطقة يسار', 'خشخشة يمين', 'خشخشة يسار'],
  },
  { id: 'deviate', name: 'انحراف عند الفتح', options: ['لا', 'إلى اليمين', 'إلى اليسار'] },
  {
    id: 'muscle',
    name: 'عضلات مؤلمة عند اللمس',
    options: ['لا', 'الصدغية يمين', 'الصدغية يسار', 'الماضغة يمين', 'الماضغة يسار'],
  },
] as const;
export const NARROW = 35;

/** From the patient's right to the left, as the dentist faces them. */
export const SEXTANTS = [
  { id: 's1', name: 'فوق، يمين', teeth: '17 إلى 14' },
  { id: 's2', name: 'فوق، أمام', teeth: '13 إلى 23' },
  { id: 's3', name: 'فوق، يسار', teeth: '24 إلى 27' },
  { id: 's6', name: 'تحت، يمين', teeth: '47 إلى 44' },
  { id: 's5', name: 'تحت، أمام', teeth: '43 إلى 33' },
  { id: 's4', name: 'تحت، يسار', teeth: '34 إلى 37' },
] as const;
export const NONE = 'لا أسنان';
export const WEAR_WORDS = [
  ['0', 'لا تآكل'],
  ['1', 'بداية فقد في سطح المينا'],
  ['2', 'فقد واضح في أقل من نصف السطح'],
  ['3', 'فقد في نصف السطح أو أكثر'],
] as const;

export interface Exam {
  looks: Readonly<Record<string, Look>>;
  /** Bite, joint and wear: the chosen words or the typed number of each row. */
  said: Readonly<Record<string, string>>;
}
export const EMPTY: Exam = { looks: {}, said: {} };
export const saidOf = (e: Exam, id: string) => e.said[id] ?? '';

/** The sum and its level, only when all six are said. */
export function wear(e: Exam) {
  const values = SEXTANTS.map((s) => saidOf(e, s.id));
  const left = values.filter((v) => v === '').length;
  if (left > 0) return { left };
  const scored = values.filter((v) => v !== NONE);
  if (scored.length === 0) return { left, sum: 0, level: undefined, none: 6 };
  const sum = scored.reduce((n, v) => n + Number(v), 0);
  const level = sum <= 2 ? 'لا يُذكر' : sum <= 8 ? 'خفيف' : sum <= 13 ? 'متوسط' : 'شديد';
  return { left, sum, level, none: 6 - scored.length };
}
/** Any yes, or a narrow opening in an adult, asks for a look at the joint. It is no diagnosis. */
export function joint(e: Exam, adult = true) {
  const asks = JOINT_ASKS.map((q) => saidOf(e, q.id));
  const mm = Number(saidOf(e, 'mm'));
  const narrow = adult && mm > 0 && mm < NARROW;
  if (asks.includes('نعم') || narrow) return { word: 'needs' as const, narrow };
  const left = asks.filter((a) => a === '').length;
  return left > 0 ? { word: 'left' as const, left, narrow } : { word: 'none' as const, narrow };
}

export const PARTS: readonly { id: PartId; name: string; short: string }[] = [
  { id: 'face', name: 'الوجه والعنق', short: 'الوجه' },
  { id: 'soft', name: 'الأنسجة الرخوة', short: 'الأنسجة' },
  { id: 'bite', name: 'الإطباق', short: 'الإطباق' },
  { id: 'joint', name: 'مفصل الفك', short: 'المفصل' },
  { id: 'wear', name: 'تآكل الأسنان', short: 'التآكل' },
];
const ROWS: Readonly<Record<PartId, readonly string[]>> = {
  face: FACE.map((p) => p.id),
  soft: SOFT.map((p) => p.id),
  bite: [...BITE.map((b) => b.id), ...BITE_MM.map((b) => b.id)],
  joint: [...JOINT_ASKS.map((q) => q.id), 'mm', ...JOINT_SIGNS.map((q) => q.id)],
  wear: SEXTANTS.map((s) => s.id),
};
export function progress(e: Exam, part: PartId) {
  const rows = ROWS[part];
  // A finding is finished when it is said whether, and when, it is looked at again.
  const done = rows.filter((r) => {
    const l = e.looks[r];
    return l ? l.s === 'well' || l.f.again !== '' : saidOf(e, r) !== '';
  }).length;
  return { done, of: rows.length };
}

/** How many of the sections are finished. */
export function finished(e: Exam, milk: boolean) {
  const parts = PARTS.filter((p) => !(milk && p.id === 'wear'));
  const done = parts.filter((p) => progress(e, p.id).done === progress(e, p.id).of).length;
  return { done, of: parts.length };
}

const notLooked = (names: readonly string[]) =>
  names.length > 0 ? ` لم يُفحص: ${names.join('، ')}.` : '';
function placeLines(e: Exam, title: string, list: readonly Place[]): readonly string[] {
  const named = (keep: (l: Look | undefined) => boolean) =>
    list.filter((p) => keep(e.looks[p.id])).map((p) => p.name);
  const well = named((l) => l?.s === 'well');
  const not = named((l) => l === undefined);
  const found = list.flatMap((p) => {
    const l = e.looks[p.id];
    if (l?.s !== 'found') return [];
    const again = waitsFor(l.f);
    const when = again ? `. يُراجع في ${again}` : l.f.again === '' ? '. لم يُحدَّد موعد المراجعة' : '';
    return [`${foundWords(p.id, l.f)}${when}.`];
  });
  return [
    ...found,
    ...(well.length > 0 ? [`${title}، سليم: ${well.join('، ')}.`] : []),
    ...(not.length > 0 ? [`${title}، لم يُفحص: ${not.join('، ')}.`] : []),
  ];
}
function biteLine(e: Exam): string {
  const rows = [...BITE, ...BITE_MM];
  const said = rows
    .filter((b) => saidOf(e, b.id))
    .map((b) => {
      const v = saidOf(e, b.id);
      return `${b.name}: ${BITE_MM.some((m) => m.id === b.id) ? mmWords(v) : v}`;
    });
  const not = rows.filter((b) => !saidOf(e, b.id)).map((b) => b.name);
  return `الإطباق. ${said.join('، ')}.${notLooked(not)}`;
}
function jointLine(e: Exam, adult: boolean): string {
  const j = joint(e, adult);
  const asked = JOINT_ASKS.filter((q) => saidOf(e, q.id));
  const asks = JOINT_ASKS.every((q) => saidOf(e, q.id) === 'لا')
    ? ' الأسئلة الثلاثة: لا.'
    : asked.length > 0
      ? ` ${asked.map((q) => `${q.short}: ${saidOf(e, q.id)}`).join('، ')}.`
      : '';
  const mm = saidOf(e, 'mm');
  const looked = [
    ...(mm ? [`أقصى فتح للفم: ${mmWords(mm)}`] : []),
    ...JOINT_SIGNS.filter((q) => saidOf(e, q.id)).map((q) => `${q.name}: ${saidOf(e, q.id)}`),
  ];
  const not = [
    ...JOINT_ASKS.filter((q) => !saidOf(e, q.id)).map((q) => q.short),
    ...(mm ? [] : ['أقصى فتح للفم']),
    ...JOINT_SIGNS.filter((q) => !saidOf(e, q.id)).map((q) => q.name),
  ];
  const word = { needs: 'يحتاج تقييمًا', none: 'لا علامات في الأسئلة', left: 'لم تكتمل الأسئلة' };
  return `مفصل الفك: ${word[j.word]}.${asks}${looked.length > 0 ? ` ${looked.join('، ')}.` : ''}${notLooked(not)}`;
}
function wearLine(e: Exam): string {
  const w = wear(e);
  const name = (s: (typeof SEXTANTS)[number]) => s.name.replace('، ', ' ');
  const said = SEXTANTS.filter((s) => saidOf(e, s.id))
    .map((s) => `${name(s)} ${saidOf(e, s.id) === NONE ? 'بلا أسنان' : saidOf(e, s.id)}`)
    .join('، ');
  if (w.sum === undefined)
    return `تآكل الأسنان: لم يكتمل، فلا مجموع. ${said}.${notLooked(SEXTANTS.filter((s) => !saidOf(e, s.id)).map(name))}`;
  return w.level
    ? `تآكل الأسنان: المجموع ${String(w.sum)}، ${w.level}. ${said}.`
    : 'تآكل الأسنان: لا أسنان تُقيَّم.';
}
/** The examination as lines of the note; what nobody looked at is named, never skipped. */
export function noteLines(e: Exam, milk = false): readonly string[] {
  const begun = (id: PartId) =>
    ROWS[id].some((r) => e.looks[r] !== undefined || saidOf(e, r) !== '');
  const parts = PARTS.filter((p) => !(milk && p.id === 'wear'));
  if (!parts.some((p) => begun(p.id))) return [];
  const none = parts.filter((p) => !begun(p.id)).map((p) => p.name);
  return [
    ...(begun('face') ? placeLines(e, 'الوجه والعنق', FACE) : []),
    ...(begun('soft') ? placeLines(e, 'الأنسجة الرخوة', SOFT) : []),
    ...(begun('bite') ? [biteLine(e)] : []),
    ...(begun('joint') ? [jointLine(e, !milk)] : []),
    ...(!milk && begun('wear') ? [wearLine(e)] : []),
    ...(none.length > 0 ? [`أقسام لم تُفحص: ${none.join('، ')}.`] : []),
  ];
}

/** The examination of two weeks ago, and what it left to be looked at again. */
export const LAST_DAY = '22/12/2026';
export const LAST: Exam = {
  looks: {
    ...Object.fromEntries(PLACES.map((p) => [p.id, { s: 'well' as const }])),
    tongue: {
      s: 'found',
      f: { text: 'تقرّح مؤلم', side: 'الجانب الأيسر', mm: '4', photo: true, again: TODAY },
    },
  },
  said: { right: 'الصنف الأول', left: 'الصنف الأول', overbite: '3', overjet: '2', open: 'لا' },
};
export interface OpenFinding {
  place: string;
  f: Found;
  day: string;
  days: number;
}
export const OPEN: OpenFinding = {
  place: 'tongue',
  f: { text: 'تقرّح مؤلم', side: 'الجانب الأيسر', mm: '4', photo: true, again: TODAY },
  day: LAST_DAY,
  days: 14,
};
/** Written without the network on a visit that was signed elsewhere before it arrived. */
export const REFUSED_DAY = '02/01/2027';
export const REFUSED: Exam = {
  looks: { floor: { s: 'well' }, lips: { s: 'well' }, tongue: { s: 'well' } },
  said: { pain: 'لا', move: 'لا', lock: 'لا', mm: '44' },
};
/** Whether a finding that waited has its answer: gone, or still there and when it is seen again. */
export const settledIn = (e: Exam, id: string) => {
  const l = e.looks[id];
  return l !== undefined && (l.s === 'well' || l.f.again !== '');
};
