// Shifa's texts of the consents to treatment (spec B-02c criterion 2; slice B-02-09), versions in code,
// oldest first. They are drafts: a version reaches clinics only once the super admin has recorded a
// dentist's review of what it says and a Syrian lawyer's of how it says it, for that very version. A
// published version is never edited: a change adds one after it. Plain words the patient knows, short
// sentences, nothing promised; what a patient's own case adds is the dentist's line beside the text.

export const CONSENT_TEXT_KINDS = [
  'general',
  'extraction',
  'root_canal',
  'implant',
  'orthodontics',
  'whitening',
] as const;
export type ConsentTextKind = (typeof CONSENT_TEXT_KINDS)[number];

export interface ConsentTextItem {
  readonly kind: ConsentTextKind;
  readonly title: string;
  readonly parts: {
    readonly what: string;
    readonly benefits: string;
    /** One on each line. */
    readonly risks: string;
    readonly alternatives: string;
    readonly without: string;
  };
  readonly statement: string;
}
export interface ConsentTextList {
  /** Shown as «2026.1». */
  readonly version: string;
  readonly items: readonly ConsentTextItem[];
}

const lines = (...all: readonly string[]) => all.join('\n');
const agree = (what: string) =>
  `قرأت هذا النص أو قُرئ لي وفهمته، وسألت وأجابني الطبيب، وأوافق على ${what}. أعرف أن لي أن أتراجع قبل البدء.`;

export const CONSENT_TEXTS_2026_1: ConsentTextList = {
  version: '2026.1',
  items: [
    {
      kind: 'general',
      title: 'موافقة على علاج الأسنان',
      parts: {
        what: 'نقوم بالعلاج المذكور في هذه الورقة على الأسنان المذكورة فيها. قد نحتاج إلى تخدير المكان بإبرة، وإلى صورة شعاعية.',
        benefits: 'لعلاج ما وجده الطبيب في أسنانك أو لثتك، وللحفاظ على ما يمكن الحفاظ عليه.',
        risks: lines(
          'ألم أو حساسية لأيام، وتورّم خفيف في اللثة.',
          'خدر في الشفة أو اللسان لساعات بعد الإبرة. انتبه ألا تعضّ شفتك.',
          'قد يحتاج السن إلى علاج آخر بعده إذا ظهر ما لم يكن ظاهرًا.',
          'نادرًا: حساسية من دواء أو من مادة. أخبرنا بكل حساسية تعرفها.',
        ),
        alternatives: 'قد يكون هناك علاج آخر، أو تأجيل العلاج مع المتابعة. اسأل طبيبك.',
        without: 'قد تزيد المشكلة أو الألم، وقد يصبح العلاج لاحقًا أكبر.',
      },
      statement: agree('العلاج المذكور'),
    },
    {
      kind: 'extraction',
      title: 'موافقة على قلع سن',
      parts: {
        what: 'نخدّر المكان بإبرة، ثم نُخرج السن. قد نحتاج إلى قطب صغيرة.',
        benefits: 'السن متضرر ولا يفيد ترميمه، أو يسبب ألمًا أو التهابًا.',
        risks: lines(
          'ألم وتورّم ليومين أو ثلاثة، ونزف خفيف في اليوم الأول.',
          'قد يلتهب مكان السن ويحتاج إلى علاج.',
          'نادرًا: خدر في الشفة أو اللسان يزول غالبًا خلال أسابيع، وقد يبقى.',
          'قد يتأثر سن مجاور أو حشوته.',
        ),
        alternatives: 'معالجة السن وترميمه إن كان ذلك ممكنًا. اسأل طبيبك.',
        without: 'قد يزيد الألم أو ينتشر الالتهاب، وقد يصعب القلع لاحقًا.',
      },
      statement: agree('قلع السن المذكور'),
    },
    {
      kind: 'root_canal',
      title: 'موافقة على سحب عصب',
      parts: {
        what: 'نخدّر المكان بإبرة، ونفتح السن وننظف جذوره من الداخل ثم نحشوها. قد يحتاج ذلك إلى أكثر من جلسة وإلى صور شعاعية.',
        benefits: 'عصب السن ملتهب أو ميت. العلاج يزيل الالتهاب ويُبقي السن في مكانه بدل قلعه.',
        risks: lines(
          'ألم عند العضّ لأيام بعد الجلسة.',
          'قد لا ينجح العلاج من أول مرة، فيُعاد أو يحتاج السن إلى جراحة صغيرة أو إلى قلع.',
          'قد تنكسر أداة رفيعة داخل الجذر، أو يُثقب الجذر أثناء التنظيف.',
          'يصبح السن أضعف بعده، ويحتاج غالبًا إلى تاج يحميه من الكسر.',
        ),
        alternatives: 'قلع السن. اسأل طبيبك عمّا يناسبك.',
        without: 'قد يزيد الألم أو يتكوّن خراج وينتشر الالتهاب، وقد تخسر السن.',
      },
      statement: agree('سحب عصب السن المذكور'),
    },
    {
      kind: 'implant',
      title: 'موافقة على زرع سن',
      parts: {
        what: 'نخدّر المكان بإبرة، ونفتح اللثة ونضع برغيًا صغيرًا في العظم مكان السن المفقود. ننتظر أشهرًا حتى يثبت، ثم نركّب عليه السن. قد نحتاج إلى إضافة عظم.',
        benefits: 'يعوّض السن المفقود دون برد الأسنان المجاورة.',
        risks: lines(
          'ألم وتورّم وكدمة لأيام، ونزف خفيف في اليوم الأول.',
          'قد لا يثبت البرغي في العظم فيُنزع، والتدخين والسكري غير المضبوط يزيدان ذلك.',
          'قد تلتهب اللثة أو العظم حوله بعد أشهر أو سنوات.',
          'نادرًا: خدر في الشفة أو الذقن قد يبقى.',
          'في الفك العلوي: قد يصل البرغي إلى الجيب الأنفي ويحتاج ذلك إلى علاج.',
        ),
        alternatives: 'جسر على الأسنان المجاورة، أو طقم متحرك، أو ترك المكان فارغًا. اسأل طبيبك.',
        without: 'قد تميل الأسنان المجاورة إلى المكان الفارغ، وقد ينقص العظم فيه مع الوقت.',
      },
      statement: agree('زرع السن المذكور'),
    },
    {
      kind: 'orthodontics',
      title: 'موافقة على تقويم الأسنان',
      parts: {
        what: 'نركّب جهازًا يحرّك الأسنان شيئًا فشيئًا. يدوم العلاج أشهرًا طويلة وقد يزيد على سنتين، مع زيارات منتظمة، وبعده جهاز يثبّت الأسنان. قد نحتاج إلى قلع أسنان، ولذلك موافقة أخرى.',
        benefits: 'لترتيب الأسنان وتحسين العضّة وسهولة التنظيف.',
        risks: lines(
          'ألم وضغط لأيام بعد كل زيارة، وجروح صغيرة في الخد أو الشفة.',
          'تسوّس وبقع على الأسنان والتهاب في اللثة إذا لم تُنظَّف جيدًا.',
          'قد تقصر جذور بعض الأسنان قليلًا.',
          'قد تعود الأسنان إلى الحركة بعده إذا لم يُلبس جهاز التثبيت.',
          'قد تطول المدة إذا فاتت الزيارات أو انكسر الجهاز.',
        ),
        alternatives: 'ترك الأسنان كما هي، أو تحسين الشكل وحده بتركيبات. اسأل طبيبك.',
        without: 'تبقى الأسنان والعضّة كما هي، وقد يبقى تنظيفها أصعب.',
      },
      statement: agree('تقويم الأسنان'),
    },
    {
      kind: 'whitening',
      title: 'موافقة على تبييض الأسنان',
      parts: {
        what: 'نحمي اللثة ونضع على الأسنان مادة تفتّح لونها، في العيادة أو بقالب تلبسه في البيت.',
        benefits: 'لتفتيح لون الأسنان. هو للشكل وليس لعلاج مرض.',
        risks: lines(
          'حساسية من البارد والساخن لأيام.',
          'تهيّج في اللثة إذا لمستها المادة.',
          'لا يتغير لون الحشوات والتيجان، وقد يصبح لونها مختلفًا عن بقية الأسنان.',
          'النتيجة تختلف من شخص إلى آخر، وتخفّ مع الوقت.',
        ),
        alternatives: 'تنظيف الأسنان وتلميعها، أو قشور على الأسنان، أو ترك اللون كما هو.',
        without: 'يبقى لون الأسنان كما هو. لا ضرر من تركه.',
      },
      statement: agree('تبييض الأسنان'),
    },
  ],
};

/** Oldest first. */
export const PUBLISHED_CONSENT_TEXTS: readonly ConsentTextList[] = [CONSENT_TEXTS_2026_1];
