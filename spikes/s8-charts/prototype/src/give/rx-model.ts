// Dental prescription templates (B-03c 16 to 19), as a draft for the drawings: adults only, unreviewed.
export interface RxLine {
  id: string;
  /** The name as it is printed, and in Arabic. */
  drug: string;
  name: string;
  how: string;
  family?: 'penicillin';
}
export interface RxTemplate {
  id: string;
  name: string;
  /** When not to use it: read before its lines are taken. */
  warning?: readonly string[];
  lines: readonly RxLine[];
}
const PAIN: RxLine = {
  id: 'ibu',
  drug: 'Ibuprofen 400 mg',
  name: 'إيبوبروفين',
  how: 'حبة، ثلاث مرات في اليوم، بعد الطعام، 3 أيام',
};
const PARA: RxLine = {
  id: 'para',
  drug: 'Paracetamol 500 mg',
  name: 'باراسيتامول',
  how: 'حبتان، ثلاث مرات في اليوم، عند اللزوم، 3 أيام',
};
const NOT_FOR_PAIN =
  'عند بالغ مناعته طبيعية: ألم العصب وحده، والخراج الذي يُعالج في اليوم نفسه دون حرارة ولا انتشار، لا يعالَجان بمضاد حيوي.';
const IBU =
  'فيه إيبوبروفين: لا يُستعمل مع مميّعات الدم، ولا مع أمراض الكلى، ولا في الحمل. لهؤلاء قالب آخر اسمه «ألم، دون إيبوبروفين».';
const METRO =
  'فيه ميترونيدازول: يقوّي أثر الوارفارين وقد يسبب نزفًا، فاسأل من يصفه له. لا كحول معه، ولا يومين بعده.';
export const DENTAL: readonly RxTemplate[] = [
  { id: 'pain', name: 'ألم بعد القلع', warning: [IBU], lines: [PAIN, PARA] },
  { id: 'pain-no', name: 'ألم، دون إيبوبروفين', lines: [PARA] },
  {
    id: 'spread',
    name: 'التهاب ينتشر',
    warning: [NOT_FOR_PAIN, METRO],
    lines: [
      {
        id: 'amox',
        drug: 'Amoxicillin 500 mg',
        name: 'أموكسيسيلين',
        how: 'كبسولة، ثلاث مرات في اليوم، 5 أيام',
        family: 'penicillin',
      },
      {
        id: 'metro',
        drug: 'Metronidazole 500 mg',
        name: 'ميترونيدازول',
        how: 'حبة، ثلاث مرات في اليوم، بعد الطعام، 5 أيام، دون كحول حتى يومين بعد آخر حبة',
      },
    ],
  },
  {
    id: 'spread-no',
    name: 'التهاب ينتشر، مع حساسية بنسلين',
    warning: [
      NOT_FOR_PAIN,
      'اختيار البديل يتوقف على شدة التفاعل السابق مع البنسلين: اسأل عنه قبل أن تأخذ الأسطر.',
    ],
    lines: [
      {
        id: 'clinda',
        drug: 'Clindamycin 300 mg',
        name: 'كليندامايسين',
        how: 'كبسولة، أربع مرات في اليوم، 5 أيام',
      },
    ],
  },
  {
    id: 'wisdom',
    name: 'التهاب حول ضرس العقل',
    warning: [NOT_FOR_PAIN, METRO],
    lines: [
      {
        id: 'metro',
        drug: 'Metronidazole 500 mg',
        name: 'ميترونيدازول',
        how: 'حبة، ثلاث مرات في اليوم، بعد الطعام، 3 أيام، دون كحول حتى يومين بعد آخر حبة',
      },
    ],
  },
  {
    id: 'rinse',
    name: 'مضمضة',
    lines: [
      {
        id: 'chlor',
        drug: 'Chlorhexidine 0.12%',
        name: 'كلورهيكسيدين، مضمضة',
        how: 'مضمضة بملء ملعقة طعام دقيقة ثم بصقها دون بلع، مرتان في اليوم، 7 أيام',
      },
    ],
  },
  {
    id: 'thrush',
    name: 'فطريات الفم',
    lines: [
      {
        id: 'nys',
        drug: 'Nystatin 100,000 IU/ml',
        name: 'نيستاتين، معلّق للفم',
        how: 'مل واحد، أربع مرات في اليوم، بعد الطعام، 7 أيام',
      },
    ],
  },
];
export const GENERAL = ['رشح عند بالغ', 'حرقة المعدة', 'إقياء وإسهال'] as const;
