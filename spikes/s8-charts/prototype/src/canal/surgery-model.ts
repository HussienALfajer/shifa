// What the drawings of B-03c know of an operation: each tooth, then what is said once for all of it.
export type Way = '' | 'بسيط' | 'جراحي';
export type Out = '' | 'خرج كاملًا' | 'بقيت قطعة من جذره' | 'لم يُقلع اليوم';
export interface OpenTooth {
  n: number;
  way: Way;
  /** Flap, bone, sectioned. */
  how: string;
  out: Out;
  /** «بقايا جذر» goes on the chart together with the extraction. */
  root: boolean;
}
export interface Surgery {
  teeth: readonly OpenTooth[];
  /** Another surgery: its name, its place, and its price where the list has one. */
  other?: { name: string; place: string; price?: string };
  numb: string;
  drug: string;
  carts: string;
  /** How many stitches, of which kind, and the day they are taken out. */
  sewn: string;
  thread: '' | 'تذوب وحدها' | 'تُزال';
  off: string;
  bleed: string;
  stopped: string;
  hurt: string;
  words: string;
  done: boolean;
  /** The teeth that «تم اليوم» took out: the note no longer changes them, nor the bill. */
  taken: readonly number[];
}
export const tooth = (n: number, over: Partial<OpenTooth> = {}): OpenTooth => ({
  n,
  way: '',
  how: '',
  out: '',
  root: false,
  ...over,
});
export const surgery = (over: Partial<Surgery> = {}): Surgery => ({
  teeth: [tooth(38)],
  numb: '',
  drug: '',
  carts: '',
  sewn: '',
  thread: '',
  off: '',
  bleed: '',
  stopped: '',
  hurt: '',
  words: '',
  done: false,
  taken: [],
  ...over,
});
export const HOW = ['شُقّت اللثة', 'أُزيل عظم', 'قُسم السن'];
export const OUTS: readonly Out[] = ['خرج كاملًا', 'بقيت قطعة من جذره', 'لم يُقلع اليوم'];
export const NUMB = ['موضعي بالارتشاح', 'إحصار سفلي', 'تخدير عام'];
export const DRUGS = [
  'ليدوكائين مع أدرينالين',
  'أرتيكائين مع أدرينالين',
  'ميبيفاكائين دون أدرينالين',
];
export const BLEED = ['ضغط بالشاش', 'إسفنجة مرقئة', 'خياطة', 'حمض الترانيكساميك'];
export const HURT = [
  'انفتح الجيب الفكي',
  'خدر في الشفة أو اللسان',
  'نزف لا يتوقف',
  'تأذى سن مجاور',
  'غير ذلك',
];

/** The teeth that «تم اليوم» takes out, and the one that could not be. */
const goes = (s: Surgery, t: OpenTooth) =>
  s.done ? s.taken.includes(t.n) : t.out !== 'لم يُقلع اليوم';
export const going = (s: Surgery) => s.teeth.filter((t) => goes(s, t));
export const staying = (s: Surgery) => s.teeth.filter((t) => !goes(s, t));
/** «تم اليوم», and what it takes back again in the draft. */
export const doneToday = (s: Surgery): Surgery => ({
  ...s,
  done: true,
  taken: going({ ...s, done: false }).map((t) => t.n),
});
export const undone = (s: Surgery): Surgery => ({ ...s, done: false, taken: [] });
/** Stitches that somebody must take out; none without a number. */
export const mustOff = (s: Surgery) => Number(s.sewn) > 0 && s.thread === 'تُزال';
/** A piece stayed, and the chart does not say so. */
export const unsaidRoot = (s: Surgery) =>
  going(s).filter((t) => t.out === 'بقيت قطعة من جذره' && !t.root);
/** The one thing the note must say. */
export const noKind = (s: Surgery) => going(s).filter((t) => t.way === '');
export const numbers = (all: readonly OpenTooth[]) => all.map((t) => String(t.n)).join(' و');
export const teethWords = (all: readonly OpenTooth[]) =>
  `${all.length > 1 ? 'الأسنان' : 'السن'} ${numbers(all)}`;
export const title = (s: Surgery) =>
  s.other ? `${s.other.name}، ${s.other.place}` : `قلع ${teethWords(s.teeth)}`;

/** The plan holds a surgical extraction and the note says a simple one, or the other way round. */
export const differs = (s: Surgery, charged: Way) =>
  s.teeth.filter((t) => t.way !== '' && charged !== '' && t.way !== charged);
const say = (name: string, v: string) => (v ? [`${name}: ${v}`] : []);
/** The note's lines: empty is «لم يُذكر» on the page, and nothing in the note. */
export function surgeryLines(s: Surgery): readonly string[] {
  const teeth = s.teeth.flatMap((t) => {
    const words = [t.way ? `قلع ${t.way}` : '', t.how, t.out].filter(Boolean);
    return words.length > 0 ? [`السن ${String(t.n)}: ${words.join('، ')}.`] : [];
  });
  const numb = [
    ...say('التخدير', [s.numb, s.drug].filter(Boolean).join('، ')),
    ...say('عدد الأمبولات', s.carts),
  ];
  const sewn = s.sewn
    ? [
        Number(s.sewn) === 0
          ? 'القطب: لا قطب'
          : `القطب: ${s.sewn}${s.thread ? `، ${s.thread}` : ''}${mustOff(s) && s.off ? ` في ${s.off}` : ''}`,
      ]
    : [];
  const rest = [
    ...say('لإيقاف النزف', s.bleed),
    ...say('توقف النزف قبل المغادرة', s.stopped),
    ...say('مضاعفات', s.hurt),
    ...say('تفصيل', s.words),
  ];
  const line = (all: readonly string[]) => (all.length > 0 ? [`${all.join('، ')}.`] : []);
  const written = [...teeth, ...line(numb), ...line(sewn), ...line(rest)];
  return written.length > 0 && s.other ? [`${title(s)}.`, ...written] : written;
}
export const FULL: Surgery = surgery({
  teeth: [tooth(38, { way: 'جراحي', how: 'شُقّت اللثة، أُزيل عظم', out: 'خرج كاملًا' })],
  numb: 'إحصار سفلي',
  drug: 'أرتيكائين مع أدرينالين',
  carts: '2',
  sewn: '3',
  thread: 'تُزال',
  off: '12/01/2027',
  bleed: 'ضغط بالشاش',
  stopped: 'نعم',
});

/** The signed note, field by field: an empty one is said to be empty. */
export function surgeryPairs(s: Surgery): readonly (readonly [string, string])[] {
  const v = (x: string) => x || 'لم يُذكر';
  return [
    ...s.teeth.map(
      (t) =>
        [
          `السن ${String(t.n)}`,
          [t.way ? `قلع ${t.way}` : 'النوع لم يُذكر', t.how, t.out || 'كيف انتهى: لم يُذكر']
            .filter(Boolean)
            .join('، '),
        ] as const,
    ),
    ['التخدير', v(s.numb)],
    ['المادة المخدرة', v(s.drug)],
    ['عدد الأمبولات', v(s.carts)],
    [
      'القطب',
      v(Number(s.sewn) > 0 ? [s.sewn, s.thread, s.off].filter(Boolean).join('، ') : s.sewn),
    ],
    ['لإيقاف النزف', v(s.bleed)],
    ['توقف النزف قبل المغادرة', v(s.stopped)],
    ['مضاعفات', v(s.hurt)],
    ['ملاحظات العملية', v(s.words)],
  ];
}
