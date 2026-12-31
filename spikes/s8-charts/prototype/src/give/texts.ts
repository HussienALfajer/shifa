// Shifa's eight texts for after a treatment (B-03c 10, 11), as a draft for the drawings. Nobody has
// reviewed them: no patient may read them before a dentist has. They speak in names of actions, so
// that they read the same for a man, a woman and a child's mother.
export type Part = 'normal' | 'do' | 'avoid' | 'call';
export const PARTS: readonly (readonly [Part, string])[] = [
  ['normal', 'ما هو طبيعي'],
  ['do', 'ما يُنصح به'],
  ['avoid', 'ما يجب تجنبه'],
  ['call', 'متى يُتصل بالعيادة'],
];
export interface Handout {
  id: string;
  title: string;
  /** Which treatments it stands beside in the list. */
  of: string;
  parts: Readonly<Record<Part, readonly string[]>>;
}
/** Under every text of an operation: no medicine of another doctor is stopped (B-03c 11). */
const MEDICINES =
  'الأدوية التي وصفها طبيب آخر تبقى كما هي، ومنها مميّعات الدم. لا يوقفها إلا من وصفها.';
/** What does not wait for the clinic to open. */
const URGENT: readonly string[] = [
  'صعوبة في التنفس أو البلع: إلى أقرب إسعاف فورًا.',
  'نزف لا يقف والعيادة لا تجيب: إلى أقرب إسعاف فورًا.',
  'تورّم يصل إلى العين أو الرقبة: إلى أقرب إسعاف فورًا.',
];
const BLEEDS = 'نزف لا يقف بعد ضغط متواصل نصف ساعة.';
const SPREADS = 'حرارة، أو تورّم يزيد، أو صعوبة في فتح الفم.';
const LATER = 'ألم يزيد بعد اليوم الثالث.';
const NUMB = 'لا طعام ساخنًا ولا مضغ حتى يزول التخدير، كي لا تُعضّ الشفة أو الخد.';
const SPIT = 'لا مضمضة قوية ولا بصق ولا شرب بالقشة في اليوم الأول.';
const SMOKE = 'لا تدخين ثلاثة أيام على الأقل.';
const EFFORT = 'لا جهد شديدًا ولا مشروبات ساخنة في اليوم الأول.';
const PAINKILLER =
  'لا مسكّن غير الذي وصفته العيادة، ولا سيما مع مميّع للدم. الأسبرين الذي وصفه طبيب من قبل يبقى كما هو.';
const GAUZE = 'العضّ بثبات على الشاش نصف ساعة. إن بقي النزف يُعاد بشاش نظيف.';
const SOFT = 'طعام طري وفاتر في اليوم الأول، والمضغ على الجهة الأخرى.';
const SALT = 'من اليوم التالي: مضمضة لطيفة بماء دافئ وملح بعد الطعام.';

export const HANDOUTS: readonly Handout[] = [
  {
    id: 'pull',
    title: 'بعد قلع سن',
    of: 'قلع بسيط',
    parts: {
      normal: ['ألم وتورّم خفيف يومين أو ثلاثة.', 'لعاب مصبوغ بالدم في اليوم الأول.'],
      do: [GAUZE, SOFT, SALT, 'تنظيف بقية الأسنان كالعادة.'],
      avoid: [NUMB, SPIT, SMOKE, EFFORT, PAINKILLER],
      call: [BLEEDS, LATER, SPREADS],
    },
  },
  {
    id: 'pull-child',
    title: 'بعد قلع سن لطفل',
    of: 'قلع سن لبني',
    parts: {
      normal: ['نقاط دم قليلة على الوسادة في الليلة الأولى.', 'ألم خفيف يومًا أو يومين.'],
      do: [
        'العضّ على الشاش ربع ساعة بمساعدة الأهل. إن بقي النزف يُعاد بشاش نظيف.',
        'مراقبة الطفل حتى يزول التخدير، كي لا يعضّ شفته أو خده.',
        SOFT,
      ],
      avoid: [
        'لا أسبرين للطفل لتسكين الألم. إن وصفه له طبيبه من قبل فيبقى كما هو.',
        NUMB,
        'لا لمس للمكان بالإصبع أو اللسان.',
        'لا شرب بالقشة ولا مضمضة في اليوم الأول.',
      ],
      call: [BLEEDS, 'ألم يمنع الطفل من النوم أو الطعام بعد اليوم الثاني.', SPREADS],
    },
  },
  {
    id: 'cut',
    title: 'بعد جراحة فيها قطب',
    of: 'قلع جراحي',
    parts: {
      normal: [
        'تورّم يبلغ أشده في اليوم الثاني أو الثالث ثم يخف.',
        'صعوبة خفيفة في فتح الفم أيامًا، وكدمة على الخد.',
      ],
      do: [
        GAUZE,
        'كمّادات باردة على الخد في اليوم الأول: عشر دقائق، ثم راحة مثلها.',
        SOFT,
        SALT,
        'النوم والرأس مرفوع في الليلة الأولى.',
      ],
      avoid: ['لا شد للقطب ولا لمس لها.', NUMB, SPIT, SMOKE, EFFORT, PAINKILLER],
      call: [
        BLEEDS,
        LATER,
        'حرارة، في أي يوم.',
        'تورّم أو صعوبة في فتح الفم يزيدان بعد اليوم الثالث.',
        'خدر في الشفة أو اللسان باقٍ في اليوم التالي.',
        'قطبة انفكّت ومعها نزف.',
      ],
    },
  },
  {
    id: 'between',
    title: 'بين جلستين لسحب العصب',
    of: 'جلسة سحب عصب لم يكتمل',
    parts: {
      normal: ['ألم خفيف عند العضّ أيامًا.', 'طعم الحشوة المؤقتة، ونقص بسيط منها.'],
      do: [
        'المضغ على الجهة الأخرى حتى يكتمل العلاج.',
        'تنظيف السن بلطف كالعادة.',
        'الحضور إلى الجلسة القادمة ولو زال الألم، فالعلاج لم ينتهِ.',
      ],
      avoid: ['لا طعام قاسيًا ولا لزجًا على هذا السن.', NUMB],
      call: ['سقوط الحشوة المؤقتة كلها.', 'ألم شديد، أو ألم يزيد بعد اليوم الثالث.', SPREADS],
    },
  },
  {
    id: 'canal',
    title: 'بعد اكتمال سحب العصب',
    of: 'معالجة لبّية',
    parts: {
      normal: ['حساسية عند العضّ أيامًا قليلة.'],
      do: [
        'موعد الحشوة الدائمة أو التاج في وقته، فالسن أضعف من قبل وقد ينكسر.',
        'تنظيف السن كالعادة.',
      ],
      avoid: [NUMB, 'لا مضغ قاسيًا على السن قبل حشوته الدائمة أو تاجه.'],
      call: ['انكسار جزء من السن أو سقوط الحشوة.', LATER, SPREADS],
    },
  },
  {
    id: 'gum',
    title: 'بعد تنظيف عميق للثة',
    of: 'تنظيف عميق',
    parts: {
      normal: ['لثة مؤلمة قليلًا، ودم خفيف عند التنظيف أيامًا.', 'حساسية من البارد أسابيع.'],
      do: ['فرشاة ناعمة وتنظيف بين الأسنان كل يوم من اليوم نفسه.', SALT],
      avoid: [NUMB, 'لا تدخين، فهو يبطئ التئام اللثة.', 'لا طعام حارًا ولا قاسيًا في اليوم الأول.'],
      call: [BLEEDS, SPREADS],
    },
  },
  {
    id: 'white',
    title: 'بعد تبييض الأسنان',
    of: 'تبييض',
    parts: {
      normal: ['حساسية من البارد يومين أو ثلاثة.', 'لثة بيضاء أو مؤلمة قليلًا تزول وحدها.'],
      do: ['معجون للأسنان الحساسة.', 'شرب الماء بعد كل ما له لون.'],
      avoid: ['لا قهوة ولا شاي ولا متة ولا تدخين ولا أطعمة ملوّنة مدة يومين.'],
      call: ['ألم شديد في سن واحد.', 'جرح في اللثة لا يلتئم بعد أسبوع.'],
    },
  },
  {
    id: 'care',
    title: 'العناية بالأسنان كل يوم',
    of: 'فحص وتنظيف',
    parts: {
      normal: ['دم خفيف من اللثة في أول أيام التنظيف الجيد، ثم يقف.'],
      do: [
        'تنظيف الأسنان مرتين كل يوم، دقيقتين كل مرة، والثانية قبل النوم.',
        'معجون فيه فلوريد، ويُبصق دون غسل الفم بعده.',
        'تنظيف بين الأسنان مرة كل يوم.',
      ],
      avoid: ['لا سكاكر ولا مشروبات محلّاة بين الوجبات.', 'لا فرشاة قاسية ولا ضغط شديد.'],
      call: ['دم من اللثة باقٍ بعد أسبوعين.', 'سن يتحرك أو يؤلم.'],
    },
  },
];
const NONE: Handout = {
  id: '',
  title: '',
  of: '',
  parts: { normal: [], do: [], avoid: [], call: [] },
};
export const handout = (id: string): Handout => HANDOUTS.find((h) => h.id === id) ?? NONE;
/** Kept in one piece: beside Arabic its groups would turn round. */
export const PHONE = '\u2066021 000 0000\u2069';
/** Shifa's standing sentences, the same on paper and in the app. To a clinic's own text only its
 * phone is added. */
const AFTER_WORK = ['pull', 'pull-child', 'cut', 'between', 'canal', 'gum'];
export const standing = (h: Handout, own: boolean) =>
  !own && AFTER_WORK.includes(h.id) ? { medicines: MEDICINES, urgent: URGENT } : undefined;
