// What is said to the patient of their mouth (spec B-01b criteria 7, 8, 13): only what was recorded,
// in the words of tell-words.ts. The explanation in the visit, the paper and the app's copy say the
// same. Never a note, a diagnosis, a record that ended, or who recorded.
import type { Role, ToothValues } from './events.ts';
import type { ExtractionReason, Item } from './items.ts';
import { isFront } from './marks.ts';
import { isGone, isPlanned, type Mouth, standing, type ToothHeld, unitsWith } from './mouth.ts';
import { type Area, isMilk, isUpper, SURFACES, type Surface, teethIn } from './teeth.ts';
import { DO, FOUND, HAS, PLAN, TITLE, WHY, WIDE } from './tell-words.ts';

/** Whom it is said to: the patient, or the parent of a child whose sex is recorded. */
export const LISTENERS = ['self', 'son', 'daughter'] as const;
export type Listener = (typeof LISTENERS)[number];

/** A tooth, or an extra one beside it. */
export interface ToothPlace {
  readonly tooth: number;
  readonly beside: boolean;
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
const SIDE: Readonly<Record<Listener, readonly [right: string, left: string]>> = {
  self: ['يمينك', 'يسارك'],
  son: ['يمين ابنك', 'يسار ابنك'],
  daughter: ['يمين ابنتك', 'يسار ابنتك'],
};
const isRight = (n: number) => [1, 4, 5, 8].includes(Math.floor(n / 10));
/** «ضرس تحت، يمينك», «ضرس لبني تحت، يمين ابنتك». */
export function placeName({ tooth: n, beside }: ToothPlace, to: Listener): string {
  const family = isMilk(n) ? (isFront(n) ? 'سن لبني' : 'ضرس لبني') : (FAMILY[n % 10] ?? '');
  const side = SIDE[to][isRight(n) ? 0 : 1];
  return `${beside ? 'سن زائد قرب ' : ''}${family} ${isUpper(n) ? 'فوق' : 'تحت'}، ${side}`;
}
/** Where on the tooth, without the letters of its surfaces. */
export function plainPlace(n: number, s: Surface): string {
  if (s === 'O') return isFront(n) ? 'على حافة السن' : 'على وجه المضغ';
  if (s === 'B') return isFront(n) ? 'من الأمام' : 'من جهة الخد';
  if (s === 'L') return isUpper(n) ? 'من جهة سقف الحلق' : 'من جهة اللسان';
  return s === 'V' ? 'قرب اللثة' : 'بينه وبين السن المجاور';
}

/** One tooth of the explanation: what there is to see and what is said beside it. */
export interface Told extends ToothPlace {
  readonly tone: 'caries' | 'planned';
  readonly title: string;
  readonly place: string;
  readonly now: string;
  /** What is done about it; null: nothing is planned. */
  readonly after: string | null;
  readonly view: 'top' | 'cheek';
  /** The treatment goes on inside the tooth. */
  readonly inside: boolean;
  /** The roots are part of the story. */
  readonly roots: boolean;
  /** An implant stands here, or is planned. */
  readonly implant: boolean;
  /** It never came through. */
  readonly buried: boolean;
}

const at = (records: readonly ToothHeld[], { tooth, beside }: ToothPlace) =>
  standing(records).filter((r) => r.tooth === tooth && r.beside === beside);
const distinct = <T>(all: readonly T[]): T[] => [...new Set(all)];
const said = (all: readonly string[]) => all.filter((w) => w !== '').join(' ');

/** What stands on a tooth, asked as the sentences need it. */
function stateOf(own: readonly ToothHeld[]) {
  const there = own.filter((r) => !isPlanned(r.values));
  const plan = own.filter((r) => isPlanned(r.values));
  const has = (all: readonly ToothHeld[], item: Item) => all.some((r) => r.values.item === item);
  const surfaces = (all: readonly ToothHeld[], item: Item) =>
    SURFACES.filter((s) =>
      all.some((r) => r.values.item === item && r.values.surfaces.includes(s)),
    );
  return {
    there,
    plan,
    is: (item: Item) => has(there, item),
    will: (item: Item) => has(plan, item),
    rot: surfaces(there, 'caries'),
    fills: surfaces(plan, 'filling'),
  };
}
type State = ReturnType<typeof stateOf>;

/** Written by hand, it stays as it is. */
const ownReason = (text: string | null) => (text ?? '').trim().replace(/[.،؛]+$/u, '');
function whyOut({ reason, reasonText }: Pick<ToothValues, 'reason' | 'reasonText'>): string {
  const known = reason === null ? undefined : WHY[reason as ExtractionReason];
  if (known !== undefined) return `نقلع هذا السن ${known}`;
  const own = ownReason(reasonText);
  return own === '' ? 'نقلع هذا السن.' : `نقلع هذا السن، والسبب: ${own}.`;
}

/** The same of an extraction another dentist does. */
function whyThere({ reason, reasonText }: Pick<ToothValues, 'reason' | 'reasonText'>): string {
  const known = reason === null ? undefined : WHY[reason as ExtractionReason];
  if (known !== undefined) return `والقلع ${known}`;
  const own = ownReason(reasonText);
  return own === '' ? '' : `وسبب القلع: ${own}.`;
}

/** What a planned bridge does here: null, it is no unit of one. */
function bridgeStep(mouth: Mouth, { plan, will }: State): string {
  const unit = plan.find((r) => r.values.item === 'bridge');
  if (!unit) return '';
  const role: Role | null = unit.values.role;
  if (role === 'abutment') {
    return will('implant')
      ? 'ثم نثبّت عليها جسرًا يملأ الفراغ المجاور.'
      : 'نغطيه بتاج يحمل الجسر الذي يملأ الفراغ المجاور.';
  }
  const holds = unitsWith(standing(mouth.records), unit).filter(
    (u) => u.values.role === 'abutment',
  );
  const onTeeth = holds.every((u) => {
    const own = u.tooth === null ? [] : at(mouth.records, { tooth: u.tooth, beside: false });
    return !own.some((r) => r.values.item === 'implant');
  });
  // Two teeth beside the gap, or whatever else the bridge stands on.
  return role === 'pontic' && holds.length === 2 && onTeeth
    ? 'نركّب جسرًا يستند إلى السنين المجاورين ويملأ الفراغ.'
    : 'نركّب جسرًا يثبت على ما بجانبه ويملأ الفراغ.';
}

const crownStep = ({ is, will }: State) => {
  if (!will('crown')) return '';
  if (will('implant')) return 'ثم نركّب عليها تاجًا.';
  return is('implant') ? 'نركّب تاجًا على الزرعة.' : 'نغطي السن بتاج يحميه.';
};

/** What is planned on it, in the order it is done. */
function stepsOf(mouth: Mouth, state: State): string {
  const { is, will, plan, rot, fills } = state;
  const out = plan.find((r) => r.values.item === 'extracted');
  const bridge = bridgeStep(mouth, state);
  const over = bridge === '' ? crownStep(state) : bridge;
  return said([
    out ? whyOut(out.values) : '',
    will('root_canal')
      ? is('root_canal')
        ? 'نعيد تنظيف داخل السن وحشو جذوره.'
        : 'ننظّف داخل السن ونحشو جذوره.'
      : '',
    fills.length > 0 ? (rot.length > 0 ? 'نزيل النخر ونضع حشوة.' : 'نضع حشوة جديدة.') : '',
    will('implant') ? 'نضع زرعة مكان السن المفقود.' : '',
    over,
    will('implant') && over === '' ? 'ويُركَّب عليها سن فيما بعد.' : '',
    ...distinct(plan.map((r) => DO[r.values.item] ?? '')),
  ]);
}

const ASK = 'لم يُحدَّد علاجه بعد، ويُناقش مع الطبيب.';
/** What is planned, in the patient's words; `sent`: only what another dentist does. */
const planned = (plan: readonly ToothHeld[], sent = false) =>
  distinct(plan.flatMap((r) => (sent && !r.values.referred ? [] : (PLAN[r.values.item] ?? []))));

/** What is done about it; what another dentist will do is not promised as ours. */
function afterOf(mouth: Mouth, state: State): string {
  const others = planned(state.plan, true);
  if (others.length === 0) return stepsOf(mouth, state);
  const out = state.plan.find((r) => r.values.item === 'extracted' && r.values.referred);
  return others.length === planned(state.plan).length
    ? said([`يُحال إلى طبيب آخر من أجل: ${others.join('، ')}.`, out ? whyThere(out.values) : ''])
    : `${stepsOf(mouth, state)} ومنه عند طبيب آخر: ${others.join('، ')}.`;
}

/** What there is to explain of a tooth; null: nothing was found on it and nothing is planned. */
export function tellTooth(mouth: Mouth, place: ToothPlace, to: Listener): Told | null {
  const own = at(mouth.records, place);
  const state = stateOf(own);
  const { there, plan, is, will, rot, fills } = state;
  const seen = there.filter((r) => FOUND[r.values.item] !== undefined);
  if (rot.length === 0 && seen.length === 0 && plan.length === 0) return null;
  const gone = isGone(own) && !is('implant');
  const [first] = seen;
  const found = distinct(seen.map((r) => FOUND[r.values.item] ?? ''));
  const now =
    rot.length > 0
      ? `هنا نخر في السن، ${placesOf(place.tooth, rot)}.`
      : found.length > 0 || will('extracted')
        ? ''
        : gone
          ? 'هنا مكان سن مفقود.'
          : is('implant')
            ? 'هنا زرعة مكان السن.'
            : will('root_canal') && is('root_canal')
              ? 'عولجت جذور هذا السن وحُشيت من قبل.'
              : 'هذا هو السن الآن.';
  const after = afterOf(mouth, state);
  const quiet = seen.every((r) => ['watch', 'partly_erupted'].includes(r.values.item));
  const open = after === '' && !(quiet && rot.length === 0);
  const worked = rot.length > 0 ? rot : fills;
  return {
    ...place,
    // A tooth that goes is shown beside its place after, with the reason said at once.
    tone: !will('extracted') && (rot.length > 0 || seen.length > 0) ? 'caries' : 'planned',
    title:
      rot.length > 0
        ? 'نخر (تسوّس)'
        : gone
          ? 'سن مفقود'
          : will('extracted')
            ? 'سن يحتاج قلعًا'
            : plan.length > 0
              ? 'علاج مخطط له'
              : ((first && TITLE[first.values.item]) ?? ''),
    place: placeName(place, to),
    now: said([now, ...found, open ? ASK : '']),
    after: after === '' ? null : after,
    view: !isFront(place.tooth) && worked.some((s) => s !== 'B' && s !== 'V') ? 'top' : 'cheek',
    inside: will('root_canal'),
    // Caries is looked at where it is; the roots are one press further.
    roots:
      will('implant') ||
      will('extracted') ||
      (rot.length === 0 && (is('periapical_lesion') || is('impacted'))),
    implant: is('implant') || will('implant'),
    buried: is('impacted'),
  };
}
const placesOf = (n: number, on: readonly Surface[]) =>
  distinct(on.map((s) => plainPlace(n, s))).join(' و');

/** What matters most is told first. */
const WEIGHT: Partial<Record<Item, number>> = {
  extracted: 60,
  periapical_lesion: 50,
  fracture: 45,
  root_remnant: 45,
  root_canal: 40,
  pulpotomy: 40,
  mobility: 35,
  caries: 30,
  impacted: 20,
  partly_erupted: 10,
  watch: 5,
};
const weightOf = (own: readonly ToothHeld[]) =>
  Math.max(
    0,
    ...own.map(({ values: v }) =>
      v.item === 'extracted' && !isPlanned(v) ? 0 : (WEIGHT[v.item] ?? 1),
    ),
  );
/** Not more teeth than a patient can take in at once. */
export const TOLD_MOST = 6;

/** The teeth of the mouth, from the patient's right to left, each extra one after its neighbour. */
export function placesIn(mouth: Mouth): ToothPlace[] {
  const extra = new Set(
    standing(mouth.records).flatMap((r) => (r.beside && r.tooth !== null ? [r.tooth] : [])),
  );
  return teethIn(mouth.teeth).flatMap((tooth) => [
    { tooth, beside: false },
    ...(extra.has(tooth) ? [{ tooth, beside: true }] : []),
  ]);
}
/** Everything there is to explain, what matters most first; a screen opens on `TOLD_MOST` of it. */
export const tellAll = (mouth: Mouth, to: Listener): Told[] =>
  placesIn(mouth)
    .flatMap((place) => tellTooth(mouth, place, to) ?? [])
    .toSorted((a, b) => weightOf(at(mouth.records, b)) - weightOf(at(mouth.records, a)));

/** Which mark of the legend each part of a tooth has. */
export const FOUND_KINDS = ['found', 'watch'] as const;
export const HAS_KINDS = ['has', 'gone'] as const;
export const PLAN_KINDS = ['plan', 'out'] as const;
export interface PatientTooth extends ToothPlace {
  readonly place: string;
  readonly kinds: {
    readonly found: (typeof FOUND_KINDS)[number];
    readonly has: (typeof HAS_KINDS)[number];
    readonly plan: (typeof PLAN_KINDS)[number];
  };
  /** What was found and has no shape of its own on a drawing gets a dot. */
  readonly dot: (typeof FOUND_KINDS)[number] | null;
  readonly found: readonly string[];
  readonly has: readonly string[];
  readonly plan: readonly string[];
  /** The whole of it in sentences. */
  readonly words: string;
}

const SERIOUS: readonly Item[] = [
  'fracture',
  'root_remnant',
  'periapical_lesion',
  'mobility',
  'impacted',
];
const bare = (sentence: string) => sentence.replace(/\.$/u, '');

/** A tooth as the paper and the app's copy list it; empty lists where nothing stands on it. */
export function patientTooth(mouth: Mouth, place: ToothPlace, to: Listener): PatientTooth {
  const own = at(mouth.records, place);
  const { there, plan, is, will, rot } = stateOf(own);
  const wordsOf = (all: typeof HAS) => distinct(there.flatMap((r) => all[r.values.item] ?? []));
  const caries = rot.length > 0 ? [`نخر (تسوّس) ${placesOf(place.tooth, rot)}`] : [];
  const found = [...caries, ...wordsOf(FOUND).map(bare)];
  const lost = is('missing') || is('extracted');
  // A gap that a bridge fills is one thing to the patient, not two.
  const has = lost && is('bridge') ? ['سن غير موجود، يملأ مكانه جسر'] : wordsOf(HAS);
  const others = planned(plan, true);
  const watched = found.length > 0 && rot.length === 0 && !SERIOUS.some(is);
  const told = tellTooth(mouth, place, to);
  return {
    ...place,
    place: placeName(place, to),
    kinds: {
      found: watched ? 'watch' : 'found',
      // What fills the gap was made: it is drawn as treated, and so it is marked.
      has: lost && !is('bridge') && !is('implant') ? 'gone' : 'has',
      plan: will('extracted') ? 'out' : 'plan',
    },
    dot: found.length === 0 || rot.length > 0 ? null : watched ? 'watch' : 'found',
    found,
    has,
    plan: planned(plan).map((w) => (others.includes(w) ? `${w} (عند طبيب آخر)` : w)),
    words: said([
      ...has.map((w) => `${w}.`),
      found.length > 0 ? (told?.now ?? '') : '',
      told?.after ?? '',
    ]),
  };
}

export interface PatientWide {
  readonly text: string;
  readonly kind: 'has' | 'plan';
}
const AREA: Readonly<Record<Area, string>> = {
  mouth: '',
  upper: 'الفك العلوي',
  lower: 'الفك السفلي',
  q1: 'الربع العلوي الأيمن',
  q2: 'الربع العلوي الأيسر',
  q3: 'الربع السفلي الأيسر',
  q4: 'الربع السفلي الأيمن',
};
/** What is for the whole mouth or an arch, and on no tooth. */
export function patientWide(mouth: Mouth): PatientWide[] {
  const all = standing(mouth.records).flatMap((r): PatientWide[] => {
    const { item, detail, referred } = r.values;
    if (r.area === null || (item !== 'scaling' && item !== 'denture')) return [];
    const plan = isPlanned(r.values);
    const name = item === 'scaling' ? WIDE.scaling : WIDE[detail === 'full' ? 'full' : 'partial'];
    const text = [
      `${plan ? 'مخطط له: ' : ''}${name}${plan && referred ? ' (عند طبيب آخر)' : ''}`,
      AREA[r.area],
    ];
    return [{ text: text.filter((w) => w !== '').join('، '), kind: plan ? 'plan' : 'has' }];
  });
  return all.filter((w, i) => all.findIndex((x) => x.text === w.text) === i);
}
