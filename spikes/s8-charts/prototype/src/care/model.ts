// What the drawings of B-03a know: the file, the answers, the risks and the rules between them.
import type { IconName } from '@shifa/ui';
import { type Detail, type Question, questionOf, questionsFor } from './questions.ts';

export const TODAY = '05/01/2027';
export const DOCTOR = 'د. سمر العلي';
export const HELPER = 'هبة (المساعدة)';

export type RiskKey =
  | 'anticoagulant'
  | 'antiplatelet'
  | 'bone_drug'
  | 'endocarditis'
  | 'bleeding'
  | 'immunity'
  | 'jaw_radiation';
export type Work = 'pull' | 'canal';
export interface Risk {
  word: string;
  icon: IconName;
  /** What to check, and with whom: never a dose, never to stop a medicine. */
  advice: Readonly<Record<Work, string>>;
  source: string;
}
const SDCEP = 'إرشادات اسكتلندا لمرضى مضادات التخثر، الطبعة الثانية (SDCEP)';
const MRONJ = 'إرشادات اسكتلندا لنخر الفك الدوائي (SDCEP)';
const RCS = 'الكلية الملكية للجراحين في إنكلترا: أسنان مرضى الأورام (RCS)';
const both = (words: string) => ({ pull: words, canal: words });
export const RISKS: Readonly<Record<RiskKey, Risk>> = {
  anticoagulant: {
    word: 'مضاد تخثر',
    icon: 'blood-drop',
    advice: {
      pull: 'حضّر ما يوقف النزف في مكانه، وابدأ مبكرًا في اليوم. توقيت الجرعة يقرره من يصف له الدواء.',
      canal: 'سحب العصب نفسه قليل النزف. انتبه لإبرة التخدير العميقة في الفك السفلي، فنزفها أكثر.',
    },
    source: SDCEP,
  },
  antiplatelet: {
    word: 'مضاد صفيحات',
    icon: 'blood-drop',
    advice: {
      pull: 'قد يطول النزف أكثر من المعتاد. إن كان يأخذ غير الأسبرين، أو دواءين معًا، فاسأل من يصفه له.',
      canal: 'سحب العصب نفسه قليل النزف. انتبه لإبرة التخدير العميقة في الفك السفلي، فنزفها أكثر.',
    },
    source: SDCEP,
  },
  bone_drug: {
    word: 'دواء عظام',
    icon: 'medicines',
    advice: {
      pull: 'قد لا يلتئم عظم الفك بعد القلع، حتى لو توقف الدواء. اعرف سببه ومدته، وفكّر ببديل عن القلع أو بإحالته.',
      canal: 'إنقاذ السن أفضل له من قلعه. تجنّب جرح اللثة والعظم أثناء العمل.',
    },
    source: MRONJ,
  },
  endocarditis: {
    word: 'قلب',
    icon: 'heart-organ',
    advice: both('اسأل طبيب قلبه قبل البدء: هل يحتاج وقاية من التهاب القلب لهذا العمل؟'),
    source: 'جمعية القلب الأمريكية، 2021 (AHA)',
  },
  bleeding: {
    word: 'نزف',
    icon: 'blood-drop',
    advice: both('اعرف السبب قبل البدء. إن كان مرضًا نزفيًا فاتفق مع طبيب الدم أولًا.'),
    source: SDCEP,
  },
  immunity: {
    word: 'مناعة',
    icon: 'warning',
    advice: both('اتفق مع الطبيب المعالج على الوقت المناسب، وهل يلزم تحليل دم قبل العمل.'),
    source: RCS,
  },
  jaw_radiation: {
    word: 'أشعة على الفك',
    icon: 'warning',
    advice: {
      pull: 'قد لا يلتئم عظم الفك بعد القلع. اعرف مكان الأشعة وسنتها، واستشر الفريق الذي عالجه قبل أن تقلع.',
      canal: 'إنقاذ السن أفضل له من قلعه في عظم تعرّض للأشعة. تجنّب جرح اللثة والعظم أثناء العمل.',
    },
    source: RCS,
  },
};

export type Section = 'allergy' | 'chronic' | 'medicine' | 'pregnancy' | 'note' | 'social';
export const SECTION: Readonly<Record<Section, string>> = {
  allergy: 'الحساسية',
  chronic: 'الأمراض المزمنة',
  medicine: 'الأدوية',
  pregnancy: 'الحمل',
  note: 'ملاحظات',
  social: 'العائلي والاجتماعي',
};
/** One line of the patient's history (A-07), which stays the only home of a fact. */
export interface FileItem {
  /** The question it answers, or an id of its own. */
  id: string;
  section: Section;
  name: string;
  detail?: string;
  risk?: RiskKey;
  severe?: boolean;
  /** No longer taken, and still counting. */
  past?: boolean;
  by: string;
  day: string;
  /** Said by the patient in the app, or prescribed at the clinic since the last answers. */
  source: 'clinic' | 'app' | 'prescribed';
  /** Written by an answer of this visit: it goes when that answer is corrected. */
  made?: true;
  /** What stood here before this visit's answer changed its words. */
  was?: FileItem;
  /** What was picked when it was said, to pick it again. */
  picked?: Detail;
}
export type Say = 'yes' | 'no' | 'unknown';
export const SAYS: Readonly<Record<Say, string>> = { no: 'لا', yes: 'نعم', unknown: 'لا يعرف' };
export interface Answer {
  say: Say;
  detail: Detail;
  /** The day it was said or confirmed. */
  day: string;
}
export type Answers = Readonly<Record<string, Answer>>;
export interface Last {
  day: string;
  by: string;
  who: string;
}
/** Who answers for the patient; nobody named means the patient. */
export interface Speaker {
  self: boolean;
  name: string;
  kin: string;
}
/** The last INR: how old it is at most, for a slip from the laboratory carries only its day. */
export interface Inr {
  value: number;
  hours: number;
}
export interface Care {
  she: boolean;
  child: boolean;
  answers: Answers;
  /** The answers of an earlier day that are too old to count. */
  before: Answers;
  last?: Last;
  speaker: Speaker;
  file: readonly FileItem[];
  inr?: Inr;
}
/** A word taken back is no word: an empty one is not kept. */
export const yes = (detail: Detail = {}, day = TODAY): Answer => ({
  say: 'yes',
  detail: Object.fromEntries(Object.entries(detail).filter(([, v]) => v !== '')),
  day,
});
export const says = (say: Say, day = TODAY): Answer => ({ say, detail: {}, day });

/** Pregnancy and breastfeeding: an answer of another day does not count. */
const isAnew = (id: string) => ['pregnant', 'nursing'].includes(id);
const base = (she: boolean) => questionsFor(she).filter((q) => !isAnew(q.id));
export const pregnancyLeft = (c: Care) =>
  c.she ? questionsFor(true).filter((q) => isAnew(q.id) && c.answers[q.id]?.day !== TODAY) : [];
export const leftOf = (c: Care) =>
  questionsFor(c.she).filter((q) =>
    isAnew(q.id) ? c.answers[q.id]?.day !== TODAY : c.answers[q.id] === undefined,
  );

/** Where the questions stand. Answers of another day are known, and only today's are confirmed. */
export type Asked = 'never' | 'part' | 'old' | 'known' | 'today';
export function askedOf(c: Care): Asked {
  const qs = base(c.she);
  const n = qs.filter((q) => c.answers[q.id]).length;
  if (n === 0) return c.last ? 'old' : 'never';
  if (n < qs.length) return 'part';
  return qs.every((q) => c.answers[q.id]?.day === TODAY) ? 'today' : 'known';
}
export const whoOf = (c: Care) =>
  c.speaker.self
    ? c.she
      ? 'المريضة'
      : 'المريض'
    : c.speaker.name
      ? `${c.speaker.name} (${c.speaker.kin})`
      : c.child
        ? 'ولي الأمر'
        : 'شخص آخر';
/** The day the answers that count were said: the oldest of them. */
export const knownDay = (c: Care) =>
  base(c.she)
    .map((q) => c.answers[q.id]?.day)
    .find((d) => d !== undefined && d !== TODAY) ?? TODAY;
export const speakerKnown = (c: Care) =>
  c.speaker.self || (c.speaker.name.trim() !== '' && c.speaker.kin !== '');

export const all = (she: boolean, a: Answers, day: string): Answers =>
  Object.fromEntries(questionsFor(she).map((q) => [q.id, { ...(a[q.id] ?? says('no')), day }]));
export const fileOf = (a: Answers, by: string, day: string): readonly FileItem[] =>
  Object.entries(a).flatMap(([id, x]) => {
    const q = questionOf(id);
    if (!q || x.say !== 'yes') return [];
    const item: FileItem = { ...q.item(x.detail), id, by, day, source: 'clinic', picked: x.detail };
    return [day === TODAY ? { ...item, made: true as const } : item];
  });

/** What the file holds about the thing a question asks: its own item, or another of the same risk. */
export function heldOf(c: Care, q: Question): FileItem | undefined {
  const risk = q.item({}).risk;
  return (
    c.file.find((i) => i.id === q.id) ?? (risk ? c.file.find((i) => i.risk === risk) : undefined)
  );
}
/** The words already picked for it, so that a yes confirms the file and loses nothing of it. */
export function pickedOf(q: Question, i: FileItem): Detail {
  if (i.picked) return i.picked;
  const known = q.more.some((x) => x.id === 'which' && x.options?.includes(i.name));
  return known ? { which: i.name } : {};
}

/** One answer, and what it does to the file in the same act. */
export function answered(care: Care, id: string, given: Answer, by: string): Care {
  const q = questionOf(id);
  if (!q) return care;
  const held = heldOf(care, q);
  const stood = held?.made ? undefined : (held?.was ?? held);
  const a =
    given.say === 'yes' && stood && Object.keys(given.detail).length === 0
      ? { ...given, detail: pickedOf(q, stood) }
      : given;
  const rest = care.file.filter((i) => i !== held);
  const said = Object.keys(a.detail).length > 0;
  const next: readonly FileItem[] =
    a.say !== 'yes'
      ? // What an answer of this visit wrote goes with it; what stood before stays for a doctor to end.
        stood
        ? [stood]
        : []
      : stood
        ? [
            said
              ? { ...stood, ...q.item(a.detail), id: stood.id, picked: a.detail, was: stood }
              : stood,
          ]
        : [
            {
              ...q.item(a.detail),
              id,
              by,
              day: TODAY,
              source: 'clinic',
              made: true,
              picked: a.detail,
            },
          ];
  const answers = { ...care.answers, [id]: a };
  const after = { ...care, answers, file: [...rest, ...next] };
  // While older answers still stand unconfirmed, the last time is still that older day.
  return askedOf(after) === 'known'
    ? after
    : { ...after, last: { day: TODAY, by, who: whoOf(after) } };
}
/** «لا تغيير»: everything said another day is confirmed today. Pregnancy never is. */
export const confirmed = (care: Care, by: string): Care => ({
  ...care,
  answers: Object.fromEntries(
    Object.entries(care.answers).map(([id, a]) => [id, isAnew(id) ? a : { ...a, day: TODAY }]),
  ),
  last: { day: TODAY, by, who: whoOf(care) },
});

const RANK: readonly ((i: FileItem) => boolean)[] = [
  (i) => i.severe === true,
  (i) => i.risk !== undefined,
  (i) => i.section === 'allergy',
  (i) => i.section === 'pregnancy',
  (i) => i.source === 'prescribed',
];
/** What could harm first, then everything else the file holds. */
export const byRisk = (file: readonly FileItem[]) => {
  const at = (i: FileItem) => {
    const n = RANK.findIndex((r) => r(i));
    return n < 0 ? RANK.length : n;
  };
  return [...file].sort((a, b) => at(a) - at(b));
};
export const lineOf = (i: FileItem) =>
  [i.name, i.past ? `سابقًا، ${i.detail ?? ''}` : i.detail].filter(Boolean).join('، ');

/** «لا مخاطر معروفة» needs every answer to be no, said today, and a file that holds nothing. */
export const knownSafe = (c: Care) =>
  askedOf(c) === 'today' &&
  pregnancyLeft(c).length === 0 &&
  questionsFor(c.she).every((q) => c.answers[q.id]?.say === 'no') &&
  c.file.length === 0;

export type InrWord = 'none' | 'old' | 'high' | 'stable' | 'fresh';
/** An old value says nothing, whatever it was; a high one comes before how fresh it is. */
export function inrWord(inr: Inr | undefined): InrWord {
  if (!inr) return 'none';
  if (inr.hours > 72) return 'old';
  if (inr.value >= 4) return 'high';
  return inr.hours > 24 ? 'stable' : 'fresh';
}
/** The most hours a value of that day can be old: days are all that a slip says. */
export const hoursOf = (days: number) => (days <= 0 ? 0 : days * 24 + 23);
const counted = (n: number, two: string, few: string, many: string) =>
  n === 2 ? two : n <= 10 ? `${String(n)} ${few}` : `${String(n)} ${many}`;
export function inrAge({ hours }: Inr): string {
  if (hours < 1) return 'اليوم';
  if (hours < 24)
    return hours < 2 ? 'قبل ساعة' : `قبل ${counted(hours, 'ساعتين', 'ساعات', 'ساعة')}`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'أمس' : `قبل ${counted(days, 'يومين', 'أيام', 'يومًا')}`;
}
/** A number the field accepts: one decimal at most, and possible in a person. */
export const inrOk = (text: string) =>
  /^\d{1,2}(\.\d)?$/.test(text) && Number(text) >= 0.8 && Number(text) <= 15;
