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
  /** The day it is looked at again. */
  again: string;
}
export type Look = { s: 'well' } | { s: 'found'; f: Found };
export const NEW: Found = { text: '', side: '', mm: '', photo: false, again: '' };
export const foundWords = (id: string, f: Found) =>
  [
    `${placeName(id)}${f.side ? `، ${f.side}` : ''}: ${f.text || 'مشاهدة لم تُكتب'}`,
    f.mm ? `${f.mm} مم` : '',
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
  { id: 'pain', name: 'ألم في الصدغ أو الفك، مرة في الأسبوع أو أكثر' },
  { id: 'move', name: 'ألم عند فتح الفم أو المضغ، مرة في الأسبوع أو أكثر' },
  { id: 'lock', name: 'يعلق الفك أو لا ينفتح، مرة في الأسبوع أو أكثر' },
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
  const done = rows.filter((r) => e.looks[r] !== undefined || saidOf(e, r) !== '').length;
  return { done, of: rows.length };
}

/** The examination as lines of the note; what nobody looked at is named, never skipped. */
export function noteLines(e: Exam, milk = false): readonly string[] {
  const lines: string[] = [];
  for (const [title, list] of [
    ['الوجه والعنق', FACE],
    ['الأنسجة الرخوة', SOFT],
  ] as const) {
    const well = list.filter((p) => e.looks[p.id]?.s === 'well').map((p) => p.name);
    const not = list.filter((p) => !e.looks[p.id]).map((p) => p.name);
    if (not.length === list.length) continue;
    for (const p of list) {
      const l = e.looks[p.id];
      if (l?.s === 'found')
        lines.push(`${foundWords(p.id, l.f)}${l.f.again ? `. يُراجع ${l.f.again}` : ''}.`);
    }
    if (well.length > 0) lines.push(`${title}، سليم: ${well.join('، ')}.`);
    if (not.length > 0) lines.push(`${title}، لم يُفحص: ${not.join('، ')}.`);
  }
  const bite = [
    ...BITE.filter((b) => saidOf(e, b.id)).map((b) => `${b.name}: ${saidOf(e, b.id)}`),
    ...BITE_MM.filter((b) => saidOf(e, b.id)).map((b) => `${b.name}: ${saidOf(e, b.id)} مم`),
  ];
  if (bite.length > 0) lines.push(`الإطباق. ${bite.join('، ')}.`);
  if (progress(e, 'joint').done > 0) {
    const j = joint(e);
    const signs = JOINT_SIGNS.filter((s) => !['', 'لا'].includes(saidOf(e, s.id))).map((s) =>
      saidOf(e, s.id),
    );
    const mm = saidOf(e, 'mm');
    lines.push(
      `مفصل الفك: ${j.word === 'needs' ? 'يحتاج تقييمًا' : j.word === 'none' ? 'لا علامات' : 'لم يكتمل السؤال'}${mm ? `، الفتح ${mm} مم` : ''}${signs.length > 0 ? `، ${signs.join('، ')}` : ''}.`,
    );
  }
  const w = wear(e);
  if (!milk && w.sum !== undefined && w.level)
    lines.push(`تآكل الأسنان: المجموع ${String(w.sum)}، ${w.level}.`);
  return lines;
}

/** The examination of six months ago, and what it left to be looked at again. */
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
