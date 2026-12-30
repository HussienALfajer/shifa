// What the drawings of B-03a know: the file, the answers, the risks and the rules between them.
import type { IconName } from '@shifa/ui';
import { type Detail, questionOf, questionsFor } from './questions.ts';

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
export interface Risk {
  word: string;
  icon: IconName;
  /** What to check, and with whom: never a dose, never to stop a medicine. */
  advice: string;
  source: string;
}
const SDCEP = 'إرشادات اسكتلندا لمرضى مميّعات الدم، الطبعة الثانية (SDCEP)';
const RCS = 'الكلية الملكية للجراحين في إنكلترا: أسنان مرضى الأورام (RCS)';
export const RISKS: Readonly<Record<RiskKey, Risk>> = {
  anticoagulant: {
    word: 'مضاد تخثر',
    icon: 'blood-drop',
    advice:
      'حضّر ما يوقف النزف في مكانه، وابدأ مبكرًا في اليوم. توقيت الجرعة يقرره من يصف له الدواء.',
    source: SDCEP,
  },
  antiplatelet: {
    word: 'مضاد صفيحات',
    icon: 'blood-drop',
    advice:
      'قد يطول النزف أكثر من المعتاد. إن كان يأخذ غير الأسبرين، أو دواءين معًا، فاسأل من يصفه له.',
    source: SDCEP,
  },
  bone_drug: {
    word: 'دواء عظام',
    icon: 'medicines',
    advice:
      'قد لا يلتئم عظم الفك بعد القلع، حتى لو توقف الدواء. اعرف سببه ومدته، وفكّر ببديل عن القلع أو بإحالته.',
    source: 'إرشادات اسكتلندا لنخر الفك الدوائي (SDCEP)',
  },
  endocarditis: {
    word: 'قلب',
    icon: 'heart-organ',
    advice: 'اسأل طبيب قلبه قبل البدء: هل يحتاج وقاية من التهاب القلب لهذا العمل؟',
    source: 'جمعية القلب الأمريكية، 2021 (AHA)',
  },
  bleeding: {
    word: 'نزف',
    icon: 'blood-drop',
    advice: 'اعرف السبب قبل البدء. إن كان مرضًا نزفيًا فاتفق مع طبيب الدم أولًا.',
    source: SDCEP,
  },
  immunity: {
    word: 'مناعة',
    icon: 'warning',
    advice: 'اتفق مع الطبيب المعالج على الوقت المناسب، وهل يلزم تحليل دم قبل العمل.',
    source: RCS,
  },
  jaw_radiation: {
    word: 'أشعة على الفك',
    icon: 'warning',
    advice:
      'قد لا يلتئم عظم الفك بعد القلع. اعرف مكان الأشعة وسنتها، واستشر الفريق الذي عالجه قبل أن تقلع.',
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
}
export type Say = 'yes' | 'no' | 'unknown';
export const SAYS: Readonly<Record<Say, string>> = { no: 'لا', yes: 'نعم', unknown: 'لا يعرف' };
export interface Answer {
  say: Say;
  detail: Detail;
}
export type Answers = Readonly<Record<string, Answer>>;
/** What happened to the questions, in the words the record keeps. */
export type Asked = 'never' | 'part' | 'old' | 'known' | 'today';
export interface Last {
  day: string;
  by: string;
  who: string;
}
export interface Care {
  she: boolean;
  child: boolean;
  answers: Answers;
  /** The answers of an earlier day that are too old to count. */
  before: Answers;
  last?: Last;
  asked: Asked;
  /** Confirmed in this visit, by «لا تغيير» or by answering. */
  file: readonly FileItem[];
  /** Pregnancy is asked anew in every visit with an operation. */
  pregnancyToday: boolean;
}
/** A word taken back is no word: an empty one is not kept. */
export const yes = (detail: Detail = {}): Answer => ({
  say: 'yes',
  detail: Object.fromEntries(Object.entries(detail).filter(([, v]) => v !== '')),
});
export const NO: Answer = { say: 'no', detail: {} };
export const UNKNOWN: Answer = { say: 'unknown', detail: {} };

/** A yes makes the item of the file, or brings the one that is there up to date. */
export function itemOf(id: string, a: Answer, by: string, day = TODAY): FileItem | undefined {
  const q = questionOf(id);
  return q && a.say === 'yes' ? { ...q.item(a.detail), id, by, day, source: 'clinic' } : undefined;
}
export const all = (she: boolean, a: Answers): Answers =>
  Object.fromEntries(questionsFor(she).map((q) => [q.id, a[q.id] ?? NO]));
export const fileOf = (a: Answers, by: string, day: string): readonly FileItem[] =>
  Object.entries(a).flatMap(([id, x]) => itemOf(id, x, by, day) ?? []);
export const leftOf = (c: Care) => questionsFor(c.she).filter((q) => !c.answers[q.id]);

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
  c.asked === 'today' &&
  questionsFor(c.she).every((q) => c.answers[q.id]?.say === 'no') &&
  c.file.length === 0;

/** The last INR and how long ago it was taken. */
export interface Inr {
  value: number;
  hours: number;
}
export type InrWord = 'none' | 'old' | 'high' | 'stable' | 'fresh';
/** An old value says nothing, whatever it was; a high one comes before how fresh it is. */
export function inrWord(inr: Inr | undefined): InrWord {
  if (!inr) return 'none';
  if (inr.hours > 72) return 'old';
  if (inr.value >= 4) return 'high';
  return inr.hours > 24 ? 'stable' : 'fresh';
}
const DAYS = (h: number) =>
  h < 24
    ? `قبل ${String(h)} ساعة`
    : h < 48
      ? 'أمس'
      : h < 72
        ? 'قبل يومين'
        : `قبل ${String(Math.floor(h / 24))} أيام`;
export const inrAge = (inr: Inr) => (inr.hours === 0 ? 'الآن' : DAYS(inr.hours));

/** One answer, and what it does to the file in the same act. */
export function answered(care: Care, id: string, a: Answer | undefined, by: string): Care {
  const answers = Object.fromEntries(
    Object.entries({ ...care.answers, [id]: a }).filter(([, v]) => v !== undefined),
  ) as Answers;
  const old = care.file.find((i) => i.id === id);
  const made = a ? itemOf(id, a, by) : undefined;
  // What was written a moment ago goes with its answer; what stood before stays for a doctor to end.
  const mine = old?.day === TODAY && old.source === 'clinic';
  const rest = care.file.filter((i) => i.id !== id);
  const kept = old && !mine ? [old] : [];
  const next = made ? [old?.source === 'app' ? { ...made, source: 'app' as const } : made] : kept;
  const after = { ...care, answers, file: [...rest, ...next] };
  const left = leftOf(after).length;
  const day = { day: TODAY, by, who: care.last?.who ?? 'المريض' };
  if (care.asked === 'known' || care.asked === 'today')
    return { ...after, asked: left > 0 ? 'part' : care.asked };
  return left === 0
    ? { ...after, asked: 'today', pregnancyToday: true, last: day }
    : { ...after, asked: 'part' };
}
