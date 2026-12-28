// What is said to the patient of what was recorded: plain Arabic, no letters of surfaces, nothing
// that is not in the record. The wording is a proposal: a dentist reads it before a patient does.
import { SURFACES } from '../art/tooth.ts';
import { allTeeth, record } from '../dental/model.ts';
import { plainName, plainPlace, type Story, toothStory } from '../mouth/stories.ts';
import type { AnyItem, REASONS } from './catalogue.ts';
import type { Patient } from './head.tsx';
import { type Line, linesOf, type Mouth } from './mouth.ts';

/** Whom it is said to: the patient, or the parent of a child whose sex is recorded. */
export type Listener = 'self' | 'son' | 'daughter';
export const listenerOf = (p: Patient): Listener =>
  p === 'child' ? 'daughter' : p === 'toddler' ? 'son' : 'self';
const WHOSE: Readonly<Record<Listener, string>> = { self: '', son: ' ابنك', daughter: ' ابنتك' };
/** «ضرس تحت، يمينك» or «ضرس لبني تحت، يمين ابنتك». */
export const placeName = (n: number, to: Listener) =>
  to === 'self' ? plainName(n) : plainName(n).replace(/ك$/, WHOSE[to]);

const FOUND: Partial<Record<AnyItem, string>> = {
  fracture: 'في السن كسر.',
  remnant: 'بقي من السن جذره فقط.',
  apical: 'حول طرف الجذر التهاب في العظم.',
  mobility: 'السن يتحرك أكثر من الطبيعي.',
  impacted: 'السن لم يخرج إلى مكانه.',
  partly: 'السن لم يكتمل خروجه بعد.',
  watch: 'نراقب هذا السن في الزيارات القادمة.',
};
const DO: Partial<Record<AnyItem, string>> = {
  pulpotomy: 'نزيل الجزء المصاب من عصب السن.',
  steel: 'نغطي السن بتاج معدني يحميه.',
  veneer: 'نضع قشرة رقيقة على وجه السن.',
  post: 'نثبّت داخل الجذر وتدًا يحمل السن.',
  sealant: 'ندهن مادة تسدّ شقوق السن وتحميه من النخر.',
  varnish: 'ندهن الفلورايد ليقوى السن.',
  keeper: 'نضع قطعة صغيرة تحفظ المكان للسن القادم.',
};
/** The dentist's reason, as the patient understands it; one written by hand stays as it is. */
const WHY: Readonly<Record<(typeof REASONS)[number], string>> = {
  'نخر لا يمكن ترميمه': 'لأن النخر كبير ولم يبقَ ما يكفي من السن لترميمه.',
  'كسر لا يمكن ترميمه': 'لأن كسره لا يمكن إصلاحه.',
  'السن متحرك بسبب اللثة': 'لأنه تخلخل بسبب مرض اللثة.',
  انطمار: 'لأنه عالق في العظم ولا يستطيع الخروج.',
  'بطلب من طبيب التقويم': 'لأن طبيب التقويم طلب ذلك.',
  'سن لبني حان سقوطه': 'لأنه سن لبني حان وقت سقوطه.',
};
const whyOut = (reason: string) =>
  `نقلع هذا السن ${(WHY as Readonly<Record<string, string>>)[reason] ?? `، والسبب: ${reason}.`}`.replace(
    ' ،',
    '،',
  );
const ASK = 'لم يُحدَّد علاجه بعد، ويُناقش مع الطبيب.';
const TITLE: Partial<Record<AnyItem, string>> = {
  fracture: 'سن مكسور',
  remnant: 'بقايا جذر',
  apical: 'التهاب حول الجذر',
  mobility: 'سن متحرك',
  impacted: 'سن لم يخرج',
  partly: 'سن لم يكتمل خروجه',
  watch: 'سن نراقبه',
};
/** What matters most is told first. */
const WEIGHT: Partial<Record<AnyItem, number>> = {
  extracted: 60,
  apical: 50,
  fracture: 45,
  remnant: 45,
  rootCanal: 40,
  pulpotomy: 40,
  mobility: 35,
  caries: 30,
  impacted: 20,
  partly: 10,
  watch: 5,
};
/** Not more teeth than a patient can take in at once. */
export const MOST = 6;

const blank = (n: number): Story => ({
  id: `t${String(n)}`,
  n,
  tone: 'caries',
  title: '',
  name: plainName(n),
  now: '',
  after: undefined,
  view: n % 10 > 3 ? 'top' : 'cheek',
  inside: false,
  roots: false,
  gum: undefined,
  was: undefined,
  implant: false,
});
/** What is planned on a tooth, in the patient's words; `sent`: only what another dentist does. */
const plannedWords = (lines: readonly Line[], sent: boolean): string[] => [
  ...new Set(
    lines
      .filter((l) => l.layer === 'planned' && (!sent || l.fact?.referred))
      .map((l) => PLAN[l.item] ?? ''),
  ),
];
export function tellTooth(m: Mouth, n: number, to: Listener): Story | undefined {
  const lines = linesOf(m, n);
  const base = toothStory(m.chart, n);
  const seen = lines.filter((l) => l.layer === 'existing' && FOUND[l.item]);
  const extra = lines.filter((l) => l.layer === 'planned' && DO[l.item]);
  const out = lines.find((l) => l.layer === 'planned' && l.item === 'extracted');
  if (!base && seen.length + extra.length === 0) return undefined;
  const from = base ?? blank(n);
  const rot = from.title.startsWith('نخر');
  // «هذا هو السن الآن» says nothing once something was found on it.
  const plain = !rot && (seen.length > 0 || out) ? '' : from.now;
  const steps = [
    (from.after ?? '').replace(
      'نقلع هذا السن.',
      out?.fact?.reason ? whyOut(out.fact.reason) : 'نقلع هذا السن.',
    ),
    ...extra.map((l) => DO[l.item] ?? ''),
  ].filter((w) => w !== '');
  const others = plannedWords(lines, true);
  const all = plannedWords(lines, false);
  // What another dentist will do is not promised as ours.
  const last =
    others.length === 0
      ? steps
      : others.length === all.length
        ? [`يُحال إلى طبيب آخر من أجل: ${others.join('، ')}.`]
        : [...steps, `ومنه عند طبيب آخر: ${others.join('، ')}.`];
  const only = seen.every((l) => l.item === 'watch' || l.item === 'partly') && !rot;
  const [first] = seen;
  return {
    ...from,
    title: base ? from.title : first ? (TITLE[first.item] ?? '') : 'علاج مخطط له',
    // A tooth that goes is shown beside its place after, with the reason said at once.
    tone: !out && (rot || seen.length > 0) ? 'caries' : 'planned',
    name: placeName(n, to),
    now: [plain, ...seen.map((l) => FOUND[l.item] ?? '')].filter((w) => w !== '').join(' '),
    after: last.length > 0 ? last.join(' ') : undefined,
    ...(last.length === 0 && !only
      ? { now: `${[plain, ...seen.map((l) => FOUND[l.item] ?? '')].join(' ').trim()} ${ASK}` }
      : {}),
    // Caries is looked at where it is; the roots are one press further.
    roots: from.roots || (!rot && seen.some((l) => l.item === 'apical' || l.item === 'impacted')),
    buried: seen.some((l) => l.item === 'impacted'),
  };
}
/** Everything there is to tell, what matters most first. */
export function tellAll(m: Mouth, to: Listener): Story[] {
  const weight = (n: number) =>
    Math.max(
      0,
      ...linesOf(m, n).map((l) =>
        l.item === 'extracted' && l.layer === 'existing' ? 0 : (WEIGHT[l.item] ?? 1),
      ),
    );
  return allTeeth(m.chart)
    .flatMap((n) => tellTooth(m, n, to) ?? [])
    .toSorted((a, b) => weight(b.n) - weight(a.n));
}

const HAS: Partial<Record<AnyItem, string>> = {
  filling: 'فيه حشوة',
  rootCanal: 'عولجت جذوره',
  crown: 'مغطى بتاج',
  implant: 'زرعة مكان السن',
  extracted: 'سن مقلوع',
  missing: 'سن غير موجود',
  bridge: 'جزء من جسر',
  steel: 'مغطى بتاج معدني',
  veneer: 'على وجهه قشرة',
  post: 'فيه وتد يحمله',
  pulpotomy: 'عولج عصبه',
  sealant: 'عليه مادة تحميه من النخر',
  varnish: 'دُهن بالفلورايد',
  keeper: 'فيه حافظ للمكان',
};
const PLAN: Partial<Record<AnyItem, string>> = {
  filling: 'حشوة',
  rootCanal: 'تنظيف الجذور وحشوها',
  crown: 'تاج',
  implant: 'زرعة',
  extracted: 'قلع',
  bridge: 'جسر',
  steel: 'تاج معدني',
  veneer: 'قشرة',
  post: 'وتد داخل الجذر',
  pulpotomy: 'علاج عصب السن اللبني',
  sealant: 'مادة تحمي من النخر',
  varnish: 'فلورايد',
  keeper: 'حافظ للمكان',
};
export type Kind = 'found' | 'watch' | 'has' | 'gone' | 'plan' | 'out';
export const KIND: Readonly<Record<Kind, string>> = {
  found: 'يحتاج علاجًا',
  watch: 'نراقبه',
  has: 'عولج',
  gone: 'سن غير موجود',
  plan: 'علاج مخطط له',
  out: 'قلع مخطط له',
};
const seenOnly = (items: ReadonlySet<string>) =>
  !['fracture', 'remnant', 'apical', 'mobility', 'impacted'].some((i) =>
    items.has(`existing-${i}`),
  );
export interface PatientTooth {
  n: number;
  place: string;
  /** Which mark of the legend each part has. */
  kind: { found: Kind; has: Kind; plan: Kind };
  dot: 'found' | 'watch' | undefined;
  /** What needs care, what was treated, and what is planned. */
  found: readonly string[];
  has: readonly string[];
  plan: readonly string[];
  /** The whole of it in sentences, for the tooth that was pressed. */
  words: string;
}
const sentence = (w: string) => `${w}.`;
/** The mouth as the patient's app shows it. Never a note, a diagnosis or who else wrote. */
export function patientTeeth(m: Mouth, to: Listener): PatientTooth[] {
  return allTeeth(m.chart).flatMap((n): PatientTooth[] => {
    const lines = linesOf(m, n);
    if (lines.length === 0) return [];
    const rot = SURFACES.filter((s) => record(m.chart, n).existing.surfaces[s]?.includes('caries'));
    const words = (layer: Line['layer'], all: Partial<Record<AnyItem, string>>) =>
      [...new Set(lines.filter((l) => l.layer === layer).map((l) => all[l.item] ?? ''))].filter(
        (w) => w !== '',
      );
    const found = [
      ...(rot.length > 0
        ? [`نخر (تسوّس) ${[...new Set(rot.map((s) => plainPlace(n, s)))].join(' و')}`]
        : []),
      ...words('existing', FOUND).map((w) => w.replace(/\.$/, '')),
    ];
    const all = words('existing', HAS);
    // A gap that a bridge fills is one thing to the patient, not two.
    const filled = all.includes('جزء من جسر') && all.some((w) => w.startsWith('سن '));
    const has = filled ? ['سن غير موجود، يملأ مكانه جسر'] : all;
    const others = new Set(plannedWords(lines, true));
    const plan = words('planned', PLAN).map((w) => (others.has(w) ? `${w} (عند طبيب آخر)` : w));
    const items = new Set(lines.map((l) => `${l.layer}-${l.item}`));
    const watched = found.length > 0 && rot.length === 0 && seenOnly(items);
    const told = tellTooth(m, n, to);
    return [
      {
        n,
        place: placeName(n, to),
        kind: {
          found: watched ? 'watch' : 'found',
          has: items.has('existing-extracted') || items.has('existing-missing') ? 'gone' : 'has',
          plan: items.has('planned-extracted') ? 'out' : 'plan',
        },
        // What has no shape of its own on the drawing gets a dot.
        dot: found.length === 0 || rot.length > 0 ? undefined : watched ? 'watch' : 'found',
        found,
        has,
        plan,
        words: [
          ...has.map(sentence),
          ...(told && (found.length > 0 || plan.length > 0)
            ? [found.length > 0 ? told.now : '', told.after ?? '']
            : []),
        ]
          .filter((w) => w !== '')
          .join(' '),
      },
    ];
  });
}

const WIDE = {
  scaling: 'تنظيف الأسنان من القلح وتلميعها',
  full: 'طقم أسنان كامل متحرك',
  partial: 'جهاز أسنان متحرك',
} as const;
export interface PatientWide {
  text: string;
  kind: 'has' | 'plan';
}
/** What is for the whole mouth or an arch, and on no tooth. */
export const patientWide = (m: Mouth): PatientWide[] =>
  m.wide.map((w) => ({
    text: `${w.layer === 'planned' ? 'مخطط له: ' : ''}${WIDE[w.item]}${w.area === 'الفم كله' ? '' : `، ${w.area.replace(/ (الأيمن|الأيسر)$/, '')}`}`,
    kind: w.layer === 'planned' ? 'plan' : 'has',
  }));
