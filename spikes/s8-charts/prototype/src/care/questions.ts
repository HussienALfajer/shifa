// The safety questions of B-03a: what is asked, what a yes asks next, and what it writes in the file.
// The group's title is the question; each row names one thing, so that it reads the same for a man,
// a woman or a child whose mother answers.
import type { FileItem, RiskKey } from './model.ts';

export interface Extra {
  id: string;
  label: string;
  kind: 'chips' | 'many' | 'text' | 'number' | 'date' | 'inr';
  options?: readonly string[];
  /** Only when another field holds this. */
  when?: readonly [string, string];
}
export type Detail = Readonly<Record<string, string>>;
export interface Question {
  id: string;
  /** Beside its group's title. */
  name: string;
  /** On its own, away from the group. */
  full: string;
  help?: string;
  more: readonly Extra[];
  item: (d: Detail) => Omit<FileItem, 'id' | 'by' | 'day' | 'source'>;
}
export interface Group {
  id: string;
  short: string;
  title: (she: boolean) => string;
  help?: string;
  female?: true;
  questions: readonly Question[];
}
const since: Extra = { id: 'since', label: 'منذ سنة', kind: 'number' };
const parts = (...p: readonly (string | undefined)[]) => p.filter(Boolean).join('، ');
const from = (d: Detail) => (d['since'] ? `منذ ${d['since']}` : undefined);
/** What was picked, with the typed name in place of «غيرها». */
const named = (d: Detail, other: string) =>
  d['which']
    ?.split('، ')
    .map((w) => (w === other ? (d['name'] ?? 'دواء لم يُحدَّد') : w))
    .join('، ');
const withRisk = (risk: RiskKey) => ({ risk });

const allergy = (
  id: string,
  name: string,
  label: string,
  help?: string,
  full = name,
): Question => ({
  id,
  name,
  full: `حساسية من ${label === '' ? full : label}`,
  ...(help ? { help } : {}),
  more: [
    ...(label === '' ? [{ id: 'which', label: 'ما هو؟', kind: 'text' } as const] : []),
    {
      id: 'did',
      label: 'ماذا حدث؟',
      kind: 'many',
      options: ['طفح أو حكة', 'تورم الوجه', 'ضيق نفس', 'إغماء', 'لا يذكر'],
    },
  ],
  item: (d) => ({
    section: 'allergy',
    name: label === '' ? (d['which'] ?? 'مادة لم تُحدَّد') : label,
    ...(d['did'] ? { detail: d['did'] } : {}),
    severe: /تورم|ضيق|إغماء/.test(d['did'] ?? ''),
  }),
});
const ill = (
  id: string,
  name: string,
  label: string,
  more: readonly Extra[] = [since],
): Question => ({
  id,
  name,
  full: name,
  more,
  item: (d) => ({ section: 'chronic', name: label, detail: parts(d['how'], from(d)) }),
});

// Which one matters: the prescription check compares names.
const pain = allergy('painkiller', 'مسكّن', 'مسكّن', 'مثل الإيبوبروفين أو الأسبرين');
const PAINKILLER: Question = {
  ...pain,
  more: [
    {
      id: 'which',
      label: 'أيها؟',
      kind: 'many',
      options: ['إيبوبروفين', 'أسبرين', 'ديكلوفيناك', 'باراسيتامول', 'غيرها'],
    },
    { id: 'name', label: 'اسمه', kind: 'text', when: ['which', 'غيرها'] },
    ...pain.more,
  ],
  item: (d) => ({ ...pain.item(d), name: named(d, 'غيرها') ?? 'مسكّن' }),
};

export const GROUPS: readonly Group[] = [
  {
    id: 'medicines',
    short: 'الأدوية',
    title: (she) => (she ? 'هل تأخذ المريضة؟' : 'هل يأخذ المريض؟'),
    questions: [
      {
        id: 'thinner',
        name: 'دواءً مميّعًا للدم (مضاد تخثر)',
        full: 'مميّع للدم',
        help: 'وارفارين، ريفاروكسابان، أبيكسابان، دابيغاتران',
        more: [
          {
            id: 'which',
            label: 'أيها؟',
            kind: 'chips',
            options: ['وارفارين', 'ريفاروكسابان', 'أبيكسابان', 'دابيغاتران', 'غيرها'],
          },
          { id: 'name', label: 'اسمه', kind: 'text', when: ['which', 'غيرها'] },
          { id: 'inr', label: 'آخر قيمة INR', kind: 'inr', when: ['which', 'وارفارين'] },
        ],
        item: (d) => ({
          section: 'medicine',
          name: named(d, 'غيرها') ?? 'مضاد تخثر، لم يُحدَّد',
          ...withRisk('anticoagulant'),
        }),
      },
      {
        id: 'platelet',
        name: 'أسبرين أو كلوبيدوغريل (مضاد صفيحات)',
        full: 'أسبرين أو كلوبيدوغريل',
        more: [
          {
            id: 'which',
            label: 'أيها؟',
            kind: 'many',
            options: ['أسبرين', 'كلوبيدوغريل', 'غيرهما'],
          },
          { id: 'name', label: 'اسمه', kind: 'text', when: ['which', 'غيرهما'] },
        ],
        item: (d) => ({
          section: 'medicine',
          name: named(d, 'غيرهما') ?? 'مضاد صفيحات، لم يُحدَّد',
          ...withRisk('antiplatelet'),
        }),
      },
      {
        id: 'bone',
        name: 'دواءً أو إبرة للعظام، الآن أو في أي وقت مضى',
        full: 'دواء للعظام، الآن أو سابقًا',
        help: 'لهشاشة العظام، أو لورم وصل إلى العظام. حتى لو توقف منذ سنوات',
        more: [
          {
            id: 'which',
            label: 'أيها؟',
            kind: 'chips',
            options: ['أليندرونات', 'إبرة زوليدرونيك', 'إبرة دينوسوماب', 'لا يعرف اسمه'],
          },
          { id: 'why', label: 'لماذا؟', kind: 'chips', options: ['هشاشة العظام', 'ورم'] },
          since,
          { id: 'last', label: 'آخر جرعة، سنة', kind: 'number' },
        ],
        item: (d) => ({
          section: 'medicine',
          name: d['which'] && d['which'] !== 'لا يعرف اسمه' ? d['which'] : 'دواء للعظام',
          detail: parts(d['why'], from(d), d['last'] ? `آخر جرعة ${d['last']}` : undefined),
          past: Boolean(d['last']) && Number(d['last']) < 2026,
          ...withRisk('bone_drug'),
        }),
      },
      {
        id: 'cortisone',
        name: 'الكورتيزون منذ أشهر',
        full: 'كورتيزون منذ أشهر',
        more: [{ id: 'which', label: 'الاسم أو السبب', kind: 'text' }],
        item: (d) => ({ section: 'medicine', name: 'كورتيزون', detail: d['which'] ?? '' }),
      },
      {
        id: 'others',
        name: 'أدوية أخرى بانتظام',
        full: 'أدوية أخرى بانتظام',
        more: [{ id: 'which', label: 'ما هي؟', kind: 'text' }],
        item: (d) => ({ section: 'medicine', name: d['which'] ?? 'أدوية لم تُحدَّد' }),
      },
    ],
  },
  {
    id: 'allergies',
    short: 'الحساسية',
    title: (she) => (she ? 'هل سبّب لها أحد هذه حساسية؟' : 'هل سبّب له أحد هذه حساسية؟'),
    questions: [
      allergy('penicillin', 'البنسلين', 'بنسلين', 'ومنه الأموكسيسيلين'),
      allergy('antibiotic', 'مضاد حيوي آخر', ''),
      allergy('anaesthetic', 'إبرة تخدير الأسنان', 'مخدر موضعي'),
      PAINKILLER,
      allergy('latex', 'المطاط', 'لاتكس', 'مثل القفازات المطاطية'),
      allergy('else', 'شيء آخر', '', undefined, 'مادة أخرى'),
    ],
  },
  {
    id: 'heart',
    short: 'القلب',
    title: (she) => `في القلب والضغط: هل ${she ? 'لديها، أو كان لديها' : 'لديه، أو كان لديه'}؟`,
    questions: [
      {
        id: 'valve',
        name: 'صمام قلب صناعي أو مُصلَح، أو التهاب في القلب، أو مرض قلب منذ الولادة',
        full: 'صمام أو التهاب في القلب',
        more: [
          {
            id: 'which',
            label: 'أيها؟',
            kind: 'many',
            options: ['صمام صناعي', 'صمام مُصلَح', 'التهاب سابق في القلب', 'مرض قلب منذ الولادة'],
          },
        ],
        item: (d) => ({
          section: 'chronic',
          name: d['which'] ?? 'صمام أو التهاب في القلب',
          ...withRisk('endocarditis'),
        }),
      },
      {
        id: 'attack',
        name: 'جلطة قلبية، أو شبكة، أو منظّم نبض',
        full: 'جلطة قلبية أو شبكة أو منظّم نبض',
        more: [
          {
            id: 'which',
            label: 'أيها؟',
            kind: 'many',
            options: ['جلطة قلبية', 'شبكة', 'منظّم نبض'],
          },
          since,
        ],
        item: (d) => ({
          section: 'chronic',
          name: d['which'] ?? 'مرض في القلب',
          detail: from(d) ?? '',
        }),
      },
      ill('pressure', 'ارتفاع ضغط الدم', 'ارتفاع ضغط الدم'),
    ],
  },
  {
    id: 'illness',
    short: 'أمراض أخرى',
    title: (she) => `أمراض أخرى: هل ${she ? 'لديها، أو كان لديها' : 'لديه، أو كان لديه'}؟`,
    questions: [
      ill('diabetes', 'السكري', 'سكري', [
        { id: 'how', label: 'هل هو مضبوط؟', kind: 'chips', options: ['مضبوط', 'غير مضبوط'] },
        since,
      ]),
      ill('liver', 'مرض في الكبد', 'مرض في الكبد'),
      ill('kidney', 'مرض في الكلى', 'مرض في الكلى'),
      ill('asthma', 'الربو', 'ربو'),
      ill('epilepsy', 'الصرع', 'صرع'),
      {
        id: 'bleeding',
        name: 'نزف لم يتوقف بعد جرح أو قلع، أو مرض نزفي',
        full: 'نزف لا يتوقف بسهولة',
        more: [{ id: 'when', label: 'متى، وبعد ماذا؟', kind: 'text' }],
        item: (d) => ({
          section: 'chronic',
          name: 'نزف لا يتوقف بسهولة',
          detail: d['when'] ?? '',
          ...withRisk('bleeding'),
        }),
      },
      {
        id: 'immunity',
        name: 'مناعة ضعيفة',
        full: 'مناعة ضعيفة',
        help: 'لا نسأل عن اسم المرض. أدواتنا تُعقَّم بالطريقة نفسها لكل مريض.',
        more: [{ id: 'how', label: 'بسبب', kind: 'chips', options: ['مرض', 'علاج'] }],
        item: (d) => ({
          section: 'chronic',
          name: 'مناعة ضعيفة',
          detail: d['how'] ? `بسبب ${d['how']}` : '',
          ...withRisk('immunity'),
        }),
      },
      {
        id: 'radiation',
        name: 'علاج بالأشعة على الرأس أو العنق',
        full: 'علاج بالأشعة على الرأس أو العنق',
        help: 'علاج لورم، لا صورة أشعة',
        more: [{ id: 'since', label: 'سنة العلاج', kind: 'number' }],
        item: (d) => ({
          section: 'chronic',
          name: 'علاج بالأشعة على الرأس أو العنق',
          detail: d['since'] ?? '',
          ...withRisk('jaw_radiation'),
        }),
      },
    ],
  },
  {
    id: 'pregnancy',
    short: 'الحمل',
    title: () => 'هل المريضة؟',
    help: 'يُسأل من جديد في كل زيارة فيها قلع أو جراحة أو سحب عصب.',
    female: true,
    questions: [
      {
        id: 'pregnant',
        name: 'حامل',
        full: 'الحمل',
        more: [{ id: 'due', label: 'موعد الولادة المتوقع', kind: 'date' }],
        item: (d) => ({ section: 'pregnancy', name: 'حمل', detail: d['due'] ?? '' }),
      },
      {
        id: 'nursing',
        name: 'تُرضع',
        full: 'الإرضاع',
        more: [],
        item: () => ({ section: 'note', name: 'تُرضع' }),
      },
    ],
  },
  {
    id: 'last',
    short: 'أخيرًا',
    title: () => 'أخيرًا',
    questions: [
      {
        id: 'trouble',
        name: 'مشكلة سابقة مع التخدير أو علاج الأسنان',
        full: 'مشكلة سابقة مع التخدير أو العلاج',
        more: [{ id: 'what', label: 'ماذا حدث؟', kind: 'text' }],
        item: (d) => ({ section: 'note', name: d['what'] ?? 'مشكلة سابقة مع التخدير أو العلاج' }),
      },
      {
        id: 'smoking',
        name: 'تدخين',
        full: 'تدخين',
        more: [{ id: 'what', label: 'ماذا؟', kind: 'many', options: ['سجائر', 'أركيلة'] }],
        item: (d) => ({ section: 'social', name: 'تدخين', detail: d['what'] ?? '' }),
      },
      {
        id: 'anything',
        name: 'شيء آخر عن الصحة يجب أن نعرفه',
        full: 'أمر صحي آخر',
        more: [{ id: 'what', label: 'ما هو؟', kind: 'text' }],
        item: (d) => ({ section: 'note', name: d['what'] ?? 'أمر صحي لم يُكتب' }),
      },
    ],
  },
];
export const groupsFor = (she: boolean) => GROUPS.filter((g) => she || !g.female);
export const questionsFor = (she: boolean) => groupsFor(she).flatMap((g) => g.questions);
export const questionOf = (id: string) => questionsFor(true).find((q) => q.id === id);
