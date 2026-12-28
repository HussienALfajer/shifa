// What there is to explain to this patient, each with its place and in plain words. The wording is
// a proposal: a dentist reads it before a patient does.
import { isPrimary, isRight, isUpper, SURFACES, type Surface } from '../art/tooth.ts';
import { allTeeth, bridgesAt, type Chart, has, isGone, record } from '../dental/model.ts';
import {
  DEEP,
  type Exam,
  keyOf,
  REAL_CHANGE,
  SITES,
  type Side,
  type SiteKey,
  VERY_DEEP,
} from '../perio/model.ts';

export interface Pocket extends SiteKey {
  depth: number;
}
export interface Story {
  id: string;
  n: number;
  tone: 'caries' | 'planned' | 'gum';
  title: string;
  /** The tooth as a patient says it. */
  name: string;
  now: string;
  /** What is done about it, when something is planned. */
  after: string | undefined;
  view: 'top' | 'cheek' | 'tongue';
  /** The treatment goes on inside the tooth; its roots are part of the story. */
  inside: boolean;
  roots: boolean;
  gum: Pocket | undefined;
  /** The depth of the same place in the last exam. */
  was: number | undefined;
  /** An implant stands here, or is planned: the bone is what there is to see. */
  implant: boolean;
  /** It never came through: the drawing leaves it under the gum. */
  buried?: boolean;
}

const FAMILY = [
  '',
  'سن أمامي',
  'سن أمامي',
  'ناب',
  'ضرس صغير',
  'ضرس صغير',
  'ضرس',
  'ضرس',
  'ضرس العقل',
];
const isFront = (n: number) => n % 10 <= 3;
export function plainName(n: number): string {
  const family = isPrimary(n) ? (isFront(n) ? 'سن لبني' : 'ضرس لبني') : (FAMILY[n % 10] ?? '');
  return `${family} ${isUpper(n) ? 'فوق' : 'تحت'}، ${isRight(n) ? 'يمينك' : 'يسارك'}`;
}
export function plainPlace(n: number, s: Surface): string {
  switch (s) {
    case 'O':
      return isFront(n) ? 'على حافة السن' : 'على وجه المضغ';
    case 'B':
      return isFront(n) ? 'من الأمام' : 'من جهة الخد';
    case 'L':
      return isUpper(n) ? 'من جهة سقف الحلق' : 'من جهة اللسان';
    case 'M':
    case 'D':
      return 'بينه وبين السن المجاور';
  }
}

export function toothStory(chart: Chart, n: number): Story | undefined {
  const t = record(chart, n);
  const rot = SURFACES.filter((s) => t.existing.surfaces[s]?.includes('caries'));
  const fills = Object.keys(t.planned.surfaces).length > 0;
  const plan = (item: Parameters<typeof has>[1]) => has(t.planned, item);
  const unit = bridgesAt(chart, n).find((u) => u.bridge.layer === 'planned');
  const hangs = unit?.role === 'pontic';
  const holds = unit?.role === 'abutment';
  /** Two teeth beside the gap, or whatever else the bridge stands on. */
  const onTeeth =
    unit?.bridge.units.filter((u) => u.role === 'abutment').length === 2 &&
    unit.bridge.units.every((u) => {
      const x = record(chart, u.n);
      return u.role === 'pontic' || !(has(x.planned, 'implant') || has(x.existing, 'implant'));
    });
  if (rot.length === 0 && t.planned.whole.length === 0 && !fills && !hangs) return undefined;
  const gone = isGone(t);
  const stood = has(t.existing, 'implant');
  const steps = [
    plan('extracted') ? 'نقلع هذا السن.' : '',
    plan('rootCanal')
      ? has(t.existing, 'rootCanal')
        ? 'نعيد تنظيف داخل السن وحشو جذوره.'
        : 'ننظّف داخل السن ونحشو جذوره.'
      : '',
    fills ? (rot.length > 0 ? 'نزيل النخر ونضع حشوة.' : 'نضع حشوة جديدة.') : '',
    plan('implant') ? 'نضع زرعة مكان السن المفقود.' : '',
    holds
      ? plan('implant')
        ? 'ثم نثبّت عليها جسرًا يملأ الفراغ المجاور.'
        : 'نغطيه بتاج يحمل الجسر الذي يملأ الفراغ المجاور.'
      : plan('crown')
        ? plan('implant')
          ? 'ثم نركّب عليها تاجًا.'
          : stood
            ? 'نركّب تاجًا على الزرعة.'
            : 'نغطي السن بتاج يحميه.'
        : plan('implant')
          ? 'ويُركَّب عليها سن فيما بعد.'
          : '',
    hangs
      ? onTeeth
        ? 'نركّب جسرًا يستند إلى السنين المجاورين ويملأ الفراغ.'
        : 'نركّب جسرًا يثبت على ما بجانبه ويملأ الفراغ.'
      : '',
  ].filter((s) => s !== '');
  /** Where there is something to see: the caries, or else the planned filling. */
  const worked = rot.length > 0 ? rot : SURFACES.filter((s) => t.planned.surfaces[s]);
  const places = [...new Set(rot.map((s) => plainPlace(n, s)))].join(' و');
  return {
    id: `t${String(n)}`,
    n,
    tone: rot.length > 0 ? 'caries' : 'planned',
    title:
      rot.length > 0
        ? 'نخر (تسوّس)'
        : gone
          ? 'سن مفقود'
          : plan('extracted')
            ? 'سن يحتاج قلعًا'
            : 'علاج مخطط له',
    name: plainName(n),
    now:
      rot.length > 0
        ? `هنا نخر في السن، ${places}.`
        : gone
          ? 'هنا مكان سن مفقود.'
          : stood
            ? 'هنا زرعة مكان السن.'
            : plan('rootCanal') && has(t.existing, 'rootCanal')
              ? 'عولجت جذور هذا السن وحُشيت من قبل.'
              : 'هذا هو السن الآن.',
    after: steps.join(' ') || undefined,
    view: !isFront(n) && worked.some((s) => s !== 'B') ? 'top' : 'cheek',
    inside: plan('rootCanal'),
    roots: plan('implant') || plan('extracted'),
    gum: undefined,
    was: undefined,
    implant: plan('implant') || stood,
  };
}

const SIDES: readonly Side[] = ['buccal', 'lingual'];
/** Not more pockets than a patient can take in. */
export const MOST_POCKETS = 6;
/** The deepest place of each tooth with a pocket. A very deep pocket is never left out for another;
 * after those, a tooth that got worse goes before a deeper one that did not. */
function gumStories(chart: Chart, exam: Exam, before: Exam, skipped: readonly number[]): Story[] {
  const rise = (p: Pocket) => p.depth - (before[keyOf(p)]?.depth ?? p.depth);
  const deeper = (a: Pocket, b: Pocket) => b.depth - a.depth || rise(b) - rise(a);
  const deepest = allTeeth(chart).flatMap((n) => {
    const [worst] = SIDES.flatMap((side) =>
      SITES.map((site): Pocket => {
        const at = { n, side, site };
        return { ...at, depth: exam[keyOf(at)]?.depth ?? 0 };
      }),
    ).toSorted(deeper);
    const told = worst && worst.depth >= DEEP && !isGone(record(chart, n)) && !skipped.includes(n);
    return told ? [worst] : [];
  });
  const rank = (p: Pocket) => (p.depth >= VERY_DEEP ? 2 : rise(p) >= REAL_CHANGE ? 1 : 0);
  const onImplant = (p: Pocket) => has(record(chart, p.n).existing, 'implant');
  const told = deepest
    .toSorted((a, b) => rank(b) - rank(a) || deeper(a, b))
    .slice(0, MOST_POCKETS)
    .toSorted(deeper);
  const first = told.find((p) => !onImplant(p));
  return told.map((gum) => {
    const implant = onImplant(gum);
    return {
      id: `g${String(gum.n)}`,
      n: gum.n,
      tone: 'gum',
      title: implant ? 'جيب حول زرعة' : 'جيب في اللثة',
      name: implant ? `زرعة مكان ${plainName(gum.n)}` : plainName(gum.n),
      now: [
        implant
          ? // What is healthy around an implant is for the dentist to say, not one number.
            `بين اللثة والزرعة جيب عمقه ${String(gum.depth)} مم. يحتاج متابعة، والطبيب يحدّد ما يلزم.`
          : gum === first
            ? `بين اللثة والسن جيب عمقه ${String(gum.depth)} مم. العمق السليم من 1 إلى 3 مم. في الجيب العميق تتجمع الجراثيم، ولا تصل إليه الفرشاة.`
            : `هنا أيضًا جيب، عمقه ${String(gum.depth)} مم.`,
        exam[keyOf(gum)]?.bleeding ? 'ونزفت اللثة هنا عند القياس.' : '',
      ]
        .join(' ')
        .trim(),
      after: undefined,
      view: gum.side === 'lingual' ? 'tongue' : 'cheek',
      inside: false,
      roots: false,
      gum,
      was: before[keyOf(gum)]?.depth,
      implant,
    };
  });
}
export const stories = (
  chart: Chart,
  exam: Exam,
  before: Exam = {},
  skipped: readonly number[] = [],
): Story[] => [
  ...allTeeth(chart).flatMap((n) => toothStory(chart, n) ?? []),
  ...gumStories(chart, exam, before, skipped),
];

/** What the two pictures side by side say: the pocket in the last exam, and now. */
export function sinceThen(was: number, now: number, date: string, implant = false): string {
  const by = Math.abs(now - was);
  const change =
    by === 0
      ? 'لم يتغيّر'
      : by < REAL_CHANGE
        ? 'الفرق صغير'
        : `${now > was ? 'ازداد' : 'تحسّن'} ${String(by)} مم`;
  const line = implant ? '' : ' الخط الأبيض هو الحد السليم، 3 مم.';
  return `في فحص ${date} كان العمق ${String(was)} مم، وهو الآن ${String(now)} مم: ${change}.${line}`;
}
